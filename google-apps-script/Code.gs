/**
 * Flash Light Warehouse - Google Sheets + Drive sync backend.
 *
 * Deploy as a Web App:
 *   Execute as: Me
 *   Who has access: Anyone
 *
 * Security: every request must include a Google ID token. The token audience
 * and verified email are checked against Script Properties before any action.
 *
 * Required Script Properties:
 *   OWNER_EMAIL = the shared warehouse Google account email
 *   GOOGLE_OAUTH_CLIENT_IDS = comma-separated OAuth client IDs (web/android/ios)
 *
 * The app never receives a service-account key or the owner's Drive credentials.
 */

const VERSION = "1.0.0";
const TABLES = {
  supplier: {
    sheet: "Suppliers",
    headers: ["id", "name", "address", "phone", "created_at", "updated_at"]
  },
  category: {
    sheet: "Categories",
    headers: ["id", "name", "normalized_name", "created_at"]
  },
  product: {
    sheet: "Products",
    headers: [
      "id", "name", "sku", "barcode", "category", "photo_uri",
      "photos_json", "photos_drive_json", "supplier_name", "supplier_address", "supplier_phone",
      "supplier_id",
      "purchase_price", "selling_price", "unit", "minimum_stock",
      "is_active", "created_at", "updated_at", "store_published",
      "store_description", "store_featured", "store_image_urls"
    ]
  },
  movement: {
    sheet: "StockMovements",
    headers: [
      "id", "product_id", "type", "quantity", "note", "purchase_price",
      "selling_price", "adjustment_direction", "sale_id", "created_at"
    ]
  },
  sale: {
    sheet: "Sales",
    headers: [
      "id", "invoice_number", "customer_name", "customer_address", "customer_phone", "subtotal", "discount",
      "total", "note", "created_at", "pdf_drive_id", "pdf_drive_url"
    ]
  },
  sale_item: {
    sheet: "SaleItems",
    headers: [
      "id", "sale_id", "product_id", "product_name", "sku", "barcode",
      "quantity", "unit_price", "purchase_price", "line_total", "stock_after"
    ]
  }
};

function doGet(e) {
  const params = (e && e.parameter) || {};
  if (String(params.action || "") === "publicCatalog") {
    const payload = publicCatalog_();
    const callback = String(params.callback || "");
    if (callback) {
      if (!/^__[A-Za-z0-9_$]+$/.test(callback)) {
        return json_({ ok: false, error: "Invalid callback." });
      }
      return ContentService.createTextOutput(callback + "(" + JSON.stringify(payload) + ");")
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return json_(payload);
  }
  return json_({ ok: true, service: "Flash Light Warehouse Sync", version: VERSION });
}

/**
 * Public, read-only storefront feed. Only explicitly published active products
 * are returned. Private supplier, purchase, barcode, invoice and sales data
 * are never included. Image URLs must be deliberately supplied in
 * store_image_urls; private Drive file IDs are never exposed automatically.
 */
function publicCatalog_() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get("public_catalog_v1");
  if (cached) return JSON.parse(cached);

  const spreadsheetId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if (!spreadsheetId) return { ok: true, products: [], categories: [], updatedAt: new Date().toISOString() };

  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  const productsSheet = spreadsheet.getSheetByName("Products");
  const movementsSheet = spreadsheet.getSheetByName("StockMovements");
  if (!productsSheet || productsSheet.getLastRow() < 2) {
    return { ok: true, products: [], categories: [], updatedAt: new Date().toISOString() };
  }

  const productValues = productsSheet.getDataRange().getValues();
  const productHeaders = productValues.shift().map(function (value) { return String(value); });
  const productRows = productValues;
  const movements = movementsSheet && movementsSheet.getLastRow() > 1
    ? movementsSheet.getDataRange().getValues()
    : [];
  const movementHeaders = movements.length ? movements.shift().map(String) : [];
  const movementIndex = headerIndex_(movementHeaders);
  const stockByProduct = {};

  movements.forEach(function (row) {
    const id = String(row[movementIndex.product_id] || "");
    if (!id) return;
    const type = String(row[movementIndex.type] || "").toUpperCase();
    const quantity = Number(row[movementIndex.quantity] || 0);
    let delta = 0;
    if (type === "IN") delta = quantity;
    if (type === "OUT") delta = -quantity;
    if (type === "ADJUSTMENT") {
      const direction = movementIndex.adjustment_direction >= 0
        ? Number(row[movementIndex.adjustment_direction] || 1) : 1;
      delta = quantity * (direction < 0 ? -1 : 1);
    }
    stockByProduct[id] = (stockByProduct[id] || 0) + delta;
  });

  const index = headerIndex_(productHeaders);
  const publicProducts = [];
  const categories = {};
  productRows.forEach(function (row) {
    const published = index.store_published >= 0
      ? isTrue_(row[index.store_published]) : false;
    const active = index.is_active < 0 || isTrue_(row[index.is_active]);
    if (!published || !active) return;

    const id = String(row[index.id] || "");
    const name = String(row[index.name] || "").trim();
    if (!id || !name) return;
    const category = index.category >= 0 ? String(row[index.category] || "").trim() : "";
    const imageValue = index.store_image_urls >= 0 ? row[index.store_image_urls] : "";
    const images = parsePublicImageUrls_(imageValue);
    let description = index.store_description >= 0
      ? String(row[index.store_description] || "") : "";
    const stock = Number(stockByProduct[id] || 0);
    const product = {
      id: id,
      name: name,
      category: category,
      description: description,
      sellingPrice: Number(row[index.selling_price] || 0),
      unit: index.unit >= 0 ? String(row[index.unit] || "pcs") : "pcs",
      available: stock > 0,
      featured: index.store_featured >= 0 ? isTrue_(row[index.store_featured]) : false,
      images: images
    };
    publicProducts.push(product);
    if (category) categories[category] = true;
  });

  const result = {
    ok: true,
    products: publicProducts,
    categories: Object.keys(categories).sort(),
    updatedAt: new Date().toISOString()
  };
  try { cache.put("public_catalog_v1", JSON.stringify(result), 60); } catch (_) { /* Large catalogs can exceed the cache item limit. */ }
  return result;
}

