# Warehouse Prototype (Expo + React Native)

Modern, offline-first starter for Android and iOS. Includes:
- Expo Router tab navigation
- SQLite schema and initialization
- Product create/edit/list
- Stock IN / OUT movements
- Dashboard and basic reports
- Shared Google account sign-in, Google Sheets sync, and Google Drive file archiving

## Create the Expo app

```bash
npx create-expo-app@latest warehouse-app
cd warehouse-app
```

Copy the `app/` and `src/` folders from this starter into the new project, replacing matching files.

Install dependencies:

```bash
npx expo install expo-sqlite expo-router react-native-safe-area-context react-native-screens react-native-gesture-handler react-native-reanimated react-native-svg
npm install lucide-react-native
```

Ensure your `package.json` has:
```json
{
  "main": "expo-router/entry"
}
```

Then run:

```bash
npx expo start
```

## Data model

- `products`: product master data, SKU, barcode, unit, minimum stock and active state.
- `stock_movements`: immutable IN / OUT records. Stock is derived from movements.
- `sync_queue`: offline-first operations waiting for Google confirmation; acknowledged operations are removed from the queue.
- `app_settings`: local configuration.

## Important prototype behavior

Stock OUT is blocked when it would make local stock negative. Stock is calculated from movement history. The app keeps SQLite as its offline working database and can synchronize records through the Google Sheets + Drive backend described in [GOOGLE_SYNC_SETUP.md](./GOOGLE_SYNC_SETUP.md). Each device must sign in with the same shared Google account and complete the one-time OAuth/Apps Script setup.

Before adding Google Sheets, implement a single authoritative cloud-side validation path or accept that simultaneous offline changes on different devices can conflict. Do not embed a Google service-account private key in the mobile app.


## Google cloud synchronization

See [GOOGLE_SYNC_SETUP.md](./GOOGLE_SYNC_SETUP.md) for Google OAuth, Apps Script deployment, and first-device bootstrap. The app synchronizes categories, products, stock movements, sales, sale items, product photos, and invoice PDF references. SQLite data remains on each device; only acknowledged sync-queue operations are removed. Sync runs while the app is open and online.
