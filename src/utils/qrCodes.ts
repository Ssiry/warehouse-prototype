const INVOICE_QR_PREFIX = "warehouse://invoice/";

export function invoiceQrValue(invoiceId: string): string {
  if (!invoiceId.trim()) throw new Error("Invoice ID is required for its QR code.");
  return `${INVOICE_QR_PREFIX}${invoiceId.trim()}`;
}

export function invoiceIdFromQr(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed.startsWith(INVOICE_QR_PREFIX)) return null;
  const invoiceId = trimmed.slice(INVOICE_QR_PREFIX.length).trim();
  return invoiceId || null;
}