function headerIndex_(headers) {
  const result = {};
  headers.forEach(function (header, index) { result[String(header)] = index; });
  return new Proxy(result, {
    get: function (target, property) {
      return Object.prototype.hasOwnProperty.call(target, property) ? target[property] : -1;
    }
  });
}

function isTrue_(value) {
  return value === true || value === 1 ||
    String(value || "").trim().toLowerCase() === "true" ||
    String(value || "").trim() === "1";
}

function parsePublicImageUrls_(value) {
  let parsed = [];
  try {
    parsed = Array.isArray(value) ? value : JSON.parse(String(value || "[]"));
  } catch (_) {
    parsed = [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(function (url) {
    return typeof url === "string" && /^https:\/\//i.test(url.trim()) &&
      !/drive\.google\.com\/file\/d\//i.test(url);
  }).slice(0, 10);
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const identity = verifyIdentity_(body);
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      const result = route_(body, identity);
      if (result && typeof result === "object") result.sessionToken = identity.sessionToken;
      return json_({ ok: true, result: result, version: VERSION });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return json_({
      ok: false,
      error: String(error && error.message ? error.message : error)
    });
  }
}

function verifyIdentity_(body) {
  const props = PropertiesService.getScriptProperties();
  const ownerEmail = String(props.getProperty("OWNER_EMAIL") || "").trim().toLowerCase();
  if (!ownerEmail) throw new Error("Backend setup is incomplete: configure OWNER_EMAIL.");

  if (body.sessionToken) {
    const session = verifySessionToken_(String(body.sessionToken), ownerEmail, props);
    return { email: session.email, sessionToken: String(body.sessionToken) };
  }

  const idToken = String(body.idToken || "");
  if (!idToken) throw new Error("Google sign-in is required.");
  const audiences = String(props.getProperty("GOOGLE_OAUTH_CLIENT_IDS") || "")
    .split(",").map(function (v) { return v.trim(); }).filter(Boolean);
  if (audiences.length === 0) {
    throw new Error("Backend setup is incomplete: configure GOOGLE_OAUTH_CLIENT_IDS.");
  }

  const response = UrlFetchApp.fetch(
    "https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(idToken),
    { muteHttpExceptions: true }
  );
  if (response.getResponseCode() !== 200) throw new Error("Google sign-in token is invalid or expired.");
  const token = JSON.parse(response.getContentText());
  const email = String(token.email || "").toLowerCase();
  if (token.email_verified !== "true" && token.email_verified !== true) {
    throw new Error("Google account email is not verified.");
  }
  if (email !== ownerEmail) throw new Error("Use the shared warehouse Google account: " + ownerEmail);
  if (audiences.indexOf(String(token.aud || "")) === -1) {
    throw new Error("Google OAuth client ID is not authorized in Apps Script settings.");
  }
  return { email: email, sessionToken: issueSessionToken_(email, props) };
}

function issueSessionToken_(email, props) {
  let secret = props.getProperty("SESSION_SIGNING_SECRET");
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid();
    props.setProperty("SESSION_SIGNING_SECRET", secret);
  }
  const payload = {
    email: email,
    expiresAt: Math.floor(Date.now() / 1000) + (30 * 24 * 60 * 60),
    nonce: Utilities.getUuid()
  };
  const encoded = Utilities.base64EncodeWebSafe(JSON.stringify(payload));
  const signature = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(encoded, secret)
  );
  return "fls." + encoded + "." + signature;
}

