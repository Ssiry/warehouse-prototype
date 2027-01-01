
import type { SQLiteDatabase } from "expo-sqlite";

export async function initializeDatabase(db: SQLiteDatabase) {
  await db.execAsync("PRAGMA journal_mode = WAL;");
  await db.execAsync("PRAGMA foreign_keys = ON;");

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      sku TEXT,
      barcode TEXT,
      category TEXT,
      photo_uri TEXT,
      photos_json TEXT NOT NULL DEFAULT '[]',
      supplier_name TEXT NOT NULL DEFAULT '',
      supplier_address TEXT NOT NULL DEFAULT '',
      supplier_phone TEXT NOT NULL DEFAULT '',
      purchase_price REAL NOT NULL DEFAULT 0,
      selling_price REAL NOT NULL DEFAULT 0,
      unit TEXT NOT NULL DEFAULT 'pcs',
      minimum_stock REAL NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      store_published INTEGER NOT NULL DEFAULT 0,
      store_description TEXT NOT NULL DEFAULT '',
      store_featured INTEGER NOT NULL DEFAULT 0,
      store_image_urls TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    

    CREATE UNIQUE INDEX IF NOT EXISTS idx_products_sku
      ON products(sku)
      WHERE sku IS NOT NULL AND sku <> '';

    CREATE UNIQUE INDEX IF NOT EXISTS idx_products_barcode
      ON products(barcode)
      WHERE barcode IS NOT NULL AND barcode <> '';

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      normalized_name TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      address TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_suppliers_name
      ON suppliers(name COLLATE NOCASE);

    CREATE TABLE IF NOT EXISTS stock_movements (
      id TEXT PRIMARY KEY NOT NULL,
      product_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('IN', 'OUT', 'ADJUSTMENT')),
      quantity REAL NOT NULL CHECK(quantity > 0),
      note TEXT,
      purchase_price REAL, 
      selling_price REAL,      
      created_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending'
        CHECK(sync_status IN ('pending', 'synced', 'failed')),
      FOREIGN KEY(product_id) REFERENCES products(id)
    );
        CREATE TABLE IF NOT EXISTS sales (
      id TEXT PRIMARY KEY NOT NULL,
      invoice_number TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL DEFAULT 'عميل نقدي',
      customer_address TEXT NOT NULL DEFAULT '',
      customer_phone TEXT NOT NULL DEFAULT '',
      subtotal REAL NOT NULL DEFAULT 0,
      discount REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      note TEXT,
      created_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending',
      pdf_drive_id TEXT,
      stock_reconciliation_status TEXT NOT NULL DEFAULT 'synced'
    );

    CREATE TABLE IF NOT EXISTS sale_items (
      id TEXT PRIMARY KEY NOT NULL,
      sale_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      sku TEXT,
      barcode TEXT,
      quantity REAL NOT NULL CHECK(quantity > 0),
      unit_price REAL NOT NULL,
      purchase_price REAL NOT NULL DEFAULT 0,
      line_total REAL NOT NULL,
      stock_after REAL NOT NULL DEFAULT 0,
      FOREIGN KEY(sale_id) REFERENCES sales(id),
      FOREIGN KEY(product_id) REFERENCES products(id)
    );

    CREATE INDEX IF NOT EXISTS idx_sale_items_sale
      ON sale_items(sale_id);

    CREATE INDEX IF NOT EXISTS idx_sales_created
      ON sales(created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_movements_product_date
      ON stock_movements(product_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS sync_queue (
      id TEXT PRIMARY KEY NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      operation TEXT NOT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      retry_count INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT
    );
  `);
  // Safe migration: store the Google Drive invoice PDF reference.
  const saleColumns = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(sales)"
  );

  if (!saleColumns.some(column => column.name === "pdf_drive_id")) {
    await db.execAsync("ALTER TABLE sales ADD COLUMN pdf_drive_id TEXT;");
  }

  if (!saleColumns.some(column => column.name === "customer_address")) {
    await db.execAsync(
      "ALTER TABLE sales ADD COLUMN customer_address TEXT NOT NULL DEFAULT '';"
    );
  }

  if (!saleColumns.some(column => column.name === "customer_phone")) {
    await db.execAsync(
      "ALTER TABLE sales ADD COLUMN customer_phone TEXT NOT NULL DEFAULT '';"
    );
  }

  if (!saleColumns.some(column => column.name === "stock_reconciliation_status")) {
    await db.execAsync(
      "ALTER TABLE sales ADD COLUMN stock_reconciliation_status TEXT NOT NULL DEFAULT 'synced';"
    );
  }

  // Safe migration: preserve stock after each sale item.
  const saleItemColumns = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(sale_items)"
  );

  if (!saleItemColumns.some(column => column.name === "stock_after")) {
    await db.execAsync(
      "ALTER TABLE sale_items ADD COLUMN stock_after REAL NOT NULL DEFAULT 0;"
    );
  }

  // Safe migration: support multiple product photos.
  const photoColumns = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(products)"
  );

  if (!photoColumns.some((column) => column.name === "photos_json")) {
    await db.execAsync(`
      ALTER TABLE products
      ADD COLUMN photos_json TEXT NOT NULL DEFAULT '[]';
    `);
  }

  // Ensure the legacy photo column exists before reading it. Older databases
  // may predate photo support, even though new databases create it above.
  const photoUriColumns = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(products)"
  );

  if (!photoUriColumns.some(column => column.name === "photo_uri")) {
    await db.execAsync("ALTER TABLE products ADD COLUMN photo_uri TEXT;");
  }

  // Preserve existing product photos in the new array structure.
  const oldPhotos = await db.getAllAsync<{
    id: string;
    photo_uri: string | null;
  }>(`
    SELECT id, photo_uri
    FROM products
    WHERE photo_uri IS NOT NULL AND trim(photo_uri) <> ''
  `);

  for (const product of oldPhotos) {
    const current = await db.getFirstAsync<{ photos_json: string | null }>(
      "SELECT photos_json FROM products WHERE id = ?",
      product.id
    );

    let hasPhotos = false;
    if (current?.photos_json) {
      try {
        const parsed = JSON.parse(current.photos_json);
        hasPhotos = Array.isArray(parsed) && parsed.length > 0;
      } catch {
        hasPhotos = false;
      }
    }

    if (!hasPhotos) {
      await db.runAsync(
        "UPDATE products SET photos_json = ? WHERE id = ?",
        JSON.stringify([product.photo_uri]),
        product.id
      );
    }
  }

  // Import existing product categories without deleting or replacing them.
  await db.execAsync(`
    INSERT OR IGNORE INTO categories (id, name, normalized_name, created_at)
    SELECT
      lower(hex(randomblob(16))),
      trim(category),
      lower(trim(category)),
      datetime('now')
    FROM products
    WHERE category IS NOT NULL AND trim(category) <> ''
    GROUP BY lower(trim(category));
  `);
  // Safe migration: product supplier and pricing.
  const productColumns = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(products)"
  );

  if (!productColumns.some(column => column.name === "supplier_name")) {
    await db.execAsync(
      "ALTER TABLE products ADD COLUMN supplier_name TEXT NOT NULL DEFAULT '';"
    );
  }

  if (!productColumns.some(column => column.name === "supplier_id")) {
    await db.execAsync(
      "ALTER TABLE products ADD COLUMN supplier_id TEXT;"
    );
  }

  if (!productColumns.some(column => column.name === "supplier_address")) {
    await db.execAsync(
      "ALTER TABLE products ADD COLUMN supplier_address TEXT NOT NULL DEFAULT '';"
    );
  }

  if (!productColumns.some(column => column.name === "supplier_phone")) {
    await db.execAsync(
      "ALTER TABLE products ADD COLUMN supplier_phone TEXT NOT NULL DEFAULT '';"
    );
  }

  await db.execAsync(`
    INSERT OR IGNORE INTO suppliers (id, name, address, phone, created_at, updated_at)
    SELECT
      lower(hex(randomblob(16))),
      trim(supplier_name),
      COALESCE(trim(supplier_address), ''),
      COALESCE(trim(supplier_phone), ''),
      datetime('now'),
      datetime('now')
    FROM products
    WHERE supplier_name IS NOT NULL AND trim(supplier_name) <> ''
    GROUP BY lower(trim(supplier_name)), COALESCE(trim(supplier_address), ''), COALESCE(trim(supplier_phone), '');

    UPDATE products
    SET supplier_id = (
      SELECT s.id
      FROM suppliers s
      WHERE lower(trim(s.name)) = lower(trim(products.supplier_name))
        AND trim(COALESCE(s.address, '')) = trim(COALESCE(products.supplier_address, ''))
        AND trim(COALESCE(s.phone, '')) = trim(COALESCE(products.supplier_phone, ''))
      LIMIT 1
    )
    WHERE supplier_id IS NULL AND trim(COALESCE(supplier_name, '')) <> '';
  `);

  if (!productColumns.some(column => column.name === "purchase_price")) {
    await db.execAsync(
      "ALTER TABLE products ADD COLUMN purchase_price REAL NOT NULL DEFAULT 0;"
    );
  }

  if (!productColumns.some(column => column.name === "selling_price")) {
    await db.execAsync(
      "ALTER TABLE products ADD COLUMN selling_price REAL NOT NULL DEFAULT 0;"
    );

  }


  // Safe migration: preserve prices on individual stock movements.
  const movementColumns = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(stock_movements)"
  );

  if (!movementColumns.some(column => column.name === "purchase_price")) {
    await db.execAsync(
      "ALTER TABLE stock_movements ADD COLUMN purchase_price REAL;"
    );
  }

  if (!movementColumns.some(column => column.name === "selling_price")) {
    await db.execAsync(
      "ALTER TABLE stock_movements ADD COLUMN selling_price REAL;"
    );
  }
  // Safe migration: track whether stock adjustments increase or decrease stock.
  if (!movementColumns.some(column => column.name === "adjustment_direction")) {
    await db.execAsync(`
      ALTER TABLE stock_movements
      ADD COLUMN adjustment_direction INTEGER NOT NULL DEFAULT 1
      CHECK(adjustment_direction IN (-1, 1));
    `);
  }
  // Safe migration: link stock movements to invoices.
  const currentMovementColumns = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(stock_movements)"
  );

  if (!currentMovementColumns.some(column => column.name === "sale_id")) {
    await db.execAsync(
      "ALTER TABLE stock_movements ADD COLUMN sale_id TEXT REFERENCES sales(id);"
    );
  }

  await db.execAsync(`
    CREATE INDEX IF NOT EXISTS idx_movements_sale
      ON stock_movements(sale_id);
  `);


  // Safe migrations: optional public storefront fields. Existing products stay unpublished.
  const storeColumns = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(products)"
  );
  if (!storeColumns.some(column => column.name === "store_published")) {
    await db.execAsync("ALTER TABLE products ADD COLUMN store_published INTEGER NOT NULL DEFAULT 0;");
  }
  if (!storeColumns.some(column => column.name === "store_description")) {
    await db.execAsync("ALTER TABLE products ADD COLUMN store_description TEXT NOT NULL DEFAULT '';");
  }
  if (!storeColumns.some(column => column.name === "store_featured")) {
    await db.execAsync("ALTER TABLE products ADD COLUMN store_featured INTEGER NOT NULL DEFAULT 0;");
  }
  if (!storeColumns.some(column => column.name === "store_image_urls")) {
    await db.execAsync("ALTER TABLE products ADD COLUMN store_image_urls TEXT NOT NULL DEFAULT '[]';");
  }

}
