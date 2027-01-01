import type { SQLiteDatabase } from "expo-sqlite";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import * as FileSystem from "expo-file-system/legacy";
import Constants from "expo-constants";
import { setSalePdfDriveId } from "../db/repository";

type QueueEvent = { id: string; entity_type: string; entity_id: string; operation: string; payload: string };
type CloudChange = { cursor: number; operationId: string; entityType: string; entityId: string; operation: string; payload: Record<string, unknown>; deviceId: string };
type CloudConfig = { appsScriptUrl?: string };
const config = (Constants.expoConfig?.extra?.googleSync || {}) as CloudConfig;
const DEVICE_ID_KEY = "flashlight_google_sync_device_id";
const CURSOR_KEY = "google_sync_cursor";

async function readSecureValue(key: string) {
  if (Platform.OS === "web") {
    return typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
  }
  return SecureStore.getItemAsync(key);
}

async function writeSecureValue(key: string, value: string) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

function endpoint() {
  const value = config.appsScriptUrl?.trim();
  if (!value) throw new Error("أضف رابط Google Apps Script داخل app.json أولاً.");
  return value;
}

async function deviceId() {
  let id = await readSecureValue(DEVICE_ID_KEY);
  if (!id) {
    id = "device-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
    await writeSecureValue(DEVICE_ID_KEY, id);
  }
  return id;
}

async function cursorValue(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM app_settings WHERE key = ?", CURSOR_KEY);
  const n = Number(row?.value || 0);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

async function saveCursor(db: SQLiteDatabase, cursor: number) {
  await db.runAsync(
    "INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    CURSOR_KEY, String(cursor)
  );
}

async function callCloud<T>(idToken: string, action: string, values: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch(endpoint(), {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, ...(idToken.startsWith("fls.") ? { sessionToken: idToken } : { idToken }), ...values }),
  });
  const body = await response.json() as { ok?: boolean; result?: T; error?: string };
  if (!response.ok || !body.ok || body.result === undefined) {
    throw new Error(body.error || "تعذر الاتصال بخدمات Google.");
  }
  return body.result;
}

async function saveSetting(db: SQLiteDatabase, key: string, value: string) {
  await db.runAsync(
    "INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    key, value
  );
}

async function readSetting(db: SQLiteDatabase, key: string) {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM app_settings WHERE key=?", key);
  return row?.value || "";
}

async function localPhotoList(payload: Record<string, unknown>) {
  let photos: string[] = [];
  if (Array.isArray(payload.photos)) {
    photos = payload.photos.filter((item): item is string => typeof item === "string");
  } else {
    try {
      const parsed = JSON.parse(String(payload.photos_json || "[]"));
      if (Array.isArray(parsed)) photos = parsed.filter((item): item is string => typeof item === "string");
    } catch {
      photos = [];
    }
  }
  if (!photos.length && typeof payload.photo_uri === "string" && payload.photo_uri) {
    photos = [payload.photo_uri];
  }
  return photos;
}

function shortHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