function verifySessionToken_(sessionToken, ownerEmail, props) {
  const parts = sessionToken.split(".");
  if (parts.length !== 3 || parts[0] !== "fls") throw new Error("Invalid cloud session. Sign in again.");
  const secret = props.getProperty("SESSION_SIGNING_SECRET");
  if (!secret) throw new Error("Cloud session is no longer valid. Sign in again.");
  const expected = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(parts[1], secret)
  );
  if (!constantTimeEquals_(expected, parts[2])) throw new Error("Invalid cloud session. Sign in again.");
  let payload;
  try {
    payload = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[1])).getDataAsString());
  } catch (_) {
    throw new Error("Invalid cloud session. Sign in again.");
  }
  if (String(payload.email || "").toLowerCase() !== ownerEmail) {
    throw new Error("Use the shared warehouse Google account: " + ownerEmail);
  }
  if (Number(payload.expiresAt || 0) <= Math.floor(Date.now() / 1000)) {
    throw new Error("Cloud session expired. Sign in again.");
  }
  return { email: ownerEmail };
}

function constantTimeEquals_(left, right) {
  left = String(left || "");
  right = String(right || "");
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let i = 0; i < left.length; i++) mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return mismatch === 0;
}
function route_(body, identity) {
  const action = String(body.action || "");
  if (action === "initialize") return initialize_(identity);
  if (action === "bootstrap") return bootstrap_(body.snapshot || {}, body.deviceId || "unknown");
  if (action === "mergeSnapshot") return mergeSnapshot_(body.snapshot || {}, body.deviceId || "unknown");
  if (action === "sync") return sync_(body.events || [], Number(body.cursor || 0), body.deviceId || "unknown");
  if (action === "uploadFile") return uploadFile_(body.file || {});
  if (action === "downloadFile") return downloadFile_(String(body.fileId || ""));
  throw new Error("Unsupported action.");
}

function initialize_(identity) {
  const props = PropertiesService.getScriptProperties();
  let spreadsheetId = props.getProperty("SPREADSHEET_ID");
  let rootFolderId = props.getProperty("ROOT_FOLDER_ID");
  let spreadsheet;

  if (spreadsheetId) {
    spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  } else {
    spreadsheet = SpreadsheetApp.create("Flash Light Warehouse");
    spreadsheetId = spreadsheet.getId();
    props.setProperty("SPREADSHEET_ID", spreadsheetId);
  }

  Object.keys(TABLES).forEach(function (key) {
    ensureSheet_(spreadsheet, TABLES[key].sheet, TABLES[key].headers);
  });
  ensureSheet_(spreadsheet, "SyncLedger", [
    "sequence", "operation_id", "entity_type", "entity_id",
    "operation", "payload_json", "device_id", "processed_at"
  ]);

  if (!rootFolderId) {
    const root = DriveApp.createFolder("FlashLight Warehouse");
    rootFolderId = root.getId();
    props.setProperty("ROOT_FOLDER_ID", rootFolderId);
    props.setProperty("PRODUCT_IMAGES_FOLDER_ID", root.createFolder("Product Images").getId());
    props.setProperty("INVOICES_FOLDER_ID", root.createFolder("Invoices").getId());
  }
  DriveApp.getFileById(spreadsheetId).moveTo(DriveApp.getFolderById(rootFolderId));
  const ledger = spreadsheet.getSheetByName("SyncLedger");
  return {
    spreadsheetId: spreadsheetId,
    spreadsheetUrl: spreadsheet.getUrl(),
    needsBootstrap: props.getProperty("BOOTSTRAP_COMPLETE") !== "true" && ledger.getLastRow() <= 1,
    rootFolderId: rootFolderId,
    email: identity.email,
    version: VERSION
  };
}

