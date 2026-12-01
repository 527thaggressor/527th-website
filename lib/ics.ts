// Reads a public Google Calendar (iCal "secret/public address" .ics) so that
// events of JATF or friendly squadrons show up next to ours.

export type ExternalEvent = { id: string; title: string; org: string; date: string; url?: string; location?: string };

const unfold = (text: string) => text.replace(/\r?\n[ \t]/g, "");
const unescape = (s: string) => s.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();

/** "20261207T200000Z" or "20261207" -> ISO string (UTC when Z, else as written). */
function icsDate(v: string): string {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/.exec(v);
  if (!m) return "";
  const [, y, mo, d, h = "00", mi = "00", , z] = m;
  return `${y}-${mo}-${d}T${h}:${mi}${z ? "Z" : ""}`;
}

export function parseIcs(text: string, org: string): ExternalEvent[] {
  const out: ExternalEvent[] = [];
  for (const block of unfold(text).split("BEGIN:VEVENT").slice(1)) {
    const body = block.split("END:VEVENT")[0];
    const get = (k: string) => {
      const m = new RegExp(`^${k}(?:;[^:\\r\\n]*)?:(.*)$`, "m").exec(body);
      return m ? m[1].trim() : "";
    };
    const date = icsDate(get("DTSTART"));
    const title = unescape(get("SUMMARY"));
    if (!date || !title || /CANCELLED/i.test(get("STATUS"))) continue;
    out.push({ id: get("UID") || `${org}-${date}`, title, org, date, url: get("URL") || undefined, location: unescape(get("LOCATION")) || undefined });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
