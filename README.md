# Warehouse Prototype (Expo + React Native)

Modern, offline-first starter for Android and iOS. Includes:
- Expo Router tab navigation
- SQLite schema and initialization
- Product create/edit/list
- Stock IN / OUT movements
- Dashboard and basic reports
- No authentication or Google Sheets integration yet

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
- `sync_queue`: reserved for future Google Sheets synchronization.
- `app_settings`: local configuration.

## Important prototype behavior

Stock OUT is blocked when it would make local stock negative. Stock is calculated from movement history. The current prototype is local to each device; it does not yet synchronize multiple devices or Google Sheets.

Before adding Google Sheets, implement a single authoritative cloud-side validation path or accept that simultaneous offline changes on different devices can conflict. Do not embed a Google service-account private key in the mobile app.
