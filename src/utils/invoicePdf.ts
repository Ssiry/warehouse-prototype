
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";
import * as bwipjs from "@bwip-js/react-native";
import type { SQLiteDatabase } from "expo-sqlite";
import { invoiceQrValue } from "./qrCodes";

export type InvoiceData = {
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

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, char => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[char];
  });

const money = (value: number) =>
  `${Number(value || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ج.م`;

export async function generateSaleInvoice(invoice: InvoiceData, db: SQLiteDatabase) {
  const invoiceQr = await bwipjs.toDataURL({
    bcid: "qrcode",
    text: invoiceQrValue(invoice.id),
    scale: 4,
    padding: 2,
    backgroundcolor: "FFFFFF",
    barcolor: "000000",
  });

  const items = await Promise.all(
    invoice.items.map(async item => {
      let barcodeImage = "";

      if (item.barcode?.trim()) {
        try {
          const result = await bwipjs.toDataURL({
            bcid: "code128",
            text: item.barcode.trim(),
            scale: 2,
            height: 9,
            includetext: false,
            backgroundcolor: "FFFFFF",
            barcolor: "000000",
            padding: 2,
          });

          barcodeImage = result.uri;
        } catch {
          barcodeImage = "";
        }
      }

      return { ...item, barcodeImage };
    })
  );

  const date = escapeHtml(
    new Date(invoice.created_at).toLocaleString("ar-EG")
  );

  const rows = (internal: boolean) =>
    items.map(item => `
      <tr>
        <td>
          <strong>${escapeHtml(item.product_name)}</strong>
          <div class="barcode">
            ${
              item.barcodeImage
                ? `<img src="${item.barcodeImage}" />`
                : ""
            }
            <small>${escapeHtml(item.barcode || "بدون باركود")}</small>
          </div>
          ${
            item.sku
              ? `<small>SKU: ${escapeHtml(item.sku)}</small>`
              : ""
          }
        </td>
        <td>${item.quantity}</td>
        <td>${money(item.unit_price)}</td>
        <td>${money(item.line_total)}</td>
        ${
          internal
            ? `<td>${item.stock_after}</td>`
            : ""
        }
      </tr>
    `).join("");

  const invoiceCopy = (internal: boolean) => `
    <section class="invoice">
      <header>
        <div>
          <h1>FLASH LIGHT</h1>
          <p>فاتورة بيع</p>
        </div>
        <strong class="copy">
          ${internal ? "نسخة المخزن" : "نسخة العميل"}
        </strong>
      </header>

      <div class="meta">
        <div>
          <span>رقم الفاتورة</span>
          <strong>${escapeHtml(invoice.invoice_number)}</strong>
        </div>
        <div>
          <span>التاريخ</span>
          <strong>${date}</strong>
        </div>
        <div>
          <span>اسم العميل</span>
          <strong>${escapeHtml(invoice.customer_name)}</strong>
        </div>
        ${
          invoice.customer_phone
            ? `<div><span>الهاتف</span><strong>${escapeHtml(invoice.customer_phone)}</strong></div>`
            : ""
        }
        ${
          invoice.customer_address
            ? `<div><span>العنوان</span><strong>${escapeHtml(invoice.customer_address)}</strong></div>`
            : ""
        }
      </div>

      <table>
        <thead>
          <tr>
            <th>المنتج والباركود</th>
            <th>الكمية</th>
            <th>سعر الوحدة</th>
            <th>الإجمالي</th>
            ${internal ? "<th>المتبقي</th>" : ""}
          </tr>
        </thead>
        <tbody>
          ${rows(internal)}
        </tbody>
      </table>

      <div class="summary">
        <div><span>الإجمالي قبل الخصم</span><strong>${money(invoice.subtotal)}</strong></div>
        <div><span>الخصم</span><strong>${money(invoice.discount)}</strong></div>
        <div class="grand-total"><span>الإجمالي النهائي</span><strong>${money(invoice.total)}</strong></div>
      </div>
      <div class="invoice-qr">
        <img src="${invoiceQr.uri}" />
        <small>امسح لعرض الفاتورة</small>
      </div>

      ${
        invoice.note
          ? `<p class="note">ملاحظات: ${escapeHtml(invoice.note)}</p>`
          : ""
      }

      <footer>شكراً لتعاملكم مع FLASH LIGHT</footer>
    </section>
  `;

  const html = `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
    <head>
      <meta charset="UTF-8" />
      <style>
        @page {
          size: A4 portrait;
          margin: 0;
        }

        * { box-sizing: border-box; }

        body {
          margin: 0;
          padding: 0;
          width: 210mm;
          font-family: Arial, sans-serif;
          color: #281610;
          direction: rtl;
        }

        .invoice {
          width: 210mm;
          height: 148.5mm;
          padding: 7mm 10mm;
          overflow: hidden;
          position: relative;
          page-break-inside: avoid;
        }

        .invoice:first-child {
          border-bottom: 1px dashed #999;
        }

        header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 2px solid #C56930;
          padding-bottom: 5px;
        }

        h1 {
          color: #C56930;
          font-size: 21px;
          margin: 0;
        }

        header p {
          margin: 2px 0;
          font-size: 11px;
        }

        .copy {
          color: #C56930;
          border: 1px solid #C56930;
          padding: 5px 10px;
          border-radius: 5px;
          font-size: 11px;
        }

        .meta {
          display: flex;
          justify-content: space-between;
          gap: 8px;
          background: #F8F9FA;
          padding: 7px;
          margin: 8px 0;
          border-radius: 5px;
        }

        .meta div {
          display: flex;
          flex-direction: column;
          gap: 3px;
          min-width: 0;
        }

        .meta span {
          color: #82766F;
          font-size: 9px;
        }

        .meta strong {
          font-size: 10px;
        }

        table {
          width: 100%;
          border-collapse: collapse;
          font-size: 9px;
        }

        th, td {
          border: 1px solid #E8E2DD;
          padding: 4px;
          text-align: center;
        }

        th {
          background: #F8EDE5;
        }

        td:first-child {
          text-align: right;
          width: 35%;
        }

        .barcode {
          display: flex;
          align-items: center;
          gap: 5px;
          margin-top: 2px;
        }

        .barcode img {
          width: 65px;
          height: 20px;
          object-fit: contain;
        }

        .barcode small, td small {
          font-size: 7px;
          color: #82766F;
        }

        .summary {
          margin-top: 7px;
          margin-right: auto;
          width: 48%;
          font-size: 9px;
        }

        .invoice-qr {
          position: absolute;
          right: 12mm;
          bottom: 9mm;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2px;
        }

        .invoice-qr img {
          width: 19mm;
          height: 19mm;
          object-fit: contain;
        }

        .invoice-qr small {
          font-size: 7px;
          color: #82766F;
        }

        .summary div {
          display: flex;
          justify-content: space-between;
          padding: 3px 5px;
        }

        .grand-total {
          background: #281610;
          color: white;
          border-radius: 4px;
          font-size: 11px;
          margin-top: 3px;
          padding: 5px !important;
        }

        .grand-total strong {
          color: #E9B162;
        }

        .note {
          font-size: 9px;
          margin-top: 5px;
        }

        footer {
          position: absolute;
          bottom: 5mm;
          left: 10mm;
          right: 10mm;
          text-align: center;
          color: #82766F;
          font-size: 8px;
        }
      </style>
    </head>
    <body>
      ${invoiceCopy(false)}
      ${invoiceCopy(true)}
    </body>
    </html>
  `;

  const result = await Print.printToFileAsync({ html, base64: true });

  if (!result.base64 || !FileSystem.documentDirectory) {
    throw new Error("PDF data or document directory is unavailable");
  }

  const invoiceDirectory = `${FileSystem.documentDirectory}flash-light-invoices/`;
  await FileSystem.makeDirectoryAsync(invoiceDirectory, { intermediates: true });
  const safeInvoiceName = invoice.invoice_number.replace(/[^a-zA-Z0-9_-]/g, "_");
  const archiveUri = `${invoiceDirectory}${safeInvoiceName}.pdf`;

  await FileSystem.writeAsStringAsync(archiveUri, result.base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  await db.runAsync(
    "INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    `invoice_pdf_pending_${invoice.id}`,
    JSON.stringify({
      saleId: invoice.id,
      invoiceNumber: invoice.invoice_number,
      uri: archiveUri,
    })
  );

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(archiveUri, {
      mimeType: "application/pdf",
      dialogTitle: "فاتورة FLASH LIGHT",
      UTI: "com.adobe.pdf",
    });
  } else {
    await Print.printAsync({ html });
  }
}

