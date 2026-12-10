# AU Roids (ap-storefront)

Static storefront for **AU Roids** — Anabolic Steroids for sale in Australia.

Design inspired by the AU Roids catalogue look (blue header, cyan accents, Poppins, light product cards). Catalog and Hostinger-static features from the previous Anabolic Pharmacy AU mirror are preserved.

## Local preview

```bash
python3 serve.py 8765
```

Open http://127.0.0.1:8765/ — register/log in before browsing.

## Features

- Auth gate (login/register required)
- Cart, checkout (Bitcoin / Bank transfer / PayID), account orders, contact
- Bitcoin wallet: `1DpjFpydr853RX5JbxGcdjqccrkTyUNEDQ`
- Telegram chat: https://t.me/anabolicpharmacys
- Prefetch (`ap-perf.js`) + Hostinger `.htaccess` gzip/cache

## Hostinger

See **[HOSTINGER-DEPLOY.md](./HOSTINGER-DEPLOY.md)**. Deploy into `public_html` root (or Git `main`). Create Site one-page card: use `hostinger-starter/` only; full site via File Manager/Git.
