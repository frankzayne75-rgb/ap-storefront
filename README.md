# AU Roids (ap-storefront)

**AU Roids** — Anabolic Steroids for sale in Australia.

Static catalogue + cart/checkout UI, with a Hostinger **PHP + MySQL** API for real accounts/orders (local preview uses SQLite via `serve.py`).

## Edit live from Cursor

1. Change files here in Cursor.
2. Commit and push to GitHub **`main`**.
3. On Hostinger → **Git** → **Pull / Deploy** into `public_html`.

That is the production workflow (temporary Hostinger domain or your own domain — same site). See **[HOSTINGER-DEPLOY.md](./HOSTINGER-DEPLOY.md)**.

## Local preview (includes database)

```bash
python3 serve.py 8765
```

Open http://127.0.0.1:8765/ — register/login, cart, checkout, contact. Data is stored in `data/store.sqlite`.

## Features

- Auth gate, cart, checkout (Bitcoin / Bank transfer / PayID), account orders, contact  
- Bitcoin wallet: `1DpjFpydr853RX5JbxGcdjqccrkTyUNEDQ`  
- Telegram: https://t.me/anabolicpharmacys  
- Hostinger MySQL via `/api` (see `api/schema.sql` + `api/config.sample.php`)
