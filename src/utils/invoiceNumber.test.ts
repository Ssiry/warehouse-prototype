import { buildInvoiceNumber } from "./invoiceNumber";

describe("buildInvoiceNumber", () => {
  it("creates a date-based invoice number", () => {
    expect(
      buildInvoiceNumber(new Date("2026-12-27T12:00:00Z"), "ab12-cd")
    ).toBe("INV-20261227-AB12CD");
  });

  it("rejects an empty random suffix", () => {
    expect(() => buildInvoiceNumber(new Date("2026-12-27T12:00:00Z"), "---"))
      .toThrow("Invoice suffix could not be generated.");
  });
});
