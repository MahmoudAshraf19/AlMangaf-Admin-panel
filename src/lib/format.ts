import type { Timestamp } from "firebase/firestore";

const RIYAL_SYMBOL_AR = "⃁"; // New symbol for Saudi Riyal

export function formatCurrency(amount: number, currency = "SAR", lang = "en") {
  const value = Number.isFinite(amount) ? amount : 0;
  const locale = lang === "ar" ? "ar-SA" : "en-US";
  const number = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

  // Always force SAR formatting regardless of what's in the database
  return lang === "ar" ? `${number} ⃁` : `${number} SAR`;
}

export function formatDateTime(value: Date | Timestamp | null | undefined, lang = "en") {
  if (!value) return "—";
  const date = value instanceof Date ? value : (value as Timestamp).toDate?.() ?? new Date();
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatTime(value: Date | Timestamp | null | undefined, lang = "en") {
  if (!value) return "—";
  const date = value instanceof Date ? value : (value as Timestamp).toDate?.() ?? new Date();
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function asDate(value: Date | Timestamp | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  const fn = (value as Timestamp).toDate;
  return typeof fn === "function" ? fn.call(value) : null;
}
