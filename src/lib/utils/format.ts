const dateFormatter = new Intl.DateTimeFormat("en", {
  year: "numeric",
  month: "short",
  day: "numeric",
});
const shortDateFormatter = new Intl.DateTimeFormat("en", { year: "2-digit", month: "short" });

function parseIsoDate(iso: string): Date {
  const [y = 1970, m = 1, d = 1] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** "2026-10-14" -> "Oct 14, 2026" (local time, no timezone shift). */
export function formatDate(iso: string): string {
  return dateFormatter.format(parseIsoDate(iso));
}

/** "2026-10-14" -> "Oct 26" */
export function formatShortDate(iso: string): string {
  return shortDateFormatter.format(parseIsoDate(iso));
}

export function formatNumber(value: number, maxFractionDigits = 2): string {
  return new Intl.NumberFormat("en", { maximumFractionDigits: maxFractionDigits }).format(value);
}

export function formatPercent(value: number): string {
  return `${value > 0 ? "+" : ""}${formatNumber(value, 1)}%`;
}

/** Triggers a browser download of text content. */
export function downloadText(filename: string, content: string, mime = "text/markdown"): void {
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
