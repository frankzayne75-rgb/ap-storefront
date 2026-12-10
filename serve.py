#!/usr/bin/env python3
"""Local preview: static files + SQLite API matching Hostinger /api/*.
Usage: python3 serve.py 8765
"""
from __future__ import annotations

import gzip
import hashlib
import hmac
import io
import json
import mimetypes
import os
import re
import secrets
import sqlite3
import sys
import time
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
DB_PATH = DATA_DIR / "store.sqlite"
COOKIE = "ap_ar_sess"
GATE_COOKIE = "ap_ar_gate"
SESSION_DAYS = 14


def db() -> sqlite3.Connection:
    DATA_DIR.mkdir(exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          email TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions (
          token TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL,
          expires_at INTEGER NOT NULL,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS carts (
          user_id INTEGER PRIMARY KEY,
          items_json TEXT NOT NULL,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS orders (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          public_id TEXT NOT NULL UNIQUE,
          user_id INTEGER NOT NULL,
          items_json TEXT NOT NULL,
          details_json TEXT NOT NULL,
          subtotal REAL NOT NULL,
          shipping REAL NOT NULL,
          total REAL NOT NULL,
          status TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          public_id TEXT NOT NULL UNIQUE,
          user_id INTEGER,
          name TEXT NOT NULL,
          email TEXT NOT NULL,
          subject TEXT NOT NULL,
          body TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
        );
        """
    )
    conn.commit()
    return conn


def hash_password(password: str, salt: bytes | None = None) -> tuple[str, str]:
    salt = salt or secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return dk.hex(), salt.hex()


def verify_password(password: str, salt_hex: str, hash_hex: str) -> bool:
    salt = bytes.fromhex(salt_hex)
    dk, _ = hash_password(password, salt)
    return hmac.compare_digest(dk, hash_hex)


def redact_details(details: dict) -> dict:
    phone = re.sub(r"\D+", "", str(details.get("phone") or ""))
    return {
        "name": str(details.get("name") or "")[:80],
        "email": str(details.get("email") or "")[:120],
        "city": str(details.get("city") or "")[:80],
        "state": str(details.get("state") or "")[:40],
        "postcode": str(details.get("postcode") or "")[:16],
        "country": str(details.get("country") or "")[:40],
        "payment": str(details.get("payment") or "")[:24],
        "phoneLast4": phone[-4:],
        "addressOnFile": bool(str(details.get("address") or "").strip()),
    }


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def _json(self, status: int, payload: dict, set_cookie: str | None = None, clear_cookie: bool = False):
        body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if set_cookie:
            max_age = SESSION_DAYS * 86400
            self.send_header(
                "Set-Cookie",
                f"{COOKIE}={set_cookie}; Path=/; HttpOnly; SameSite=Lax; Max-Age={max_age}",
            )
            # Readable gate flag for ap-boot.js (session token remains HttpOnly)
            self.send_header(
                "Set-Cookie",
                f"{GATE_COOKIE}=1; Path=/; SameSite=Lax; Max-Age={max_age}",
            )
        if clear_cookie:
            self.send_header("Set-Cookie", f"{COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")
            self.send_header("Set-Cookie", f"{GATE_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict:
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length else b""
        if not raw:
            return {}
        try:
            data = json.loads(raw.decode("utf-8"))
            return data if isinstance(data, dict) else {}
        except json.JSONDecodeError:
            return {}

    def _token(self) -> str:
        jar = SimpleCookie()
        if "Cookie" in self.headers:
            jar.load(self.headers.get("Cookie"))
        morsel = jar.get(COOKIE)
        return morsel.value if morsel else ""

    def _user(self, conn: sqlite3.Connection):
        token = self._token()
        if not re.fullmatch(r"[a-f0-9]{64}", token or ""):
            return None
        row = conn.execute(
            """
            SELECT u.id, u.email, u.name, s.token
            FROM sessions s JOIN users u ON u.id = s.user_id
            WHERE s.token = ? AND s.expires_at > ?
            """,
            (token, int(time.time())),
        ).fetchone()
        return dict(row) if row else None

    def _api(self):
        parsed = urlparse(self.path)
        path = parsed.path
        if path.startswith("/api"):
            path = path[4:] or "/"
        path = path.rstrip("/") or "/"
        method = self.command.upper()
        conn = db()
        try:
            if method == "GET" and path == "/health":
                return self._json(200, {"ok": True, "db": True, "engine": "sqlite"})

            if method == "POST" and path == "/register":
                b = self._read_json()
                email = str(b.get("email") or "").strip().lower()
                name = str(b.get("name") or "").strip() or (email.split("@")[0] if email else "")
                password = str(b.get("password") or "")
                if not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email):
                    return self._json(400, {"ok": False, "error": "Enter a valid email."})
                if len(password) < 8:
                    return self._json(400, {"ok": False, "error": "Password must be at least 8 characters."})
                if conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone():
                    return self._json(409, {"ok": False, "error": "An account with that email already exists."})
                pw_hash, salt = hash_password(password)
                cur = conn.execute(
                    "INSERT INTO users (email, name, password_hash, created_at) VALUES (?, ?, ?, ?)",
                    (email, name, f"{salt}${pw_hash}", int(time.time())),
                )
                user_id = cur.lastrowid
                token = secrets.token_hex(32)
                conn.execute(
                    "INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)",
                    (token, user_id, int(time.time()) + SESSION_DAYS * 86400),
                )
                conn.execute("INSERT INTO carts (user_id, items_json) VALUES (?, ?)", (user_id, "[]"))
                conn.commit()
                return self._json(201, {"ok": True, "user": {"email": email, "name": name}}, set_cookie=token)

            if method == "POST" and path == "/login":
                b = self._read_json()
                email = str(b.get("email") or "").strip().lower()
                password = str(b.get("password") or "")
                row = conn.execute(
                    "SELECT id, email, name, password_hash FROM users WHERE email = ?", (email,)
                ).fetchone()
                if not row:
                    return self._json(401, {"ok": False, "error": "Incorrect email or password."})
                salt, pw_hash = str(row["password_hash"]).split("$", 1)
                if not verify_password(password, salt, pw_hash):
                    return self._json(401, {"ok": False, "error": "Incorrect email or password."})
                token = secrets.token_hex(32)
                conn.execute(
                    "INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)",
                    (token, row["id"], int(time.time()) + SESSION_DAYS * 86400),
                )
                conn.commit()
                return self._json(
                    200,
                    {"ok": True, "user": {"email": row["email"], "name": row["name"]}},
                    set_cookie=token,
                )

            if method == "POST" and path == "/logout":
                token = self._token()
                if token:
                    conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
                    conn.commit()
                return self._json(200, {"ok": True}, clear_cookie=True)

            if method == "GET" and path == "/me":
                user = self._user(conn)
                if not user:
                    return self._json(200, {"ok": True, "user": None})
                return self._json(200, {"ok": True, "user": {"email": user["email"], "name": user["name"]}})

            if method == "GET" and path == "/cart":
                user = self._user(conn)
                if not user:
                    return self._json(401, {"ok": False, "error": "Please log in first."})
                row = conn.execute("SELECT items_json FROM carts WHERE user_id = ?", (user["id"],)).fetchone()
                items = json.loads(row["items_json"]) if row else []
                if not isinstance(items, list):
                    items = []
                return self._json(200, {"ok": True, "items": items})

            if method == "PUT" and path == "/cart":
                user = self._user(conn)
                if not user:
                    return self._json(401, {"ok": False, "error": "Please log in first."})
                items = self._read_json().get("items") or []
                if not isinstance(items, list):
                    items = []
                conn.execute(
                    "INSERT INTO carts (user_id, items_json) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET items_json = excluded.items_json",
                    (user["id"], json.dumps(items)),
                )
                conn.commit()
                return self._json(200, {"ok": True})

            if method == "GET" and path == "/orders":
                user = self._user(conn)
                if not user:
                    return self._json(401, {"ok": False, "error": "Please log in first."})
                rows = conn.execute(
                    "SELECT public_id, items_json, details_json, subtotal, shipping, total, status, created_at FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 100",
                    (user["id"],),
                ).fetchall()
                orders = []
                for row in rows:
                    orders.append(
                        {
                            "id": row["public_id"],
                            "items": json.loads(row["items_json"] or "[]"),
                            "details": json.loads(row["details_json"] or "{}"),
                            "subtotal": float(row["subtotal"]),
                            "shipping": float(row["shipping"]),
                            "total": float(row["total"]),
                            "status": row["status"],
                            "createdAt": int(row["created_at"]) * 1000,
                        }
                    )
                return self._json(200, {"ok": True, "orders": orders})

            if method == "POST" and path == "/orders":
                user = self._user(conn)
                if not user:
                    return self._json(401, {"ok": False, "error": "Please log in first."})
                b = self._read_json()
                items = b.get("items") or []
                if not isinstance(items, list) or not items:
                    return self._json(400, {"ok": False, "error": "Your cart is empty."})
                details = redact_details(b.get("details") if isinstance(b.get("details"), dict) else {})
                subtotal = float(b.get("subtotal") or 0)
                shipping = float(b.get("shipping") or 0)
                total = float(b.get("total") or (subtotal + shipping))
                public_id = "AR-" + secrets.token_hex(4).upper()
                now = int(time.time())
                conn.execute(
                    "INSERT INTO orders (public_id, user_id, items_json, details_json, subtotal, shipping, total, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        public_id,
                        user["id"],
                        json.dumps(items),
                        json.dumps(details),
                        subtotal,
                        shipping,
                        total,
                        "Processing",
                        now,
                    ),
                )
                conn.execute(
                    "INSERT INTO carts (user_id, items_json) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET items_json = excluded.items_json",
                    (user["id"], "[]"),
                )
                conn.commit()
                return self._json(
                    201,
                    {
                        "ok": True,
                        "order": {
                            "id": public_id,
                            "items": items,
                            "details": details,
                            "subtotal": subtotal,
                            "shipping": shipping,
                            "total": total,
                            "status": "Processing",
                            "createdAt": now * 1000,
                        },
                    },
                )

            if method == "POST" and path == "/contact":
                user = self._user(conn)
                b = self._read_json()
                name = str(b.get("name") or (user["name"] if user else "")).strip()
                email = str(b.get("email") or (user["email"] if user else "")).strip().lower()
                subject = str(b.get("subject") or "").strip()
                message = str(b.get("message") or "").strip()
                if not name or not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email):
                    return self._json(400, {"ok": False, "error": "Name and valid email required."})
                if len(message) < 5:
                    return self._json(400, {"ok": False, "error": "Please write a longer message."})
                public_id = "MSG-" + secrets.token_hex(4).upper()
                conn.execute(
                    "INSERT INTO messages (public_id, user_id, name, email, subject, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (
                        public_id,
                        user["id"] if user else None,
                        name[:120],
                        email[:190],
                        subject[:200],
                        message[:4000],
                        int(time.time()),
                    ),
                )
                conn.commit()
                return self._json(201, {"ok": True, "id": public_id})

            return self._json(404, {"ok": False, "error": "Not found"})
        finally:
            conn.close()

    def do_POST(self):  # noqa: N802
        if self.path.startswith("/api"):
            return self._api()
        self.send_error(501, "Unsupported method")

    def do_PUT(self):  # noqa: N802
        if self.path.startswith("/api"):
            return self._api()
        self.send_error(501, "Unsupported method")

    def _file_path(self) -> str | None:
        path = self.translate_path(self.path.split("?", 1)[0].split("#", 1)[0])
        if os.path.isdir(path):
            for index in ("index.html", "index.htm"):
                candidate = os.path.join(path, index)
                if os.path.isfile(candidate):
                    return candidate
            return None
        if os.path.isfile(path):
            return path
        return None

    def _wants_gzip(self, path: str) -> bool:
        if "gzip" not in (self.headers.get("Accept-Encoding") or ""):
            return False
        return not path.endswith((".png", ".jpg", ".jpeg", ".webp", ".gif", ".woff2", ".woff", ".mp4", ".zip"))

    def do_GET(self):  # noqa: N802
        if self.path.startswith("/api"):
            return self._api()
        path = self._file_path()
        if path is None:
            self.send_error(404, "File not found")
            return
        try:
            with open(path, "rb") as f:
                data = f.read()
        except OSError:
            self.send_error(404, "File not found")
            return

        ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
        use_gzip = self._wants_gzip(path)
        body = data
        if use_gzip:
            buf = io.BytesIO()
            with gzip.GzipFile(fileobj=buf, mode="wb", compresslevel=5) as gz:
                gz.write(data)
            body = buf.getvalue()

        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        if path.endswith((".css", ".js", ".woff2", ".webp", ".jpg", ".jpeg", ".png", ".svg")):
            self.send_header("Cache-Control", "public, max-age=604800")
        elif path.endswith(".html"):
            self.send_header("Cache-Control", "public, max-age=600")
        if use_gzip:
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Vary", "Accept-Encoding")
        self.end_headers()
        self.wfile.write(body)


def main() -> None:
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    db().close()
    httpd = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"Serving AU Roids + SQLite API on http://127.0.0.1:{port}/", flush=True)
    httpd.serve_forever()


if __name__ == "__main__":
    main()