async function prepareProductPayload(
  db: SQLiteDatabase,
  idToken: string,
  source: Record<string, unknown>
) {
  const payload = { ...source };
  const productId = String(payload.id || "");
  const photos = await localPhotoList(payload);
  let cache: Array<{ uri: string; fileId: string }> = [];
  try {
    cache = JSON.parse(await readSetting(db, "cloud_photo_map_" + productId) || "[]");
  } catch {
    cache = [];
  }

  const fileIds: string[] = [];
  for (let index = 0; index < photos.length; index++) {
    const uri = photos[index];
    const isDataImage = uri.startsWith("data:image/");
    if (!uri.startsWith("file://") && !isDataImage) {
      throw new Error("صيغة صورة المنتج غير مدعومة للمزامنة. أعد اختيار الصورة.");
    }
    let cached = cache.find((entry) => entry.uri === uri);
    if (!cached) {
      let base64 = "";
      let mimeType = "image/jpeg";
      let extension = "jpg";
      if (isDataImage) {
        const match = uri.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (!match) throw new Error("تعذر تجهيز صورة المنتج للرفع.");
        mimeType = match[1];
        base64 = match[2];
        extension = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
        if (base64.length * 0.75 > 6 * 1024 * 1024) throw new Error("حجم صورة المنتج أكبر من 6 ميجابايت. قلّل حجم الصورة ثم أعد المزامنة.");
      } else {
        const info = await FileSystem.getInfoAsync(uri);
        if (!info.exists) throw new Error("إحدى صور المنتج غير موجودة على هذا الجهاز.");
        if ((info.size || 0) > 6 * 1024 * 1024) throw new Error("حجم صورة المنتج أكبر من 6 ميجابايت. قلّل حجم الصورة ثم أعد المزامنة.");
        base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
        extension = (uri.split(".").pop() || "jpg").split("?")[0].toLowerCase();
        mimeType = extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : "image/jpeg";
      }
      const contentHash = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        base64
      );
      const uploaded = await callCloud<{ fileId: string }>(idToken, "uploadFile", {
        file: {
          name: productId + "-" + index + "-" + shortHash(uri) + "." + extension,
          fileKey: "product:" + productId + ":" + index + ":" + contentHash,
          mimeType, base64, kind: "product",
        },
      });
      cached = { uri, fileId: uploaded.fileId };
      cache = cache.filter((entry) => entry.uri !== uri);
      cache.push(cached);
      await saveSetting(db, "cloud_photo_map_" + productId, JSON.stringify(cache));
      await saveSetting(db, "cloud_file_" + uploaded.fileId, uri);
    }
    fileIds.push(cached.fileId);
  }

  payload.photos_drive_json = JSON.stringify(fileIds);
  payload.photos_json = "[]";
  payload.photo_uri = null;
  payload.photos = [];
  return payload;
}

async function restoreProductPhotos(
  db: SQLiteDatabase,
  idToken: string,
  payload: Record<string, unknown>
) {
  let fileIds: string[] = [];
  try {
    const parsed = JSON.parse(String(payload.photos_drive_json || "[]"));
    if (Array.isArray(parsed)) fileIds = parsed.filter((item): item is string => typeof item === "string");
  } catch {
    fileIds = [];
  }

  const localUris: string[] = [];
  for (const fileId of fileIds) {
    const key = "cloud_file_" + fileId;
    let uri = await readSetting(db, key);
    if (uri && uri.startsWith("data:image/") && Platform.OS === "web") {
      // Already restored as a browser-safe data URL.
    } else if (uri) {
      const info = await FileSystem.getInfoAsync(uri);
      if (!info.exists) uri = "";
    }
    if (!uri) {
      const downloaded = await callCloud<{ base64: string; mimeType: string; name: string }>(
        idToken, "downloadFile", { fileId }
      );
      const extension = downloaded.mimeType === "image/png" ? "png" :
        downloaded.mimeType === "image/webp" ? "webp" : "jpg";
      if (Platform.OS === "web") {
        uri = "data:" + downloaded.mimeType + ";base64," + downloaded.base64;
      } else {
        const directory = (FileSystem.documentDirectory || "") + "flashlight-product-images/";
        await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
        uri = directory + fileId + "." + extension;
        await FileSystem.writeAsStringAsync(uri, downloaded.base64, { encoding: FileSystem.EncodingType.Base64 });
      }
      await saveSetting(db, key, uri);
    }
    localUris.push(uri);

    const productId = String(payload.id || "");
    if (productId) {
      let photoMap: Array<{ uri: string; fileId: string }> = [];
      try {
        photoMap = JSON.parse(await readSetting(db, "cloud_photo_map_" + productId) || "[]");
      } catch {
        photoMap = [];
      }
      photoMap = photoMap.filter((entry) => entry.fileId !== fileId && entry.uri !== uri);
      photoMap.push({ uri, fileId });
      await saveSetting(db, "cloud_photo_map_" + productId, JSON.stringify(photoMap));
    }
  }
  return localUris;
}