function bootstrap_(snapshot, deviceId) {
  const props = PropertiesService.getScriptProperties();
  const spreadsheetId = props.getProperty("SPREADSHEET_ID");
  if (!spreadsheetId) throw new Error("Run initialize before bootstrap.");
  const ledger = SpreadsheetApp.openById(spreadsheetId).getSheetByName("SyncLedger");
  if (props.getProperty("BOOTSTRAP_COMPLETE") === "true" || ledger.getLastRow() > 1) {
    props.setProperty("BOOTSTRAP_COMPLETE", "true");
    return { skipped: true, reason: "Cloud history already exists.", cursor: ledger.getLastRow() - 1 };
  }

  // Preserve foreign-key order when other devices replay the initial history.
  const rows = [
    ["category", snapshot.categories || []],
    ["supplier", snapshot.suppliers || []],
    ["product", snapshot.products || []],
    ["sale", snapshot.sales || []],
    ["sale_item", snapshot.saleItems || []],
    ["movement", snapshot.movements || []]
  ];
  rows.forEach(function (entry) {
    entry[1].forEach(function (record) {
      applyRecord_(entry[0], "upsert", record);
      appendLedger_(record.id, entry[0], record.id, "upsert", record, deviceId);
    });
  });
  props.setProperty("BOOTSTRAP_COMPLETE", "true");
  return { bootstrapped: true, cursor: ledger.getLastRow() - 1 };
}

function mergeSnapshot_(snapshot, deviceId) {
  const props = PropertiesService.getScriptProperties();
  const spreadsheetId = props.getProperty("SPREADSHEET_ID");
  if (!spreadsheetId || props.getProperty("BOOTSTRAP_COMPLETE") !== "true") {
    throw new Error("The first warehouse device must complete the initial cloud bootstrap.");
  }
  const ledger = SpreadsheetApp.openById(spreadsheetId).getSheetByName("SyncLedger");
  const known = ledgerOperationIds_(ledger);
  const rows = [
    ["category", snapshot.categories || []],
    ["supplier", snapshot.suppliers || []],
    ["product", snapshot.products || []],
    ["sale", snapshot.sales || []],
    ["sale_item", snapshot.saleItems || []],
    ["movement", snapshot.movements || []]
  ];

  rows.forEach(function (entry) {
    entry[1].forEach(function (record) {
      const version = String(record.updated_at || record.created_at || "");
      const operationId = "merge:" + deviceId + ":" + entry[0] + ":" + record.id + ":" + version;
      if (known[operationId]) return;
      applyRecord_(entry[0], "upsert", record);
      appendLedger_(operationId, entry[0], record.id, "upsert", record, deviceId);
      known[operationId] = true;
    });
  });

  return { merged: true, cursor: ledger.getLastRow() - 1 };
}

function sync_(events, cursor, deviceId) {
  const props = PropertiesService.getScriptProperties();
  const spreadsheetId = props.getProperty("SPREADSHEET_ID");
  if (!spreadsheetId) throw new Error("Run initialize before syncing.");
  if (!Array.isArray(events) || events.length > 200) throw new Error("Send between 0 and 200 events per batch.");

  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  const ledger = spreadsheet.getSheetByName("SyncLedger");
  const known = ledgerOperationIds_(ledger);

  events.forEach(function (event) {
    const operationId = String(event.id || "");
    if (!operationId || known[operationId]) return;
    const entityType = String(event.entity_type || "");
    const operation = String(event.operation || "");
    let payload;
    try { payload = typeof event.payload === "string" ? JSON.parse(event.payload) : event.payload; }
    catch (_) { throw new Error("Invalid payload for operation " + operationId); }
    if (!payload || typeof payload !== "object") throw new Error("Missing payload for operation " + operationId);

    if (entityType === "sale" && operation === "delete") {
      deleteRecord_("sale", String(event.entity_id || payload.id || ""));
    } else {
      applyRecord_(entityType, operation, payload);
    }
    appendLedger_(operationId, entityType, String(event.entity_id || payload.id || ""), operation, payload, deviceId);
    known[operationId] = true;
  });

  const lastRow = ledger.getLastRow();
  const startRow = Math.max(2, cursor + 2);
  const pageSize = 250;
  const endRow = Math.min(lastRow, startRow + pageSize - 1);
  const rowCount = Math.max(0, endRow - startRow + 1);
  let changes = [];
  if (rowCount > 0) {
    changes = ledger.getRange(startRow, 1, rowCount, 8).getValues().map(function (row, index) {
      return {
        cursor: startRow + index - 1,
        operationId: String(row[1]),
        entityType: String(row[2]),
        entityId: String(row[3]),
        operation: String(row[4]),
        payload: safeJson_(row[5]),
        deviceId: String(row[6]),
        processedAt: String(row[7])
      };
    });
  }
  return {
    changes: changes,
    cursor: rowCount > 0 ? endRow - 1 : cursor,
    acknowledged: events.map(function (event) { return String(event.id || ""); }).filter(Boolean),
    hasMore: endRow < lastRow,
    stockConflictProductIds: getStockConflictProductIds_(spreadsheet)
  };
}

