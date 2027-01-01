# Warehouse Storefront

A separate React + TypeScript customer-facing catalog website. It does not contain checkout, cart, or order functionality.

## Local development

1. Install Node.js (LTS).
2. From this directory run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Set `VITE_CATALOG_API_URL` to the deployed Google Apps Script web app URL when the public catalog endpoint is ready.
5. Run `npm run dev`.

Without an API URL, the website displays its designed empty state rather than fabricated inventory.

## Build

Run `npm run build`; the static site is generated in `dist/`.

## Catalog integration

The site requests `action=publicCatalog` through JSONP because Apps Script ContentService does not provide configurable CORS headers. The endpoint must return only products explicitly published by the warehouse owner. Never put warehouse OAuth tokens, session tokens, supplier details, purchase prices, or sales records in this public website.

Product images must only be returned when they have intentionally been made public for storefront use. Do not expose private Drive file IDs or private image URLs.


The website build is checked by the `Web Storefront` GitHub Actions workflow when storefront files change.
