export function buildInvoiceNumber(date: Date, randomValue: string): string {
  const datePart = date.toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = randomValue.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase();

  if (!suffix) {
    throw new Error("Invoice suffix could not be generated.");
  }

  return `INV-${datePart}-${suffix.padEnd(6, "0")}`;
}
