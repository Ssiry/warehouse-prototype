
import type { SQLiteDatabase } from "expo-sqlite";
import { buildInvoiceNumber } from "../utils/invoiceNumber";

export type Product = {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  category: string | null;
  photo_uri: string | null;
  photos_json: string;
  supplier_name: string;
  supplier_address: string;
  supplier_phone: string;
  supplier_id: string | null;
  purchase_price: number;
  selling_price: number;
  unit: string;
  minimum_stock: number;
  is_active: number;
  store_published: number;
  store_description: string;
  store_featured: number;
  store_image_urls: string;
  created_at: string;
  updated_at: string;
};

export function getProductPhotos(product: Product): string[] {
  try {
    const parsed = JSON.parse(product.photos_json || "[]");

    if (Array.isArray(parsed)) {
      return parsed.filter(
        (photo): photo is string =>
          typeof photo === "string" && photo.trim().length > 0
      );
    }
  } catch {
    // Fall back to the legacy photo field.
  }

  return product.photo_uri ? [product.photo_uri] : [];
}

export type Category = {
  id: string;
  name: string;
  normalized_name: string;
  created_at: string;
};

export type Supplier = {
  id: string;
  name: string;
  address: string;
  phone: string;
  created_at: string;
  updated_at: string;
};

export async function listSuppliers(
  db: SQLiteDatabase,
  query = ""
): Promise<Supplier[]> {
  const q = `%${query.trim()}%`;
  return db.getAllAsync<Supplier>(
    `SELECT * FROM suppliers
     WHERE ? = '%%'
        OR name LIKE ?
        OR address LIKE ?
        OR phone LIKE ?
     ORDER BY name COLLATE NOCASE`,
    q, q, q, q
  );
}

export async function createSupplier(
  db: SQLiteDatabase,
  input: { name: string; address: string; phone: string }
): Promise<Supplier> {
  const name = input.name.trim();
  const address = input.address.trim();
  const phone = input.phone.trim();
  if (!name) throw new Error("اسم المورد مطلوب.");

  const existing = await db.getFirstAsync<Supplier>(
    "SELECT * FROM suppliers WHERE name = ? COLLATE NOCASE",
    name
  );
  if (existing) throw new Error("هذا المورد موجود بالفعل.");

  const timestamp = now();
  const supplier: Supplier = {
    id: uid(),
    name,
    address,
    phone,
    created_at: timestamp,
    updated_at: timestamp,
  };
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "INSERT INTO suppliers (id,name,address,phone,created_at,updated_at) VALUES (?,?,?,?,?,?)",
      supplier.id, supplier.name, supplier.address, supplier.phone,
      supplier.created_at, supplier.updated_at
    );
    await enqueue(db, "supplier", supplier.id, "create", supplier);
  });
  return supplier;
}

export async function deleteSupplier(
  db: SQLiteDatabase,
  supplierId: string
): Promise<void> {
  await db.withTransactionAsync(async () => {
    const supplier = await db.getFirstAsync<Supplier>(
      "SELECT * FROM suppliers WHERE id = ?",
      supplierId
    );
    if (!supplier) throw new Error("المورد غير موجود.");

    const linkedProducts = await db.getAllAsync<{ id: string }>(
      "SELECT id FROM products WHERE supplier_id = ?",
      supplierId
    );

    await db.runAsync(
      `UPDATE products
       SET supplier_id = NULL,
           supplier_name = '',
           supplier_address = '',
           supplier_phone = '',
           updated_at = ?
       WHERE supplier_id = ?`,
      now(),
      supplierId
    );
    for (const product of linkedProducts) {
      const payload = await db.getFirstAsync<Record<string, unknown>>(
        "SELECT * FROM products WHERE id = ?",
        product.id
      );
      if (payload) {
        await enqueue(db, "product", product.id, "update", payload);
      }
    }
    await db.runAsync("DELETE FROM suppliers WHERE id = ?", supplierId);
    await enqueue(db, "supplier", supplierId, "delete", { id: supplierId });
  });
}

export type MovementWithProduct = {
  id: string;
  product_id: string;
  type: "IN" | "OUT" | "ADJUSTMENT";
  quantity: number;
  note: string | null;
  purchase_price: number | null;
  selling_price: number | null;
  created_at: string;
  sync_status: string;
  product_name: string;
  product_barcode?: string | null;
  product_sku?: string | null;
  adjustment_direction: number;
};

export type DashboardData = {
  products: number;
  totalUnits: number;
  lowStock: number;
  movementsToday: number;
  inventoryCost: number;
  potentialRevenue: number;
  todaySalesRevenue: number;
  todayCostOfSales: number;
  todayGrossProfit: number;
  todayUnpricedSales: number;
  recent: MovementWithProduct[];
};