async function snapshot(db: SQLiteDatabase, idToken: string) {
  const [categories, suppliers, rawProducts, movements, sales, saleItems] = await Promise.all([
    db.getAllAsync<Record<string, unknown>>("SELECT * FROM categories ORDER BY created_at"),
    db.getAllAsync<Record<string, unknown>>("SELECT * FROM suppliers ORDER BY created_at"),
    db.getAllAsync<Record<string, unknown>>("SELECT * FROM products ORDER BY created_at"),
    db.getAllAsync<Record<string, unknown>>("SELECT * FROM stock_movements ORDER BY created_at"),
    db.getAllAsync<Record<string, unknown>>("SELECT * FROM sales ORDER BY created_at"),
    db.getAllAsync<Record<string, unknown>>("SELECT * FROM sale_items ORDER BY rowid"),
  ]);
  const products = [];
  for (const product of rawProducts) products.push(await prepareProductPayload(db, idToken, product));
  return { categories, suppliers, products, movements, sales, saleItems };
}

async function uploadPendingInvoicePdfs(db: SQLiteDatabase, idToken: string) {
  const pending = await db.getAllAsync<{ key: string; value: string }>(
    "SELECT key, value FROM app_settings WHERE key LIKE 'invoice_pdf_pending_%'"
  );

  for (const row of pending) {
    let item: { saleId: string; invoiceNumber: string; uri: string };
    try {
      item = JSON.parse(row.value);
    } catch {
      throw new Error("بيانات إحدى فواتير PDF المحفوظة غير صالحة.");
    }

    const info = await FileSystem.getInfoAsync(item.uri);
    if (!info.exists) throw new Error("ملف PDF للفاتورة " + item.invoiceNumber + " غير موجود.");
    if ((info.size || 0) > 6 * 1024 * 1024) {
      throw new Error("ملف الفاتورة " + item.invoiceNumber + " أكبر من 6 ميجابايت.");
    }

    const base64 = await FileSystem.readAsStringAsync(item.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const uploaded = await callCloud<{ fileId: string }>(idToken, "uploadFile", {
      file: {
        name: item.invoiceNumber + ".pdf",
        fileKey: "invoice:" + item.saleId,
        mimeType: "application/pdf",
        base64,
        kind: "invoice",
      },
    });

    await setSalePdfDriveId(db, item.saleId, uploaded.fileId);
    await db.runAsync("DELETE FROM app_settings WHERE key = ?", row.key);
  }
}

async function applyChange(db: SQLiteDatabase, idToken: string, change: CloudChange) {
  const p = change.payload || {};
  const v = (key: string, fallback: string | number | null = null): string | number | null => {
    const value = p[key];
    if (value === undefined) return fallback;
    if (value === null || typeof value === "string" || typeof value === "number") return value;
    if (typeof value === "boolean") return value ? 1 : 0;
    return fallback;
  };

  if (change.entityType === "category") {
    await db.runAsync(
      "INSERT INTO categories (id,name,normalized_name,created_at) VALUES (?,?,?,?) " +
      "ON CONFLICT(id) DO UPDATE SET name=excluded.name, normalized_name=excluded.normalized_name",
      String(v("id", change.entityId)), String(v("name", "")), String(v("normalized_name", "")),
      String(v("created_at", new Date().toISOString()))
    );
    return;
  }

  if (change.entityType === "supplier") {
    if (change.operation === "delete") {
      await db.runAsync(
        `UPDATE products SET supplier_id = NULL,
          supplier_name = '', supplier_address = '', supplier_phone = '',
          updated_at = ? WHERE supplier_id = ?`,
        new Date().toISOString(),
        change.entityId
      );
      await db.runAsync("DELETE FROM suppliers WHERE id = ?", change.entityId);
      return;
    }
    await db.runAsync(
      "INSERT INTO suppliers (id,name,address,phone,created_at,updated_at) VALUES (?,?,?,?,?,?) " +
      "ON CONFLICT(id) DO UPDATE SET name=excluded.name,address=excluded.address," +
      "phone=excluded.phone,updated_at=excluded.updated_at WHERE excluded.updated_at >= suppliers.updated_at",
      String(v("id", change.entityId)), String(v("name", "")),
      String(v("address", "")), String(v("phone", "")),
      String(v("created_at", new Date().toISOString())),
      String(v("updated_at", new Date().toISOString()))
    );
    return;
  }

  if (change.entityType === "product") {
    const localPhotos = await restoreProductPhotos(db, idToken, p);
    const photosJson = JSON.stringify(localPhotos);
    const hasStorePublished = p.store_published !== undefined;
    const hasStoreDescription = p.store_description !== undefined;
    const hasStoreFeatured = p.store_featured !== undefined;
    const hasStoreImageUrls = p.store_image_urls !== undefined;
    await db.runAsync(
      "INSERT INTO products (id,name,sku,barcode,category,photo_uri,photos_json,supplier_name,supplier_address,supplier_phone,supplier_id,purchase_price,selling_price,unit,minimum_stock,is_active,store_published,store_description,store_featured,store_image_urls,created_at,updated_at) " +
      "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET " +
      "name=excluded.name,sku=excluded.sku,barcode=excluded.barcode,category=excluded.category,photo_uri=excluded.photo_uri," +
      "photos_json=excluded.photos_json,supplier_name=excluded.supplier_name,purchase_price=excluded.purchase_price," +
      "selling_price=excluded.selling_price,supplier_address=excluded.supplier_address,supplier_phone=excluded.supplier_phone,supplier_id=excluded.supplier_id," +
      "unit=excluded.unit,minimum_stock=excluded.minimum_stock,is_active=excluded.is_active," +
      "store_published=CASE WHEN ?=1 THEN excluded.store_published ELSE products.store_published END," +
      "store_description=CASE WHEN ?=1 THEN excluded.store_description ELSE products.store_description END," +
      "store_featured=CASE WHEN ?=1 THEN excluded.store_featured ELSE products.store_featured END," +
      "store_image_urls=CASE WHEN ?=1 THEN excluded.store_image_urls ELSE products.store_image_urls END," +
      "updated_at=excluded.updated_at WHERE excluded.updated_at >= products.updated_at",
      String(v("id", change.entityId)), String(v("name", "")), v("sku"), v("barcode"), v("category"),
      localPhotos[0] || null, photosJson, String(v("supplier_name", "")), String(v("supplier_address", "")), String(v("supplier_phone", "")), v("supplier_id"),
      Number(v("purchase_price", 0)), Number(v("selling_price", 0)), String(v("unit", "pcs")),
      Number(v("minimum_stock", 0)), Number(v("is_active", 1)),
      Number(v("store_published", 0) ?? 0), String(v("store_description", "") ?? ""),
      Number(v("store_featured", 0) ?? 0), String(v("store_image_urls", "[]") ?? "[]"),
      String(v("created_at", new Date().toISOString())), String(v("updated_at", new Date().toISOString())),
      hasStorePublished ? 1 : 0, hasStoreDescription ? 1 : 0,
      hasStoreFeatured ? 1 : 0, hasStoreImageUrls ? 1 : 0
    );
    return;
  }

  if (change.entityType === "movement") {
    await db.runAsync(
      "INSERT INTO stock_movements (id,product_id,type,quantity,note,purchase_price,selling_price,created_at,sync_status,adjustment_direction,sale_id) " +
      "VALUES (?,?,?,?,?,?,?,?,'synced',?,?) ON CONFLICT(id) DO UPDATE SET " +
      "note=excluded.note,sale_id=excluded.sale_id,sync_status='synced'",
      String(v("id", change.entityId)), String(v("product_id", "")), String(v("type", "IN")),
      Number(v("quantity", 0)), v("note"), v("purchase_price"), v("selling_price"),
      String(v("created_at", new Date().toISOString())), Number(v("adjustment_direction", 1)), v("sale_id")
    );
    return;
  }

  if (change.entityType === "sale") {
    if (change.operation === "delete") {
      await db.runAsync("DELETE FROM sale_items WHERE sale_id = ?", change.entityId);
      await db.runAsync("DELETE FROM sales WHERE id = ?", change.entityId);
      return;
    }
    await db.runAsync(
      "INSERT INTO sales (id,invoice_number,customer_name,customer_address,customer_phone,subtotal,discount,total,note,created_at,pdf_drive_id,sync_status,stock_reconciliation_status) " +
      "VALUES (?,?,?,?,?,?,?,?,?,?,?,'synced',?) ON CONFLICT(id) DO UPDATE SET " +
      "pdf_drive_id=COALESCE(excluded.pdf_drive_id,sales.pdf_drive_id),sync_status='synced'",
      String(v("id", change.entityId)), String(v("invoice_number", "")), String(v("customer_name", "عميل نقدي")),
      String(v("customer_address", "")), String(v("customer_phone", "")),
      Number(v("subtotal", 0)), Number(v("discount", 0)), Number(v("total", 0)), v("note"),
      String(v("created_at", new Date().toISOString())), v("pdf_drive_id"),
      String(v("stock_reconciliation_status", "synced"))
    );
    return;
  }

  if (change.entityType === "sale_item") {
    await db.runAsync(
      "INSERT INTO sale_items (id,sale_id,product_id,product_name,sku,barcode,quantity,unit_price,purchase_price,line_total,stock_after) " +
      "VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET " +
      "quantity=excluded.quantity,unit_price=excluded.unit_price,line_total=excluded.line_total,stock_after=excluded.stock_after",
      String(v("id", change.entityId)), String(v("sale_id", "")), String(v("product_id", "")),
      String(v("product_name", "")), v("sku"), v("barcode"), Number(v("quantity", 0)),
      Number(v("unit_price", 0)), Number(v("purchase_price", 0)), Number(v("line_total", 0)),
      Number(v("stock_after", 0))
    );
  }
}

async function applyChanges(db: SQLiteDatabase, idToken: string, changes: CloudChange[]) {
  await db.withTransactionAsync(async () => {
    for (const change of changes) await applyChange(db, idToken, change);
  });
}

async function applyStockReconciliation(db: SQLiteDatabase, conflictProductIds: string[]) {
  await db.withTransactionAsync(async () => {
    if (conflictProductIds.length) {
      const marks = conflictProductIds.map(() => "?").join(",");
      await db.runAsync(
        `UPDATE sales SET stock_reconciliation_status='conflict'
         WHERE id IN (SELECT DISTINCT sale_id FROM sale_items WHERE product_id IN (${marks}))`,
        ...conflictProductIds
      );
      await db.runAsync(
        `UPDATE sales SET stock_reconciliation_status='synced'
         WHERE stock_reconciliation_status='conflict'
           AND id NOT IN (SELECT DISTINCT sale_id FROM sale_items WHERE product_id IN (${marks}))
           AND NOT EXISTS (SELECT 1 FROM sync_queue q WHERE q.entity_type='sale' AND q.entity_id=sales.id AND q.status='pending')`,
        ...conflictProductIds
      );
    } else {
      await db.runAsync(
        `UPDATE sales SET stock_reconciliation_status='synced'
         WHERE stock_reconciliation_status IN ('pending','conflict')
           AND NOT EXISTS (SELECT 1 FROM sync_queue q WHERE q.entity_type='sale' AND q.entity_id=sales.id AND q.status='pending')`
      );
    }
    await db.runAsync(
      `UPDATE sales SET stock_reconciliation_status='synced'
       WHERE stock_reconciliation_status='pending'
         AND NOT EXISTS (SELECT 1 FROM sync_queue q WHERE q.entity_type='sale' AND q.entity_id=sales.id AND q.status='pending')`
    );
  });
}

async function pullAllChanges(
  db: SQLiteDatabase,
  authToken: string,
  currentDevice: string,
  startingCursor: number
) {
  let cursor = startingCursor;
  let downloaded = 0;
  let hasMore = false;

  for (let page = 0; page < 100; page++) {
    const result = await callCloud<{
      changes: CloudChange[];
      cursor: number;
      hasMore: boolean;
      stockConflictProductIds?: string[];
    }>(authToken, "sync", { events: [], cursor, deviceId: currentDevice });

    await applyChanges(db, authToken, result.changes);
    await applyStockReconciliation(db, result.stockConflictProductIds || []);
    downloaded += result.changes.length;
    cursor = result.cursor;
    hasMore = result.hasMore;

    if (!hasMore || result.changes.length === 0) break;
  }

  await saveCursor(db, cursor);
  return { cursor, downloaded, hasMore };
}

export async function syncWarehouseWithGoogle(db: SQLiteDatabase, idToken: string) {
  if (!idToken) throw new Error("سجّل الدخول بحساب Google المشترك أولاً.");
  const currentDevice = await deviceId();
  const initialized = await callCloud<{ spreadsheetUrl: string; needsBootstrap: boolean; sessionToken?: string }>(idToken, "initialize");
  const authToken = initialized.sessionToken || idToken;
  if (authToken !== idToken) {
    await writeSecureValue("flashlight_google_id_token", authToken);
  }
  await uploadPendingInvoicePdfs(db, authToken);
  let cursor = await cursorValue(db);
  let downloaded = 0;
  let uploaded = 0;

  if (initialized.needsBootstrap) {
    const initial = await snapshot(db, authToken);
    const initialCount =
      initial.categories.length +
      initial.suppliers.length +
      initial.products.length +
      initial.movements.length +
      initial.sales.length +
      initial.saleItems.length;
    if (initialCount === 0) {
      throw new Error("لا توجد بيانات مخزن على هذا الجهاز. ابدأ المزامنة أولاً من الجهاز الذي يحتوي على بيانات المخزن الحالية.");
    }
    const result = await callCloud<{ cursor: number; bootstrapped: boolean }>(
      authToken, "bootstrap", { snapshot: initial, deviceId: currentDevice }
    );
    if (result.bootstrapped) {
      cursor = result.cursor;
      await saveCursor(db, cursor);
      await saveSetting(db, "google_sync_snapshot_merged", "1");
      // The initial snapshot contains every current local record.
      await db.runAsync("DELETE FROM sync_queue");
    }
  }

  // Always pull cloud changes before pushing local pending operations.
  const prePull = await pullAllChanges(db, authToken, currentDevice, cursor);
  downloaded += prePull.downloaded;
  cursor = prePull.cursor;
  if (prePull.hasMore) {
    return { uploaded, downloaded, spreadsheetUrl: initialized.spreadsheetUrl, sessionToken: authToken };
  }

  // Merge pre-existing records from this device once, without deleting cloud data.
  if (await readSetting(db, "google_sync_snapshot_merged") !== "1") {
    const localSnapshot = await snapshot(db, authToken);
    await callCloud(authToken, "mergeSnapshot", {
      snapshot: localSnapshot,
      deviceId: currentDevice,
    });
    const mergedPull = await pullAllChanges(db, authToken, currentDevice, cursor);
    downloaded += mergedPull.downloaded;
    cursor = mergedPull.cursor;
    if (mergedPull.hasMore) {
      return { uploaded, downloaded, spreadsheetUrl: initialized.spreadsheetUrl, sessionToken: authToken };
    }
    await saveSetting(db, "google_sync_snapshot_merged", "1");
  }

  for (let batch = 0; batch < 10; batch++) {
    const queue = await db.getAllAsync<QueueEvent>(
      "SELECT id,entity_type,entity_id,operation,payload FROM sync_queue " +
      "WHERE status='pending' ORDER BY created_at ASC, rowid ASC LIMIT 100"
    );
    if (!queue.length) break;

    const outgoing: QueueEvent[] = [];
    for (const event of queue) {
      if (event.entity_type === "product" && event.operation !== "delete") {
        const payload = await prepareProductPayload(db, authToken, JSON.parse(event.payload));
        outgoing.push({ ...event, payload: JSON.stringify(payload) });
      } else {
        outgoing.push(event);
      }
    }

    const result = await callCloud<{
      changes: CloudChange[];
      cursor: number;
      acknowledged: string[];
      hasMore: boolean;
    }>(authToken, "sync", { events: outgoing, cursor, deviceId: currentDevice });

    await applyChanges(db, authToken, result.changes);
    downloaded += result.changes.length;
    cursor = result.cursor;
    await saveCursor(db, cursor);
    if (result.hasMore) {
      const pulled = await pullAllChanges(db, authToken, currentDevice, cursor);
      downloaded += pulled.downloaded;
      cursor = pulled.cursor;
    }

    const acknowledged = new Set(result.acknowledged || []);
    for (const event of queue) {
      if (acknowledged.has(event.id)) {
        await db.runAsync("DELETE FROM sync_queue WHERE id = ?", event.id);
        uploaded++;
      }
    }
    if (acknowledged.size === 0) break;
  }

  const finalPull = await pullAllChanges(db, authToken, currentDevice, cursor);
  downloaded += finalPull.downloaded;
  cursor = finalPull.cursor;

  return { uploaded, downloaded, spreadsheetUrl: initialized.spreadsheetUrl, sessionToken: authToken };
}
