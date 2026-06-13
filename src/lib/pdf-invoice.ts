import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

import type { AppConfig, OrderDoc } from "./types";

/** Render an A5 invoice PDF and return bytes. Uses Latin-only fonts; Arabic labels are skipped to avoid font shaping issues. */
export async function buildInvoicePdf(order: OrderDoc, cfg: AppConfig): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([420, 595]); // A5 portrait
  const { width, height } = page.getSize();
  const helv = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const primary = rgb(0.83, 0.64, 0.45); // #d4a373
  const text = rgb(0.2, 0.15, 0.12);
  const muted = rgb(0.45, 0.42, 0.38);

  let y = height - 36;

  page.drawRectangle({ x: 0, y: height - 60, width, height: 60, color: rgb(0.99, 0.96, 0.87) });
  page.drawText(cfg.branding.appName || "Al Munjaf", {
    x: 24,
    y: height - 36,
    size: 18,
    font: bold,
    color: text,
  });
  page.drawText("INVOICE", {
    x: width - 100,
    y: height - 36,
    size: 16,
    font: bold,
    color: primary,
  });
  y = height - 80;

  page.drawText(`Invoice: ${order.invoice?.invoiceNumber ?? ""}`, { x: 24, y, size: 10, font: helv, color: muted });
  page.drawText(`Order: ${order.orderId}`, { x: width - 160, y, size: 10, font: helv, color: muted });
  y -= 14;

  const dateStr = order.timing?.createdAt
    ? new Date((order.timing.createdAt as { toDate?: () => Date }).toDate?.() ?? Date.now()).toLocaleString()
    : "";
  page.drawText(`Date: ${dateStr}`, { x: 24, y, size: 10, font: helv, color: muted });
  y -= 20;

  page.drawText("Customer", { x: 24, y, size: 10, font: bold, color: text });
  y -= 14;
  page.drawText(order.customer?.name || "—", { x: 24, y, size: 11, font: helv, color: text });
  y -= 12;
  page.drawText(order.customer?.phone || "", { x: 24, y, size: 10, font: helv, color: muted });
  y -= 22;

  // Items header
  page.drawLine({ start: { x: 24, y }, end: { x: width - 24, y }, color: rgb(0.85, 0.8, 0.7), thickness: 0.5 });
  y -= 14;
  page.drawText("Item", { x: 24, y, size: 9, font: bold, color: muted });
  page.drawText("Qty", { x: width - 180, y, size: 9, font: bold, color: muted });
  page.drawText("Price", { x: width - 130, y, size: 9, font: bold, color: muted });
  page.drawText("Total", { x: width - 70, y, size: 9, font: bold, color: muted });
  y -= 8;
  page.drawLine({ start: { x: 24, y }, end: { x: width - 24, y }, color: rgb(0.85, 0.8, 0.7), thickness: 0.5 });
  y -= 14;

  for (const it of order.items ?? []) {
    if (y < 140) break;
    const name = it.productName.length > 32 ? it.productName.slice(0, 32) + "…" : it.productName;
    page.drawText(name, { x: 24, y, size: 10, font: helv, color: text });
    page.drawText(String(it.quantity ?? 1), { x: width - 178, y, size: 10, font: helv, color: text });
    page.drawText((it.unitPrice ?? 0).toFixed(2), { x: width - 130, y, size: 10, font: helv, color: text });
    page.drawText((it.totalPrice ?? 0).toFixed(2), { x: width - 70, y, size: 10, font: helv, color: text });
    y -= 14;
  }

  y -= 8;
  page.drawLine({ start: { x: 24, y }, end: { x: width - 24, y }, color: rgb(0.85, 0.8, 0.7), thickness: 0.5 });
  y -= 16;

  const curr = cfg.general.currency || "SAR";
  const p = order.payment ?? {};
  const rows: Array<[string, string, boolean?]> = [
    ["Subtotal", `${(p.subTotal ?? 0).toFixed(2)} ${curr}`],
    ["Discount", `${(p.discount ?? 0).toFixed(2)} ${curr}`],
    ["Tax", `${(p.tax ?? 0).toFixed(2)} ${curr}`],
    ["Total", `${(p.totalAmount ?? 0).toFixed(2)} ${curr}`, true],
    ["Paid", `${(p.paidAmount ?? 0).toFixed(2)} ${curr}`],
    ["Remaining", `${(p.remainingAmount ?? 0).toFixed(2)} ${curr}`],
  ];
  for (const [label, value, isBold] of rows) {
    page.drawText(label, { x: width - 200, y, size: 10, font: isBold ? bold : helv, color: isBold ? text : muted });
    page.drawText(value, { x: width - 90, y, size: 10, font: isBold ? bold : helv, color: text });
    y -= 14;
  }

  // Footer
  page.drawText("Thank you for your order!", {
    x: 24,
    y: 40,
    size: 10,
    font: helv,
    color: muted,
  });
  page.drawText(`Payment: ${order.payment.paymentStatus} (${order.payment.paymentMethod})`, {
    x: 24,
    y: 24,
    size: 9,
    font: helv,
    color: muted,
  });

  return pdf.save();
}

export function downloadPdf(bytes: Uint8Array, filename: string) {
  // Copy to a fresh ArrayBuffer to satisfy the strict BlobPart type.
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  const blob = new Blob([buf], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function openPdfInNewTab(bytes: Uint8Array) {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  const blob = new Blob([buf], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const w = window.open(url, "_blank");
  if (w) {
    // Trigger print once loaded
    w.addEventListener("load", () => {
      try {
        w.focus();
        w.print();
      } catch {
        /* ignore */
      }
    });
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