const uid = () =>
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === "x" ? r : (r & 3 | 8)).toString(16);
  });

const now = () => new Date().toISOString();

function safeJsonArray(value?: string | null): string[] {
  try {
    const parsed = JSON.parse(value || "[]");
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function normalizeCategory(name: string) {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

// Generates a unique internal Code 128-compatible barcode value.
// The database unique index remains the final duplicate safeguard.
export async function generateBarcode(db: SQLiteDatabase): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).slice(2, 7).toUpperCase();
    const barcode = `WH${timestamp}${random}`;

    const existing = await db.getFirstAsync<{ id: string }>(
      "SELECT id FROM products WHERE barcode = ?",
      barcode
    );

    if (!existing) return barcode;
  }

  throw new Error("Could not generate a unique barcode. Please try again.");
}

export async function listCategories(
  db: SQLiteDatabase
): Promise<Category[]> {
  return db.getAllAsync<Category>(
    "SELECT * FROM categories ORDER BY name COLLATE NOCASE"
  );
}

export async function createCategory(
  db: SQLiteDatabase,
  name: string
): Promise<Category> {
  const cleanName = name.trim().replace(/\s+/g, " ");
  const normalized = normalizeCategory(cleanName);

  if (!cleanName) {
    throw new Error("Category name is required.");
  }

  const existing = await db.getFirstAsync<Category>(
    "SELECT * FROM categories WHERE normalized_name = ?",
    normalized
  );

  if (existing) {
    throw new Error("This category already exists. Please select it.");
  }

  const category: Category = {
    id: uid(),
    name: cleanName,
    normalized_name: normalized,
    created_at: now(),
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO categories (id, name, normalized_name, created_at)
       VALUES (?, ?, ?, ?)`,
      category.id,
      category.name,
      category.normalized_name,
      category.created_at
    );

    await enqueue(db, "category", category.id, "create", category);
  });

  return category;
}

export async function listProducts(
  db: SQLiteDatabase,
  query = ""
): Promise<Product[]> {
  const q = `%${query.trim()}%`;

  return db.getAllAsync<Product>(
    `SELECT * FROM products WHERE is_active = 1
     AND (? = '%%' OR name LIKE ? OR COALESCE(sku,'') LIKE ?
     OR COALESCE(barcode,'') LIKE ? OR COALESCE(category,'') LIKE ?)
     ORDER BY name COLLATE NOCASE`,
    q, q, q, q, q
  );
}

export async function listProductsWithStock(
  db: SQLiteDatabase,
  query = ""
): Promise<(Product & { stock: number })[]> {
  const q = `%${query.trim()}%`;

  return db.getAllAsync<Product & { stock: number }>(
    `SELECT
       p.*,
       COALESCE(SUM(
         CASE
           WHEN m.type = 'IN' THEN m.quantity
           WHEN m.type = 'OUT' THEN -m.quantity
           WHEN m.type = 'ADJUSTMENT'
             THEN m.quantity * COALESCE(m.adjustment_direction, 1)
           ELSE 0
         END
       ), 0) AS stock
     FROM products p
     LEFT JOIN stock_movements m ON m.product_id = p.id
     WHERE p.is_active = 1
       AND (
         ? = '%%'
         OR p.name LIKE ?
         OR COALESCE(p.sku, '') LIKE ?
         OR COALESCE(p.barcode, '') LIKE ?
         OR COALESCE(p.category, '') LIKE ?
       )
     GROUP BY p.id
     ORDER BY p.name COLLATE NOCASE`,
    q, q, q, q, q
  );
}

export async function getProduct(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<Product>(
    "SELECT * FROM products WHERE id = ?",
    id
  );
}

export async function getProductByBarcode(
  db: SQLiteDatabase,
  barcode: string
) {
  return db.getFirstAsync<Product>(
    "SELECT * FROM products WHERE barcode = ?",
    barcode.trim()
  );
}

export async function saveProduct(
  db: SQLiteDatabase,
  input: {
    id?: string;
    name: string;
    sku: string;
    barcode: string;
    category: string;
    photo_uri?: string | null;
    photos?: string[];
    supplier_name?: string;
    supplier_address?: string;
    supplier_phone?: string;
    supplier_id?: string | null;
    purchase_price?: number;
    selling_price?: number;
    initial_quantity?: number;
    unit?: string;
    minimum_stock: number;
    store_published?: boolean;
    store_description?: string;
    store_featured?: boolean;
    store_image_urls?: string[];
  }
) {
  const timestamp = now();
  const id = input.id || uid();

  const purchasePrice = Number(input.purchase_price ?? 0);
  const sellingPrice = Number(input.selling_price ?? 0);
  const initialQuantity = Number(input.initial_quantity ?? 0);

  if (!input.name.trim()) {
    throw new Error("Product name is required.");
  }

  if (
    !Number.isFinite(purchasePrice) ||
    purchasePrice < 0 ||
    !Number.isFinite(sellingPrice) ||
    sellingPrice < 0
  ) {
    throw new Error("Product prices must be valid non-negative numbers.");
  }

  if (!Number.isFinite(initialQuantity) || initialQuantity < 0) {
    throw new Error("Initial quantity must be a valid non-negative number.");
  }

  const minimumStock = Number(input.minimum_stock);
  if (!Number.isFinite(minimumStock) || minimumStock < 0) {
    throw new Error("Minimum stock must be a valid non-negative number.");
  }

  const existing = input.id ? await getProduct(db, input.id) : null;

  if (input.id && !existing) {
    throw new Error("Product not found.");
  }

  const categoryName = input.category.trim();

  if (categoryName) {
    const normalized = normalizeCategory(categoryName);

    const category = await db.getFirstAsync<Category>(
      "SELECT * FROM categories WHERE normalized_name = ?",
      normalized
    );

    if (!category) {
      throw new Error("Please select an existing category or create a new one.");
    }
  }

  const barcode = input.barcode.trim() || await generateBarcode(db);

  const duplicate = await db.getFirstAsync<{ id: string }>(
    "SELECT id FROM products WHERE barcode = ? AND id <> ?",
    barcode,
    id
  );

  if (duplicate) {
    throw new Error("This barcode is already assigned to another product.");
  }

  let supplierName = input.supplier_name?.trim() ?? "";
  let supplierAddress = input.supplier_address?.trim() ?? "";
  let supplierPhone = input.supplier_phone?.trim() ?? "";
  if (input.supplier_id) {
    const supplier = await db.getFirstAsync<Supplier>(
      "SELECT * FROM suppliers WHERE id = ?",
      input.supplier_id
    );
    if (!supplier) throw new Error("المورد المحدد غير موجود.");
    supplierName = supplier.name;
    supplierAddress = supplier.address;
    supplierPhone = supplier.phone;
  }

  let photos: string[];

  if (input.photos !== undefined) {
    photos = input.photos.filter(
      (photo) => typeof photo === "string" && photo.trim().length > 0
    );
  } else if (input.photo_uri !== undefined) {
    // Backward compatibility with existing product forms.
    photos = input.photo_uri ? [input.photo_uri] : [];
  } else if (existing) {
    photos = getProductPhotos(existing);
  } else {
    photos = [];
  }

  const photosJson = JSON.stringify(photos);
  const primaryPhoto = photos[0] ?? null;

  const productPayload = {
    ...input,
    id,
    barcode,
    supplier_name: supplierName,
    supplier_address: supplierAddress,
    supplier_phone: supplierPhone,
    supplier_id: input.supplier_id ?? null,
    purchase_price: purchasePrice,
    selling_price: sellingPrice,
    photo_uri: primaryPhoto,
    photos_json: photosJson,
    photos,
    store_published: input.store_published === undefined ? (existing?.store_published ?? 0) : input.store_published ? 1 : 0,
    store_description: input.store_description?.trim() ?? existing?.store_description ?? "",
    store_featured: input.store_featured === undefined ? (existing?.store_featured ?? 0) : input.store_featured ? 1 : 0,
    store_image_urls: JSON.stringify(input.store_image_urls ?? safeJsonArray(existing?.store_image_urls)),
    updated_at: timestamp,
  };

  await db.withTransactionAsync(async () => {
    if (existing) {
      await db.runAsync(
        `UPDATE products SET
          name=?, sku=?, barcode=?, category=?,
          photo_uri=?, photos_json=?,
          supplier_name=?, purchase_price=?, selling_price=?,
          supplier_address=?, supplier_phone=?,
          supplier_id=?,
          unit=?, minimum_stock=?, store_published=?, store_description=?,
          store_featured=?, store_image_urls=?, updated_at=?
         WHERE id=?`,
        input.name.trim(),
        input.sku.trim() || null,
        barcode,
        categoryName || null,
        primaryPhoto,
        photosJson,
        productPayload.supplier_name,
        purchasePrice,
        sellingPrice,
        productPayload.supplier_address,
        productPayload.supplier_phone,
        productPayload.supplier_id,
        input.unit?.trim() || "pcs",
        minimumStock,
        productPayload.store_published,
        productPayload.store_description,
        productPayload.store_featured,
        productPayload.store_image_urls,
        timestamp,
        id
      );

      await enqueue(db, "product", id, "update", productPayload);
    } else {
      await db.runAsync(
        `INSERT INTO products (
          id, name, sku, barcode, category,
          photo_uri, photos_json,
          supplier_name, supplier_address, supplier_phone,
          supplier_id,
          purchase_price, selling_price,
          unit, minimum_stock, is_active, store_published, store_description,
          store_featured, store_image_urls, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`,
        id,
        input.name.trim(),
        input.sku.trim() || null,
        barcode,
        categoryName || null,
        primaryPhoto,
        photosJson,
        productPayload.supplier_name,
        productPayload.supplier_address,
        productPayload.supplier_phone,
        productPayload.supplier_id,
        purchasePrice,
        sellingPrice,
        input.unit?.trim() || "pcs",
        minimumStock,
        productPayload.store_published,
        productPayload.store_description,
        productPayload.store_featured,
        productPayload.store_image_urls,
        timestamp,
        timestamp
      );

      await enqueue(db, "product", id, "create", {
        ...productPayload,
        created_at: timestamp,
      });

      if (initialQuantity > 0) {
        const movementId = uid();

        const movementPayload = {
          id: movementId,
          product_id: id,
          type: "IN" as const,
          quantity: initialQuantity,
          note: "رصيد افتتاحي",
          purchase_price: purchasePrice,
          selling_price: sellingPrice,
          created_at: timestamp,
        };

        await db.runAsync(
          `INSERT INTO stock_movements (
            id, product_id, type, quantity, note,
            purchase_price, selling_price, created_at
          ) VALUES (?, ?, 'IN', ?, ?, ?, ?, ?)`,
          movementId,
          id,
          initialQuantity,
          "رصيد افتتاحي",
          purchasePrice,
          sellingPrice,
          timestamp
        );

        await enqueue(
          db,
          "movement",
          movementId,
          "create",
          movementPayload
        );
      }
    }
  });

  return id;
}

export async function getStockByProduct(
  db: SQLiteDatabase,
  productId: string
): Promise<number> {
  const row = await db.getFirstAsync<{ stock: number }>(
    `SELECT COALESCE(SUM(
      CASE
        WHEN type = 'IN' THEN quantity
        WHEN type = 'OUT' THEN -quantity
        WHEN type = 'ADJUSTMENT'
          THEN quantity * COALESCE(adjustment_direction, 1)
        ELSE 0
      END
    ), 0) AS stock
    FROM stock_movements
    WHERE product_id = ?`,
    productId
  );

  return row?.stock ?? 0;
}

export async function setProductStock(
  db: SQLiteDatabase,
  productId: string,
  targetQuantity: number
) {
  if (!Number.isFinite(targetQuantity) || targetQuantity < 0) {
    throw new Error("Quantity must be zero or greater.");
  }

  await db.withTransactionAsync(async () => {
    const product = await getProduct(db, productId);

    if (!product || !product.is_active) {
      throw new Error("Product is not available.");
    }

    const currentQuantity = await getStockByProduct(db, productId);
    const difference = targetQuantity - currentQuantity;

    if (Math.abs(difference) < 0.000001) return;

    const direction = difference > 0 ? 1 : -1;
    const quantity = Math.abs(difference);
    const id = uid();
    const timestamp = now();

    const movementPayload = {
      id,
      product_id: productId,
      type: "ADJUSTMENT" as const,
      quantity,
      adjustment_direction: direction,
      note: direction === 1
        ? "تسوية زيادة: تعديل الكمية"
        : "تسوية نقص: تعديل الكمية",
      purchase_price: product.purchase_price ?? 0,
      selling_price: product.selling_price ?? 0,
      created_at: timestamp,
    };

    await db.runAsync(
      `INSERT INTO stock_movements (
        id,
        product_id,
        type,
        quantity,
        note,
        purchase_price,
        selling_price,
        adjustment_direction,
        created_at
      ) VALUES (?, ?, 'ADJUSTMENT', ?, ?, ?, ?, ?, ?)`,
      id,
      productId,
      quantity,
      movementPayload.note,
      movementPayload.purchase_price,
      movementPayload.selling_price,
      direction,
      timestamp
    );

    await enqueue(
      db,
      "movement",
      id,
      "create",
      movementPayload
    );
  });
}

async function enqueue(
  db: SQLiteDatabase,
  entityType: string,
  entityId: string,
  operation: string,
  payload: unknown
) {
  await db.runAsync(
    `INSERT INTO sync_queue
     (id, entity_type, entity_id, operation, payload, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    uid(),
    entityType,
    entityId,
    operation,
    JSON.stringify(payload),
    now()
  );
}

export async function createMovement(
  db: SQLiteDatabase,
  input: {
    product_id: string;
    type: "IN" | "OUT";
    quantity: number;
    note: string;
  }
) {
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new Error("Quantity must be greater than zero.");
  }

  await db.withTransactionAsync(async () => {
    const product = await getProduct(db, input.product_id);

    if (!product || !product.is_active) {
      throw new Error("Product is not available.");
    }

    const current = await getStockByProduct(db, input.product_id);

    if (input.type === "OUT" && input.quantity > current) {
      throw new Error(`Insufficient stock. Available: ${current}.`);
    }

    const id = uid();
    const timestamp = now();

    const purchasePrice = product.purchase_price ?? 0;
    const sellingPrice = product.selling_price ?? 0;

    const movementPayload = {
      ...input,
      id,
      purchase_price: purchasePrice,
      selling_price: sellingPrice,
      created_at: timestamp,
    };

    await db.runAsync(
      `INSERT INTO stock_movements (
        id,
        product_id,
        type,
        quantity,
        note,
        purchase_price,
        selling_price,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      input.product_id,
      input.type,
      input.quantity,
      input.note || null,
      purchasePrice,
      sellingPrice,
      timestamp
    );

    await enqueue(
      db,
      "movement",
      id,
      "create",
      movementPayload
    );
  });
}
export type SaleItemInput = {
  product_id: string;
  quantity: number;
  unit_price: number;
};

export async function createSale(
  db: SQLiteDatabase,
  input: {
    customer_name: string;
    customer_address?: string;
    customer_phone?: string;
    discount: number;
    items: SaleItemInput[];
    note?: string;
    stock_reconciliation_status?: "pending" | "synced";
  }
) {
  if (!input.items.length) {
    throw new Error("لا توجد منتجات في الفاتورة.");
  }

  if (!Number.isFinite(input.discount) || input.discount < 0) {
    throw new Error("الخصم غير صحيح.");
  }

  const saleId = uid();
  let invoiceNumber = "";
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = buildInvoiceNumber(new Date(), uid());
    const existing = await db.getFirstAsync<{ id: string }>(
      "SELECT id FROM sales WHERE invoice_number = ?",
      candidate
    );
    if (!existing) {
      invoiceNumber = candidate;
      break;
    }
  }
  if (!invoiceNumber) {
    throw new Error("تعذر إنشاء رقم فاتورة فريد. حاول مرة أخرى.");
  }
  const timestamp = now();
  const customerName = input.customer_name.trim() || "عميل نقدي";
  const customerAddress = input.customer_address?.trim() ?? "";
  const customerPhone = input.customer_phone?.trim() ?? "";

  let subtotal = 0;
  let total = 0;

  let invoiceItems: Array<{
    product_id: string;
    product_name: string;
    sku: string | null;
    barcode: string | null;
    quantity: number;
    unit_price: number;
    purchase_price: number;
    line_total: number;
    stock_after: number;
  }> = [];

  await db.withTransactionAsync(async () => {
    const preparedItems = [];
    const requestedByProduct = new Map<string, number>();
    for (const item of input.items) {
      if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
        throw new Error("بيانات أحد المنتجات غير صحيحة.");
      }
      requestedByProduct.set(
        item.product_id,
        (requestedByProduct.get(item.product_id) ?? 0) + item.quantity
      );
    }

    const remainingStockByProduct = new Map<string, number>();

    for (const item of input.items) {
      if (
        !Number.isFinite(item.unit_price) ||
        item.unit_price < 0
      ) {
        throw new Error("بيانات أحد المنتجات غير صحيحة.");
      }

      const product = await getProduct(db, item.product_id);

      if (!product || !product.is_active) {
        throw new Error("أحد المنتجات غير متاح.");
      }

      const currentStock = remainingStockByProduct.has(product.id)
        ? remainingStockByProduct.get(product.id)!
        : await getStockByProduct(db, product.id);
      const requestedQuantity = requestedByProduct.get(product.id) ?? item.quantity;

      if (!remainingStockByProduct.has(product.id) && requestedQuantity > currentStock) {
        throw new Error(
          `الكمية المطلوبة من ${product.name} أكبر من المتاح (${currentStock}).`
        );
      }

      const stock = currentStock;
      remainingStockByProduct.set(product.id, currentStock - item.quantity);

      const lineTotal = item.quantity * item.unit_price;

      subtotal += lineTotal;

      preparedItems.push({
        ...item,
        product,
        stock,
        lineTotal,
      });
    }

    invoiceItems = preparedItems.map(item => ({
      product_id: item.product.id,
      product_name: item.product.name,
      sku: item.product.sku,
      barcode: item.product.barcode,
      quantity: item.quantity,
      unit_price: item.unit_price,
      purchase_price: item.product.purchase_price,
      line_total: item.lineTotal,
      stock_after: item.stock - item.quantity,
    }));

    if (input.discount > subtotal) {
      throw new Error("الخصم لا يمكن أن يتجاوز إجمالي الفاتورة.");
    }

    total = subtotal - input.discount;

    const salePayload = {
      id: saleId,
      invoice_number: invoiceNumber,
      customer_name: customerName,
      customer_address: customerAddress,
      customer_phone: customerPhone,
      subtotal,
      discount: input.discount,
      total,
      note: input.note?.trim() || null,
      created_at: timestamp,
      stock_reconciliation_status: input.stock_reconciliation_status || "pending",
    };

    await db.runAsync(
      `INSERT INTO sales (
        id, invoice_number, customer_name,
        customer_address, customer_phone,
        subtotal, discount, total, note, created_at, stock_reconciliation_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      saleId,
      invoiceNumber,
      customerName,
      customerAddress,
      customerPhone,
      subtotal,
      input.discount,
      total,
      input.note?.trim() || null,
      timestamp,
      input.stock_reconciliation_status || "pending"
    );

    await enqueue(db, "sale", saleId, "create", salePayload);

    for (const item of preparedItems) {
      const itemId = uid();
      const movementId = uid();

      const saleItemPayload = {
        id: itemId,
        sale_id: saleId,
        product_id: item.product.id,
        product_name: item.product.name,
        sku: item.product.sku,
        barcode: item.product.barcode,
        quantity: item.quantity,
        unit_price: item.unit_price,
        purchase_price: item.product.purchase_price,
        line_total: item.lineTotal,
        stock_after: item.stock - item.quantity,
      };

      await db.runAsync(
        `INSERT INTO sale_items (
          id, sale_id, product_id, product_name,
          sku, barcode, quantity, unit_price,
          purchase_price, line_total, stock_after
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        itemId,
        saleId,
        item.product.id,
        item.product.name,
        item.product.sku,
        item.product.barcode,
        item.quantity,
        item.unit_price,
        item.product.purchase_price,
        item.lineTotal,
        item.stock - item.quantity
      );

      await enqueue(db, "sale_item", itemId, "create", saleItemPayload);

      const movementPayload = {
        id: movementId,
        product_id: item.product.id,
        type: "OUT" as const,
        quantity: item.quantity,
        note: `بيع فاتورة ${invoiceNumber}`,
        purchase_price: item.product.purchase_price,
        selling_price: item.unit_price,
        sale_id: saleId,
        created_at: timestamp,
      };

      await db.runAsync(
        `INSERT INTO stock_movements (
          id, product_id, type, quantity, note,
          purchase_price, selling_price, sale_id, created_at
        ) VALUES (?, ?, 'OUT', ?, ?, ?, ?, ?, ?)`,
        movementId,
        item.product.id,
        item.quantity,
        movementPayload.note,
        movementPayload.purchase_price,
        movementPayload.selling_price,
        saleId,
        timestamp
      );

      await enqueue(
        db,
        "movement",
        movementId,
        "create",
        movementPayload
      );
    }
  });

  return {
    id: saleId,
    invoice_number: invoiceNumber,
    customer_name: customerName,
    customer_address: customerAddress,
    customer_phone: customerPhone,
    created_at: timestamp,
    note: input.note?.trim() || "",
    subtotal,
    discount: input.discount,
    total,
    items: invoiceItems,
  };
}

export async function listMovements(

  db: SQLiteDatabase,
  limit = 100
): Promise<MovementWithProduct[]> {
  return db.getAllAsync<MovementWithProduct>(
    `SELECT m.*, p.name AS product_name,
            p.barcode AS product_barcode, p.sku AS product_sku
     FROM stock_movements m
     JOIN products p ON p.id = m.product_id
     ORDER BY m.created_at DESC LIMIT ?`,
    limit
  );
}

export async function getDashboard(
  db: SQLiteDatabase
): Promise<DashboardData> {
  const productRow = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM products WHERE is_active=1"
  );

  const stockRows = await db.getAllAsync<{
    product_id: string;
    stock: number;
    minimum_stock: number;
    purchase_price: number;
    selling_price: number;
  }>(
    `SELECT p.id AS product_id, p.minimum_stock,
      p.purchase_price, p.selling_price,
      COALESCE(SUM(
        CASE
          WHEN m.type='IN' THEN m.quantity
          WHEN m.type='OUT' THEN -m.quantity
          WHEN m.type='ADJUSTMENT'
            THEN m.quantity * COALESCE(m.adjustment_direction, 1)
          ELSE 0
        END
      ), 0) AS stock
     FROM products p
     LEFT JOIN stock_movements m ON m.product_id=p.id
     WHERE p.is_active=1
     GROUP BY p.id`
  );

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const todaySummary = await db.getFirstAsync<{
    movements: number;
    salesRevenue: number;
    costOfSales: number;
    unpricedSales: number;
  }>(
    `SELECT
      (SELECT COUNT(*) FROM stock_movements
       WHERE created_at >= ? AND created_at < ?) AS movements,
      (SELECT COALESCE(SUM(total), 0) FROM sales
       WHERE created_at >= ? AND created_at < ?) AS salesRevenue,
      (SELECT COALESCE(SUM(si.quantity * si.purchase_price), 0)
       FROM sale_items si
       INNER JOIN sales s ON s.id = si.sale_id
       WHERE s.created_at >= ? AND s.created_at < ?) AS costOfSales,
      (SELECT COALESCE(SUM(
         CASE WHEN si.purchase_price <= 0 THEN si.quantity ELSE 0 END
       ), 0)
       FROM sale_items si
       INNER JOIN sales s ON s.id = si.sale_id
       WHERE s.created_at >= ? AND s.created_at < ?) AS unpricedSales`,
    today.toISOString(),
    tomorrow.toISOString(),
    today.toISOString(),
    tomorrow.toISOString(),
    today.toISOString(),
    tomorrow.toISOString(),
    today.toISOString(),
    tomorrow.toISOString()
  );

  const inventoryCost = stockRows.reduce(
    (sum, row) => sum + row.stock * row.purchase_price,
    0
  );
  const potentialRevenue = stockRows.reduce(
    (sum, row) => sum + row.stock * row.selling_price,
    0
  );
  const todaySalesRevenue = todaySummary?.salesRevenue ?? 0;
  const todayCostOfSales = todaySummary?.costOfSales ?? 0;

  return {
    products: productRow?.count ?? 0,
    totalUnits: stockRows.reduce((sum, row) => sum + row.stock, 0),
    lowStock: stockRows.filter(
      row => row.stock <= row.minimum_stock
    ).length,
    movementsToday: todaySummary?.movements ?? 0,
    inventoryCost,
    potentialRevenue,
    todaySalesRevenue,
    todayCostOfSales,
    todayGrossProfit: todaySalesRevenue - todayCostOfSales,
    todayUnpricedSales: todaySummary?.unpricedSales ?? 0,
    recent: await listMovements(db, 5),
  };
}

export async function deleteSale(
  db: SQLiteDatabase,
  saleId: string
): Promise<void> {
  await db.withTransactionAsync(async () => {
    const sale = await db.getFirstAsync<{
      id: string;
      invoice_number: string;
    }>(
      "SELECT id, invoice_number FROM sales WHERE id = ?",
      saleId
    );

    if (!sale) {
      throw new Error("الفاتورة غير موجودة أو تم حذفها بالفعل.");
    }

    const items = await db.getAllAsync<{
      product_id: string;
      quantity: number;
      purchase_price: number;
      unit_price: number;
    }>(
      `SELECT product_id, quantity, purchase_price, unit_price
       FROM sale_items
       WHERE sale_id = ?`,
      saleId
    );

    const movements = await db.getAllAsync<{
      id: string;
      product_id: string;
      type: string;
      quantity: number;
      note: string | null;
      purchase_price: number | null;
      selling_price: number | null;
      created_at: string;
    }>(
      `SELECT id, product_id, type, quantity, note,
              purchase_price, selling_price, created_at
       FROM stock_movements
       WHERE sale_id = ?`,
      saleId
    );

    const timestamp = now();

    // Keep the original OUT movements as an audit trail, but detach them
    // from the invoice before deleting the invoice row.
    for (const movement of movements) {
      const updatedMovement = {
        ...movement,
        sale_id: null,
        note: `إلغاء فاتورة ${sale.invoice_number} - حركة البيع الأصلية`,
      };

      await db.runAsync(
        "UPDATE stock_movements SET sale_id = NULL, note = ? WHERE id = ?",
        updatedMovement.note,
        movement.id
      );

      await db.runAsync(
        "DELETE FROM sync_queue WHERE entity_type = 'movement' AND entity_id = ?",
        movement.id
      );

      await enqueue(db, "movement", movement.id, "update", updatedMovement);
    }

    // Stock is calculated from movements, so restore it with compensating IN entries.
    for (const item of items) {
      const movementId = uid();
      const payload = {
        id: movementId,
        product_id: item.product_id,
        type: "IN" as const,
        quantity: item.quantity,
        note: `استرجاع مخزون بسبب حذف فاتورة ${sale.invoice_number}`,
        purchase_price: item.purchase_price,
        selling_price: item.unit_price,
        sale_id: null,
        created_at: timestamp,
      };

      await db.runAsync(
        `INSERT INTO stock_movements (
          id, product_id, type, quantity, note,
          purchase_price, selling_price, sale_id, created_at
        ) VALUES (?, ?, 'IN', ?, ?, ?, ?, NULL, ?)`,
        movementId,
        item.product_id,
        item.quantity,
        payload.note,
        item.purchase_price,
        item.unit_price,
        timestamp
      );

      await enqueue(db, "movement", movementId, "create", payload);
    }

    await db.runAsync("DELETE FROM sale_items WHERE sale_id = ?", saleId);
    await db.runAsync("DELETE FROM sales WHERE id = ?", saleId);

    await enqueue(db, "sale", saleId, "delete", {
      id: saleId,
      invoice_number: sale.invoice_number,
    });
  });
}

export async function setSalePdfDriveId(
  db: SQLiteDatabase,
  saleId: string,
  fileId: string
): Promise<void> {
  await db.withTransactionAsync(async () => {
    const sale = await db.getFirstAsync<{
      id: string;
      invoice_number: string;
      customer_name: string;
      customer_address: string;
      customer_phone: string;
      subtotal: number;
      discount: number;
      total: number;
      note: string | null;
      created_at: string;
    }>(
      `SELECT id, invoice_number, customer_name,
              COALESCE(customer_address, '') AS customer_address,
              COALESCE(customer_phone, '') AS customer_phone,
              subtotal, discount,
              total, note, created_at, stock_reconciliation_status
       FROM sales WHERE id = ?`,
      saleId
    );

    if (!sale) return;

    await db.runAsync(
      "UPDATE sales SET pdf_drive_id = ? WHERE id = ?",
      fileId,
      saleId
    );

    await enqueue(db, "sale", saleId, "update", {
      ...sale,
      pdf_drive_id: fileId,
    });
  });
}

export type SaleSummary = {
  id: string;
  invoice_number: string;
  customer_name: string;
  customer_address: string;
  customer_phone: string;
  subtotal: number;
  discount: number;
  total: number;
  note: string | null;
  created_at: string;
  item_count: number;
  total_quantity: number;
  stock_reconciliation_status: "pending" | "synced" | "conflict";
};

export type SaleInvoiceRecord = {
  id: string;
  invoice_number: string;
  customer_name: string;
  customer_address: string;
  customer_phone: string;
  created_at: string;
  note: string;
  subtotal: number;
  discount: number;
  total: number;
  stock_reconciliation_status: "pending" | "synced" | "conflict";
  items: {
    product_id: string;
    product_name: string;
    sku: string | null;
    barcode: string | null;
    quantity: number;
    unit_price: number;
    purchase_price: number;
    line_total: number;
    stock_after: number;
  }[];
};

export async function listSales(
  db: SQLiteDatabase,
  query = "",
  limit = 100
): Promise<SaleSummary[]> {
  const q = `%${query.trim()}%`;

  return db.getAllAsync<SaleSummary>(
    `SELECT
       s.*,
       COUNT(si.id) AS item_count,
       COALESCE(SUM(si.quantity), 0) AS total_quantity
     FROM sales s
     LEFT JOIN sale_items si ON si.sale_id = s.id
     WHERE (
       ? = '%%'
       OR s.invoice_number LIKE ?
       OR s.customer_name LIKE ?
       OR s.customer_phone LIKE ?
       OR EXISTS (
         SELECT 1 FROM sale_items si_search
         WHERE si_search.sale_id = s.id
           AND (si_search.barcode LIKE ? OR si_search.product_name LIKE ?)
       )
     )
     GROUP BY s.id
     ORDER BY s.created_at DESC
     LIMIT ?`,
    q, q, q, q, q, q, limit
  );
}

export async function getSale(
  db: SQLiteDatabase,
  saleId: string
): Promise<SaleInvoiceRecord | null> {
  const sale = await db.getFirstAsync<Omit<SaleInvoiceRecord, "items">>(
    `SELECT
       id, invoice_number, customer_name,
       COALESCE(customer_address, '') AS customer_address,
       COALESCE(customer_phone, '') AS customer_phone,
       created_at,
       COALESCE(note, '') AS note,
       subtotal, discount, total, stock_reconciliation_status
     FROM sales
     WHERE id = ?`,
    saleId
  );

  if (!sale) return null;

  const items = await db.getAllAsync<SaleInvoiceRecord["items"][number]>(
    `SELECT
       product_id, product_name, sku, barcode,
       quantity, unit_price, purchase_price,
       line_total, stock_after
     FROM sale_items
     WHERE sale_id = ?
     ORDER BY rowid`,
    saleId
  );

  return { ...sale, items };
}

export async function findSaleByInvoiceIdentifier(
  db: SQLiteDatabase,
  identifier: string
): Promise<{ id: string; invoice_number: string } | null> {
  return db.getFirstAsync<{ id: string; invoice_number: string }>(
    "SELECT id, invoice_number FROM sales WHERE id = ? OR invoice_number = ? LIMIT 1",
    identifier,
    identifier
  );
}
