import { invoiceIdFromQr, invoiceQrValue } from "./qrCodes";

describe("invoice QR values", () => {
  it("encodes and recognizes an invoice ID", () => {
    const value = invoiceQrValue("invoice-123");
    expect(value).toBe("warehouse://invoice/invoice-123");
    expect(invoiceIdFromQr(value)).toBe("invoice-123");
  });

  it("rejects unrelated and empty QR values", () => {
    expect(invoiceIdFromQr("warehouse://product/product-1")).toBeNull();
    expect(invoiceIdFromQr("warehouse://invoice/")).toBeNull();
  });
});
