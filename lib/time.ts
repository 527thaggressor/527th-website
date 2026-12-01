// Event times: shown in the reader's time zone (browser, or the one chosen in
// the profile) with its UTC offset, and always in Zulu as well.
export const TZ_KEY = "527th-tz";
// One entry per offset, so the same zone never shows twice. Rome first (most
// of us), then the world from west to east; offsets follow daylight saving.
const WORLD: [tz: string, it: string, en: string][] = [
  ["Pacific/Honolulu", "Honolulu", "Honolulu"],
  ["America/Anchorage", "Anchorage", "Anchorage"],
  ["America/Los_Angeles", "Los Angeles", "Los Angeles"],
  ["America/Denver", "Denver", "Denver"],
  ["America/Chicago", "Chicago", "Chicago"],
  ["America/New_York", "New York", "New York"],
  ["America/Halifax", "Halifax", "Halifax"],
  ["America/Sao_Paulo", "San Paolo, Buenos Aires", "São Paulo, Buenos Aires"],
  ["Atlantic/Azores", "Azzorre", "Azores"],
  ["Europe/London", "Londra, Lisbona", "London, Lisbon"],
  ["Europe/Rome", "Roma, Madrid, Berlino", "Rome, Madrid, Berlin"],
  ["Europe/Bucharest", "Bucarest, Atene, Helsinki", "Bucharest, Athens, Helsinki"],
  ["Europe/Moscow", "Mosca, Istanbul", "Moscow, Istanbul"],
  ["Asia/Dubai", "Dubai, Abu Dhabi", "Dubai, Abu Dhabi"],
  ["Asia/Karachi", "Karachi", "Karachi"],
  ["Asia/Kolkata", "Nuova Delhi", "New Delhi"],
  ["Asia/Bangkok", "Bangkok", "Bangkok"],
  ["Asia/Singapore", "Singapore, Hong Kong", "Singapore, Hong Kong"],
  ["Asia/Tokyo", "Tokyo, Seul", "Tokyo, Seoul"],
  ["Australia/Sydney", "Sydney", "Sydney"],
  ["Pacific/Auckland", "Auckland", "Auckland"],
];
/** Rome first, then every other zone by its current UTC offset. */
export const ZONES: [tz: string, it: string, en: string][] = [
  WORLD.find((z) => z[0] === "Europe/Rome")!,
  ...WORLD.filter((z) => z[0] !== "Europe/Rome").map((z) => [z, tzOffsetMin(new Date(), z[0])] as const).sort((a, b) => a[1] - b[1]).map(([z]) => z),
];
const loc = (lang: string) => (lang === "en" ? "en-GB" : "it-IT");

/** "UTC+1", "UTC-5", "UTC+5:30"; "UTC" at zero. */
export function offsetLabel(iso: string | Date, tz: string) {
  try {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" }).formatToParts(new Date(iso));
    return (p.find((x) => x.type === "timeZoneName")?.value ?? "GMT").replace(/^GMT([+-]0(:00)?)?$/, "GMT").replace("GMT", "UTC");
  } catch { return "UTC"; }
}
/** Local time with the offset in brackets. At UTC+0 only the date: the Zulu time next to it says the rest. */
export function localTime(iso: string, lang: string, tz: string, withDay = true) {
  const off = offsetLabel(iso, tz);
  const d = new Date(iso);
  const date = withDay ? d.toLocaleDateString(loc(lang), { weekday: "short", day: "numeric", month: "short", timeZone: tz }) : "";
  if (off === "UTC") return date;
  const time = d.toLocaleTimeString(loc(lang), { hour: "2-digit", minute: "2-digit", timeZone: tz });
  return `${date ? `${date}, ` : ""}${time} (${off})`;
}
/** "2000Z", the way it is written in briefings. */
export const zulu = (iso: string) => new Date(iso).toISOString().slice(11, 16).replace(":", "") + "Z";
/** Minutes the zone is ahead of UTC at that instant. */
export function tzOffsetMin(d: Date, tz: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(d).map((x) => [x.type, +x.value]));
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(d.getTime() / 6e4) * 6e4) / 6e4);
}
/** Date "2026-12-02" and time "21:00" read in a zone, as an ISO instant. */
export function zonedIso(date: string, time: string, tz: string) {
  const [y, m, d] = date.split("-").map(Number), [h, mi] = time.split(":").map(Number);
  const utc = Date.UTC(y, m - 1, d, h, mi);
  const off = tzOffsetMin(new Date(utc - tzOffsetMin(new Date(utc), tz) * 6e4), tz);
  return new Date(utc - off * 6e4).toISOString();
}
