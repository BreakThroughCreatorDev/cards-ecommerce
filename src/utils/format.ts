/** Currencies whose minor unit is 1/1000 (Omani rial: 1 OMR = 1000 baisa). */
export const THREE_DECIMAL_CURRENCIES = new Set(["OMR", "KWD", "BHD", "JOD", "TND"]);

export function formatPrice(amount: number, currency = "OMR") {
  const n = Number.isFinite(amount) ? amount : 0;
  const decimals = THREE_DECIMAL_CURRENCIES.has(currency.toUpperCase()) ? 3 : 2;
  // Tiny per-piece prices (e.g. OMR 0.0236 per card) get one more decimal to stay meaningful.
  const max = Math.abs(n) < 0.1 && n !== 0 ? decimals + 1 : Math.abs(n) < 1 && n !== 0 ? Math.max(decimals, 3) : decimals;
  return `${currency} ${n.toLocaleString("en-US", {
    minimumFractionDigits: n % 1 === 0 ? 0 : decimals,
    maximumFractionDigits: max,
  })}`;
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDate(d: string | Date) {
  return new Date(d).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(d: string | Date) {
  return new Date(d).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

export function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
