# Google Sheets + Drive setup (shared warehouse account)

This project uses one shared Google account for every warehouse device. SQLite remains the offline working database. Google Sheets stores the shared records, Google Drive stores files, and the local sync queue is cleared only after the server confirms each operation. Products, invoices, and stock movements are never deleted merely because they were uploaded.

## 1. Install the Expo authentication packages

From the project folder:

    npx expo install expo-auth-session expo-web-browser expo-crypto

Google OAuth redirects require a Development Build or production build. Expo Go is not suitable for testing the custom OAuth redirect scheme. After installing packages, rebuild the development client.

## 2. Create Google OAuth client IDs

In Google Cloud Console, create or select a project and configure the OAuth consent screen.

Create these OAuth 2.0 client IDs:

- Web application: used for web testing and as the server audience where applicable.
- Android: package name is com.example.warehouse. Add the SHA-1 certificate fingerprint for the build you install (EAS development/production credentials have their own fingerprints).
- iOS: bundle identifier is com.example.warehouse.

Use the same Google account for all warehouse devices. If the OAuth consent screen is in Testing mode, add that account as a test user.

Do not create or embed a Service Account private key in the app.

## 3. Create the Apps Script backend

1. Sign in to Google using the shared warehouse account.
2. Open script.google.com and create a standalone project named Flash Light Warehouse Sync.
3. Replace the default Code.gs with the contents of google-apps-script/Code.gs from this repository.
4. Open Project Settings → Script Properties and add:

| Property | Value |
|---|---|
| OWNER_EMAIL | The exact shared Google account email |
| GOOGLE_OAUTH_CLIENT_IDS | Web, Android, and iOS client IDs separated by commas |

5. Save the project.
6. Select Deploy → New deployment → Web app.
7. Set Execute as to Me (the shared account).
8. Set Who has access to Anyone. The endpoint is protected by a verified Google ID token, exact owner-email match, and OAuth audience allowlist.
9. Deploy and copy the Web app URL ending in /exec.

The first authenticated app connection creates the spreadsheet and Drive folders automatically.

## 4. Configure the app

Open app.json and fill these values in expo.extra.googleSync:

- appsScriptUrl: the deployed /exec URL.
- webClientId: Web OAuth client ID.
- iosClientId: iOS OAuth client ID.
- androidClientId: Android OAuth client ID.

Keep the client IDs as public OAuth identifiers. Never put a client secret, service-account key, or private credential in app.json.

Then restart Metro with a clean cache and rebuild the native development app.

## 5. First connection and initial upload

1. Open the Google tab in Flash Light.
2. Sign in with the shared warehouse Google account.
3. Press Sync now on the device that currently contains the correct warehouse data.
4. The backend creates one spreadsheet with Categories, Products, StockMovements, Sales, SaleItems, and SyncLedger.
5. It also creates FlashLight Warehouse in Drive with Product Images and Invoices folders.
6. The initial local database is uploaded as the first cloud snapshot.
7. Connect the other devices using the same Google account and press Sync now to receive the cloud event history.

Do the first upload from the device that has the most complete and correct local warehouse data. Do not initialize a second empty device as the first device.

## 6. Current implementation boundaries

- The backend validates the initial Google ID token against the exact shared account and configured OAuth client IDs, then issues a signed 30-day app session. The session is stored in the device secure store; users sign in again when it expires. The server-side signing secret is generated automatically in Apps Script properties.
- Spreadsheet writes are idempotent by operation ID in SyncLedger. Each additional device first downloads cloud history, then merges its pre-existing local records once, without deleting cloud records.
- The client pushes pending queue operations, pulls cloud changes, and removes acknowledged queue entries only.
- Product, category, movement, sale, and sale-item records are represented in Sheets.
- Product photos are uploaded to Drive and downloaded to other devices during sync. Invoice PDFs are saved locally, queued while offline, uploaded to the Drive Invoices folder when sync resumes, and their Drive file IDs are stored with the invoice in Sheets. The app does not yet provide an in-app PDF download button on other devices; the files are available in Drive.
- The sync engine is a first synchronization layer, not a transactional multi-user database. If two devices sell the same last units while both are offline, both local sales can be created. The server currently records both event streams and does not provide a real-time stock reservation/locking guarantee. For strict stock control, sales must be validated online by a trusted backend before final confirmation.
- Automatic sync runs while the app is open and the device is online (on connection, foreground, and a periodic interval). It is not a guaranteed background job after the app is force-closed.
- Keep the local database. Never clear warehouse tables after cloud upload. Only acknowledged rows in the sync queue are removed.

## Troubleshooting

- Invalid or expired token: sign in again; confirm the OAuth client ID used by the installed platform is listed in GOOGLE_OAUTH_CLIENT_IDS.
- Use the shared warehouse Google account: the signed-in email does not match OWNER_EMAIL.
- Backend setup is incomplete: verify both Script Properties are saved.
- Google OAuth redirect error: confirm the Android package/iOS bundle ID and signing certificate fingerprints, then rebuild the app.
- Apps Script permission prompt: authorize the script while signed into the shared account and redeploy the Web App after code changes.
- Revoke all app sessions: delete or replace the SESSION_SIGNING_SECRET Script Property; every device will need to sign in again.
