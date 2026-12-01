/** Highest value tracked in the sheet; at or above it we show "50+". */
export const ATTENDANCE_CAP = 50;

export const capped = (n: number, cap = ATTENDANCE_CAP) => (n >= cap ? `${cap}+` : String(n));

export type Span = { years: number; months: number; weeks: number; days: number };

/** Time since the 1st of `ym` (YYYY-MM): calendar years and months, then weeks and days. */
export function serviceSpan(ym: string, now = new Date()): Span | null {
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return null;
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  let total = (now.getUTCFullYear() - y) * 12 + now.getUTCMonth() - (m - 1);
  if (total < 0) return { years: 0, months: 0, weeks: 0, days: 0 };
  const anchor = Date.UTC(y, m - 1 + total, 1);
  const rest = Math.round((today - anchor) / 86400000);
  return { years: Math.floor(total / 12), months: total % 12, weeks: Math.floor(rest / 7), days: rest % 7 };
}

const UNITS = {
  it: { years: ["anno", "anni"], months: ["mese", "mesi"] },
  en: { years: ["year", "years"], months: ["month", "months"] },
} as const;

/** "5 anni, 11 mesi": years and months only (Tommy, 30/11/2026). */
export function serviceTime(ym: string, lang: "it" | "en", now = new Date()): string {
  const s = serviceSpan(ym, now);
  if (!s) return "-";
  const parts = (["years", "months"] as const)
    .filter((k) => s[k] > 0)
    .map((k) => `${s[k]} ${UNITS[lang][k][s[k] === 1 ? 0 : 1]}`);
  return parts.length ? parts.join(", ") : lang === "it" ? "meno di un mese" : "less than a month";
}
