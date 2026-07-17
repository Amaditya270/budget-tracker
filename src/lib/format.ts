// Change these two lines to switch currency/locale for the whole app.
export const CURRENCY = "INR";
export const LOCALE = "en-IN";

const fmt = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: CURRENCY,
  maximumFractionDigits: 2,
});

const fmtCompact = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: CURRENCY,
  notation: "compact",
  maximumFractionDigits: 1,
});

export function money(n: number): string {
  return fmt.format(n || 0);
}

export function moneyCompact(n: number): string {
  return fmtCompact.format(n || 0);
}

export function formatDate(d: string | Date): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat(LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

// YYYY-MM-DD in local time, for <input type="date"> values.
export function toDateInput(d: string | Date): string {
  const date = typeof d === "string" ? new Date(d) : d;
  const off = date.getTimezoneOffset();
  return new Date(date.getTime() - off * 60000).toISOString().slice(0, 10);
}
