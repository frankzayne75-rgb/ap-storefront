# Deploy AU Roids on Hostinger (Cursor → GitHub → live)

This site is **HTML/CSS/JS + a small PHP API** for Hostinger MySQL.  
**Cursor is your editor.** Edits land on GitHub `main`, then Hostinger pulls that branch live. You do **not** need Cursor Cloud publish for day-to-day updates.

Detach from any temporary Cursor publish domain: treat **Hostinger (temp or custom domain)** as production. Same site either way — just attach/buy a domain later in hPanel.

## One-time Hostinger setup

### 1) Create a PHP/HTML website

1. hPanel → **Create Site** → **PHP/HTML**.
2. Skip the full-shop zip on the “one page” Create Site card (use `hostinger-starter` only if the wizard requires a single page).
3. Open **File Manager** → `public_html`.

### 2) Deploy with Git (recommended — keeps Cursor as the live editor)

1. hPanel → **Git** → connect GitHub.
2. Repository: `frankzayne75-rgb/ap-storefront`
3. Branch: **`main`**
4. Deploy into **`public_html`** (so `index.html` and `api/` are at the web root).
5. Pull / Deploy once.

**Ongoing updates:** change the site in Cursor → commit/push `main` → Hostinger **Pull / Deploy**. Temp domain and custom domain both use this same site.

### 3) Create the MySQL database

1. hPanel → **Databases** → **MySQL** → create database + user.
2. In File Manager, copy `api/config.sample.php` → `api/config.php`.
3. Fill `db_host`, `db_name`, `db_user`, `db_pass` from hPanel.
4. Set `cookie_secure` to `true` after SSL is on.
5. Visit: `https://YOUR-DOMAIN/api/install.php?run=1` once to create tables.
6. Smoke-check: `https://YOUR-DOMAIN/api/health` → should show `"db": true`.

### 4) Domain + SSL

1. Keep the free temporary Hostinger domain, or point a bought domain at **this same site**.
2. Enable SSL.
3. Uncomment the HTTPS redirect block in `.htaccess`.

## Zip fallback (no Git)

Extract **`hostinger-upload.zip`** into `public_html` root, then still create MySQL + `api/config.php` + run install as above. Prefer Git so Cursor pushes stay one-click live.

## Smoke test

1. `/api/health` → database online  
2. Register / login  
3. Add to cart → checkout (Bitcoin / Bank / PayID) → order appears under account  
4. Contact form saves  
5. Telegram FAB opens https://t.me/anabolicpharmacys  

## Local preview (with SQLite database)

```bash
python3 serve.py 8765
```

`serve.py` serves the static site **and** a SQLite API at `/api/*` (file: `data/store.sqlite`). Same browser flows as Hostinger MySQL.

## Notes

- Do **not** commit `api/config.php` or `data/`.
- Cursor Cloud publish is optional/demo only — Hostinger Git is the production path.
- Payment is still manual (BTC wallet / bank / PayID instructions after order save).
