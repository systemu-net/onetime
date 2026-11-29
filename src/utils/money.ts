// Formatting helpers shared by every campaign surface, so a figure reads the
// same in the wizard, the command centre and the landing page.

const SYMBOLS: Record<string, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  CAD: "CA$",
  AUD: "A$",
};

export function currencySymbol(currency = "USD"): string {
  return SYMBOLS[currency] ?? `${currency} `;
}

/** 18000 → "$180"; 8450 → "$84.50"; null → "—". */
export function money(cents: number | null | undefined, currency = "USD"): string {
  if (cents === null || cents === undefined || Number.isNaN(cents)) return "—";
  const symbol = SYMBOLS[currency] ?? `${currency} `;
  const whole = cents % 100 === 0;
  const amount = (cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  });
  return `${symbol}${amount}`;
}

/** A recurring price: 500, "month" → "$5/month". */
export function moneyPer(cents: number, currency: string, interval: "month" | "year"): string {
  return `${money(cents, currency)}/${interval === "year" ? "year" : "month"}`;
}

/** A low–high pair as one compact range: "$0.40–$1.90". */
export function moneyRange(
  low: number | null | undefined,
  high: number | null | undefined,
  currency = "USD",
): string {
  if (low == null || high == null) return "—";
  return `${money(low, currency)}–${money(high, currency)}`;
}

export function count(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return value.toLocaleString("en-US");
}

export function countRange(low?: number | null, high?: number | null): string {
  if (low == null || high == null) return "—";
  return `${count(low)}–${count(high)}`;
}

/** 0.356 → "36%". */
export function percent(fraction: number | null | undefined, digits = 0): string {
  if (fraction === null || fraction === undefined || Number.isNaN(fraction)) return "—";
  return `${(fraction * 100).toFixed(digits)}%`;
}

/** "2026-11-29" → "Nov 29" (no timezone drift: the date is parsed as local). */
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** "500", "$1,250.50" → cents. Anything unreadable → 0. */
export function parseMoney(input: string): number {
  const cleaned = input.replace(/[^\d.]/g, "");
  const value = Number.parseFloat(cleaned);
  return Number.isFinite(value) ? Math.round(value * 100) : 0;
}

export function plural(n: number, noun: string): string {
  return `${count(n)} ${n === 1 ? noun : `${noun}s`}`;
}