function applyRecord_(entityType, operation, payload) {
  if (entityType === "sale" && payload.pdf_drive_id) {
    payload.pdf_drive_url = "https://drive.google.com/file/d/" + payload.pdf_drive_id + "/view";
  }
  const table = TABLES[entityType];
  if (!table) throw new Error("Unsupported entity type: " + entityType);
  if (operation === "delete") {
    deleteRecord_(entityType, String(payload.id || ""));
    return;
  }
  const id = String(payload.id || "");
  if (!id) throw new Error("Every cloud record must have a stable id.");
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName(table.sheet);

  // Existing Sheets may have appended columns in an order that differs from
  // the current schema. Map against the real header row, never static indexes.
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    .map(function (header) { return String(header); });
  const idColumn = headers.indexOf("id") + 1;
  if (idColumn < 1) throw new Error("Missing id column in " + table.sheet + ".");

  const lastRow = sheet.getLastRow();
  let targetRow = -1;
  if (lastRow >= 2) {
    const found = sheet.getRange(2, idColumn, lastRow - 1, 1)
      .createTextFinder(id).matchEntireCell(true).findNext();
    if (found) targetRow = found.getRow();
  }

  if (targetRow > 0 && entityType === "product") {
    const updatedColumn = headers.indexOf("updated_at") + 1;
    const cloudUpdatedAt = updatedColumn > 0
      ? String(sheet.getRange(targetRow, updatedColumn).getValue() || "") : "";
    const incomingUpdatedAt = String(payload.updated_at || "");
    if (cloudUpdatedAt && incomingUpdatedAt && cloudUpdatedAt > incomingUpdatedAt) return;
  }

  // Preserve columns unknown to an older app version. Explicit null still
  // clears a value; only omitted (undefined) fields retain their old value.
  const existingRow = targetRow > 0
    ? sheet.getRange(targetRow, 1, 1, headers.length).getValues()[0]
    : new Array(headers.length).fill("");
  const row = headers.map(function (header, index) {
    const value = payload[header];
    if (value === undefined) return existingRow[index] === undefined ? "" : existingRow[index];
    if (value === null) return "";
    return typeof value === "object" ? JSON.stringify(value) : value;
  });

  if (targetRow > 0) {
    sheet.getRange(targetRow, 1, 1, headers.length).setValues([row]);
  } else {
    sheet.appendRow(row);
  }

  if (entityType === "product" || entityType === "movement") {
    CacheService.getScriptCache().remove("public_catalog_v1");
  }
}

function deleteRecord_(entityType, id) {
  if (!id) return;
  const table = TABLES[entityType];
  if (!table) throw new Error("Unsupported entity type: " + entityType);
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  if (entityType === "sale") deleteRowsByValue_(spreadsheet.getSheetByName("SaleItems"), 2, id);
  deleteRowsByValue_(spreadsheet.getSheetByName(table.sheet), 1, id);
  if (entityType === "product" || entityType === "movement") {
    CacheService.getScriptCache().remove("public_catalog_v1");
  }
}

function deleteRowsByValue_(sheet, column, value) {
  if (!sheet || sheet.getLastRow() < 2) return;
  const matches = sheet.getRange(2, column, sheet.getLastRow() - 1, 1)
    .createTextFinder(value).matchEntireCell(true).findAll();
  matches.reverse().forEach(function (cell) { sheet.deleteRow(cell.getRow()); });
}

