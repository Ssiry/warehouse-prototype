# Public Storefront Integration

## Current architecture

- The Expo warehouse app remains the inventory source of truth.
- Product records sync to the existing Google Sheets backend.
- The separate `web-store/` React + TypeScript app reads a restricted public catalog.
- The storefront is browse-only: no cart, checkout, order creation, or customer account flow.

## Product publishing controls

Edit a product in the warehouse app and use the **إعدادات المتجر الإلكتروني** section:

- **Publish product** controls whether the product is included in the public feed.
- **Featured** controls whether it can appear in the homepage featured section.
- **Store description** is separate from internal warehouse notes.
- **Public image URLs** accepts HTTPS image URLs, one per line. Only use URLs that are already public and intended for the store.

All existing products default to unpublished. Publishing does not expose supplier details, purchase prices, invoices, customer records, or private Drive image IDs.

## Google Apps Script deployment

1. Open the Apps Script project currently connected to the warehouse.
2. Copy the updated `google-apps-script/Code.gs` into the project.
3. Save and deploy a new version of the existing Web App deployment.
4. Open the updated warehouse app and complete one successful Google sync so its existing initialization step appends the new storefront columns to the Products sheet.
5. Keep the existing warehouse deployment settings and Script Properties. Do not remove identity verification from `doPost`.
6. The public catalog is a read-only `doGet` action: `?action=publicCatalog`.
7. The storefront uses JSONP for this read-only action because Apps Script ContentService does not let this project set arbitrary CORS response headers.

The catalog includes only active products with `store_published` enabled. It returns public names, category, description, selling price, unit, availability, featured status, and explicitly supplied public image URLs.

## Local website setup

From `web-store/`:

```bash
npm install
cp .env.example .env.local
```

Set `VITE_CATALOG_API_URL` in `.env.local` to the deployed Apps Script Web App URL, then run:

```bash
npm run dev
npm run build
```

The website intentionally shows an empty collection when no catalog URL is configured or no products have been published.

## Important image privacy note

Warehouse photos uploaded to the existing private Google Drive folder remain private. The public feed does not automatically change their Drive permissions and does not expose their IDs. To show an image, provide a separate HTTPS URL that is already public and approved for customer viewing. A later image-publishing workflow can be designed as an explicit authenticated action if automatic Drive image publishing is needed.

## Cache

The public feed is cached using Apps Script CacheService. Product and stock sync events invalidate the catalog cache immediately. Direct edits made manually in Google Sheets may take up to 60 seconds to appear.
