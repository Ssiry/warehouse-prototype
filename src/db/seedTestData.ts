import type { SQLiteDatabase } from "expo-sqlite";
import {
  createCategory,
  createSale,
  createSupplier,
  saveProduct,
} from "./repository";

const TEST_MARKER = "FLASH_LIGHT_TEST_DATA_V1";

const testProducts = [
  { name: "TEST - Conflict USB Cable", sku: "TEST-CONFLICT-001", category: "Test Accessories", supplier: "TEST - Demo Supplier A", purchase: 35, selling: 60, stock: 5, minimum: 2 },
  { name: "TEST - HDMI Cable 2m", sku: "TEST-HDMI-002", category: "Test Accessories", supplier: "TEST - Demo Supplier A", purchase: 45, selling: 80, stock: 20, minimum: 5 },
  { name: "TEST - USB-C Charger 25W", sku: "TEST-CHARGER-003", category: "Test Power", supplier: "TEST - Demo Supplier B", purchase: 180, selling: 260, stock: 15, minimum: 4 },
  { name: "TEST - Power Bank 10000mAh", sku: "TEST-POWER-004", category: "Test Power", supplier: "TEST - Demo Supplier B", purchase: 320, selling: 450, stock: 8, minimum: 3 },
  { name: "TEST - Wireless Mouse", sku: "TEST-MOUSE-005", category: "Test Peripherals", supplier: "TEST - Demo Supplier A", purchase: 120, selling: 190, stock: 12, minimum: 4 },
  { name: "TEST - Mechanical Keyboard", sku: "TEST-KEYBOARD-006", category: "Test Peripherals", supplier: "TEST - Demo Supplier A", purchase: 420, selling: 590, stock: 7, minimum: 2 },
  { name: "TEST - Bluetooth Headphones", sku: "TEST-AUDIO-007", category: "Test Audio", supplier: "TEST - Demo Supplier B", purchase: 260, selling: 390, stock: 3, minimum: 5 },
  { name: "TEST - Wi-Fi Router", sku: "TEST-ROUTER-008", category: "Test Networking", supplier: "TEST - Demo Supplier B", purchase: 550, selling: 750, stock: 4, minimum: 2 },
];

export async function seedWarehouseTestData(db: SQLiteDatabase) {
  const marker = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = ?",
    TEST_MARKER
  );
  if (marker?.value === "done") {
    throw new Error("Test data has already been added to this device.");
  }

  const counts = await Promise.all([
    db.getFirstAsync<{ count: number }>("SELECT COUNT(*) AS count FROM products"),
    db.getFirstAsync<{ count: number }>("SELECT COUNT(*) AS count FROM sales"),
    db.getFirstAsync<{ count: number }>("SELECT COUNT(*) AS count FROM stock_movements"),
  ]);
  if (counts.some((row) => (row?.count ?? 0) > 0)) {
    throw new Error("For safety, test data can only be added to an empty warehouse database.");
  }

  const categories = [
    "Test Accessories",
    "Test Power",
    "Test Peripherals",
    "Test Audio",
    "Test Networking",
  ];
  for (const category of categories) await createCategory(db, category);

  const suppliers = new Map<string, string>();
  const supplierA = await createSupplier(db, {
    name: "TEST - Demo Supplier A",
    address: "Test address - not a real supplier",
    phone: "0000000000",
  });
  const supplierB = await createSupplier(db, {
    name: "TEST - Demo Supplier B",
    address: "Test address - not a real supplier",
    phone: "0000000001",
  });
  suppliers.set(supplierA.name, supplierA.id);
  suppliers.set(supplierB.name, supplierB.id);

  const productIds = new Map<string, string>();
  for (const product of testProducts) {
    const id = await saveProduct(db, {
      name: product.name,
      sku: product.sku,
      barcode: "",
      category: product.category,
      supplier_id: suppliers.get(product.supplier)!,
      purchase_price: product.purchase,
      selling_price: product.selling,
      initial_quantity: product.stock,
      minimum_stock: product.minimum,
      unit: "pcs",
    });
    productIds.set(product.sku, id);
  }

  // A normal sample invoice verifies local sale, stock deduction and pending sync.
  await createSale(db, {
    customer_name: "TEST - Sample Customer",
    customer_address: "Test address",
    customer_phone: "0000000002",
    discount: 10,
    note: "TEST DATA - sample invoice",
    stock_reconciliation_status: "pending",
    items: [{
      product_id: productIds.get("TEST-MOUSE-005")!,
      quantity: 1,
      unit_price: 190,
    }],
  });

  await db.runAsync(
    "INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    TEST_MARKER,
    "done"
  );

  return {
    products: testProducts.length,
    categories: categories.length,
    suppliers: suppliers.size,
    conflictProductSku: "TEST-CONFLICT-001",
    conflictProductInitialStock: 5,
  };
}