function appendLedger_(operationId, entityType, entityId, operation, payload, deviceId) {
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName("SyncLedger");
  sheet.appendRow([
    sheet.getLastRow(),
    operationId,
    entityType,
    entityId,
    operation,
    JSON.stringify(payload),
    deviceId,
    new Date().toISOString()
  ]);
}

function ledgerOperationIds_(sheet) {
  const result = {};
  if (sheet.getLastRow() < 2) return result;
  sheet.getRange(2, 2, sheet.getLastRow() - 1, 1).getValues().forEach(function (row) {
    result[String(row[0])] = true;
  });
  return result;
}

function uploadFile_(file) {
  const name = String(file.name || "attachment");
  const mimeType = String(file.mimeType || "application/octet-stream");
  const base64 = String(file.base64 || "");
  const kind = String(file.kind || "product");
  const fileKey = String(file.fileKey || "");
  const props = PropertiesService.getScriptProperties();
  const parentId = kind === "invoice"
    ? props.getProperty("INVOICES_FOLDER_ID")
    : props.getProperty("PRODUCT_IMAGES_FOLDER_ID");
  if (!parentId) throw new Error("Drive folders are not initialized.");
  if (!base64 || base64.length > 8 * 1024 * 1024) throw new Error("File is empty or exceeds the 6 MB upload limit.");

  // Stable file keys make retries idempotent if the network drops after Drive saved the file.
  const propertyKey = fileKey ? "DRIVE_FILE_" + Utilities.base64EncodeWebSafe(fileKey) : "";
  if (propertyKey) {
    const existingId = props.getProperty(propertyKey);
    if (existingId) {
      try {
        const existingFile = DriveApp.getFileById(existingId);
        if (!existingFile.isTrashed()) {
          return { fileId: existingId, name: existingFile.getName(), mimeType: existingFile.getMimeType() };
        }
      } catch (_) {
        props.deleteProperty(propertyKey);
      }
    }
  }

  const bytes = Utilities.base64Decode(base64);
  const blob = Utilities.newBlob(bytes, mimeType, name);
  const fileObject = DriveApp.getFolderById(parentId).createFile(blob);
  if (propertyKey) props.setProperty(propertyKey, fileObject.getId());
  return { fileId: fileObject.getId(), name: fileObject.getName(), mimeType: fileObject.getMimeType() };
}

function downloadFile_(fileId) {
  if (!fileId) throw new Error("Missing Drive file ID.");
  const file = DriveApp.getFileById(fileId);
  return {
    fileId: fileId,
    name: file.getName(),
    mimeType: file.getMimeType(),
    base64: Utilities.base64Encode(file.getBlob().getBytes())
  };
}

function ensureSheet_(spreadsheet, name, headers) {
  let sheet = spreadsheet.getSheetByName(name);
  if (!sheet) sheet = spreadsheet.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    return;
  }

  // Add new schema columns without disturbing existing rows or column order.
  const existing = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    .map(function (value) { return String(value); });
  const missing = headers.filter(function (header) { return existing.indexOf(header) === -1; });
  if (missing.length) {
    sheet.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
  }
}

function safeJson_(value) {
  try { return JSON.parse(String(value || "{}")); } catch (_) { return {}; }
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}


function getStockConflictProductIds_(spreadsheet) {
  const table = TABLES.movement;
  const sheet = spreadsheet.getSheetByName(table.sheet);
  if (!sheet || sheet.getLastRow() < 2) return [];

  const headers = table.headers;
  const productIndex = headers.indexOf("product_id");
  const typeIndex = headers.indexOf("type");
  const quantityIndex = headers.indexOf("quantity");
  const directionIndex = headers.indexOf("adjustment_direction");

  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues();
  const balances = {};

  rows.forEach(function (row) {
    const id = String(row[productIndex] || "");
    const type = String(row[typeIndex] || "");
    const quantity = Number(row[quantityIndex] || 0);
    const direction = Number(directionIndex >= 0 ? row[directionIndex] : 1) || 1;

    if (!id || !Number.isFinite(quantity)) return;

    const delta = type === "IN" ? quantity :
      type === "OUT" ? -quantity :
      type === "ADJUSTMENT" ? quantity * direction : 0;

    balances[id] = (balances[id] || 0) + delta;
  });

  return Object.keys(balances).filter(function (id) {
    return balances[id] < -0.000001;
  });
}
