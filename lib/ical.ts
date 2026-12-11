// Our events as iCalendar (RFC 5545), for Google Calendar, Apple Calendar and
// Outlook: the subscription feed /calendario.ics (webcal://) and the
// "Aggiungi al calendario" file of a single event. Times are in UTC, so every
// calendar shows them in its owner's time zone.
import type { SquadEvent } from "./data.ts";
import type { ExternalEvent } from "./ics.ts";
import { mapName } from "./dcs.ts";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Lines longer than 75 octets continue on the next line after a space (RFC 5545 §3.1). */
export function fold(line: string): string {
  const out: string[] = [];
  let cur = "", bytes = 0;
  for (const ch of line) {
    const b = Buffer.byteLength(ch);
    if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ""; bytes = 0; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export const REMINDER_MIN = 15;   // personal feed and "Aggiungi al calendario": reminder before the start

export type IcsItem = {
  uid: string; title: string; start: string; minutes: number; url?: string;
  location?: string; description?: string; cancelled?: boolean; updated?: string; category?: string;
  alarm?: number;   // minutes before the start for a reminder; none when absent
};

const TYPE: Record<string, [string, string]> = { training: ["Training", "Training"], operation: ["Operazione", "Operation"], campaign: ["Campagna", "Campaign"], meeting: ["Riunione", "Meeting"], impromptu: ["Volo improvvisato", "Impromptu flight"], free: ["Volo libero", "Free flight"] };

export function fromSquadEvent(e: SquadEvent, site: string, lang: "it" | "en" = "it"): IcsItem {
  const url = `${site}/${lang}/operazioni/${e.id}`;
  const seats = e.flights.reduce((n, f) => n + f.size, 0), taken = e.flights.reduce((n, f) => n + f.pilots.filter(Boolean).length, 0);
  const desc = [
    e.brief,
    seats ? (lang === "en" ? `Seats: ${taken}/${seats}` : `Posti: ${taken}/${seats}`) : "",
    e.srs ? `SRS: ${e.srs}` : "",
    e.muster ? (lang === "en" ? `Discord muster ${e.muster} min before` : `Ritrovo su Discord ${e.muster} min prima`) : "",
    e.dksOp ? (lang === "en" ? `Sign up on DKS: ${e.dksOp}` : `Iscrizioni su DKS: ${e.dksOp}`) : "",
    url,
  ].filter(Boolean).join("\n\n");
  return {
    uid: `${e.dksId ? `dks-${e.dksId}` : e.id}@527th.it`, title: `527th · ${e.title}`, start: e.date, minutes: e.minutes ?? 120, url,
    location: [mapName(e.theatre, lang), e.server].filter(Boolean).join(" · "), description: desc, category: TYPE[e.type]?.[lang === "en" ? 1 : 0],
  };
}

export const fromExternal = (e: ExternalEvent): IcsItem => ({
  uid: `${e.id}@527th.it`, title: `${e.org} · ${e.title}`, start: e.date, minutes: 150, url: e.url, location: e.location, category: e.org,
});

export function toIcs(items: IcsItem[], o: { name: string; now?: Date; method?: "PUBLISH" } ): string {
  const now = o.now ?? new Date();
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//527th Aggressor Squadron//527th.it//IT", "CALSCALE:GREGORIAN", `METHOD:${o.method ?? "PUBLISH"}`,
    `X-WR-CALNAME:${esc(o.name)}`, "X-WR-TIMEZONE:UTC", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
  ];
  for (const it of items) {
    const start = new Date(it.start);
    if (isNaN(+start)) continue;
    const end = new Date(+start + it.minutes * 60_000);
    lines.push(
      "BEGIN:VEVENT", `UID:${it.uid}`, `DTSTAMP:${stamp(it.updated ? new Date(it.updated) : now)}`,
      `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `SUMMARY:${esc(it.title)}`,
      ...(it.location ? [`LOCATION:${esc(it.location)}`] : []),
      ...(it.description ? [`DESCRIPTION:${esc(it.description)}`] : []),
      ...(it.url ? [`URL:${it.url}`] : []),
      ...(it.category ? [`CATEGORIES:${esc(it.category)}`] : []),
      `STATUS:${it.cancelled ? "CANCELLED" : "CONFIRMED"}`,
      // Reminder only where asked (personal feed: the events you signed up for).
      ...(it.alarm ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(it.title)}`, `TRIGGER:-PT${it.alarm}M`, "END:VALARM"] : []),
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** "Aggiungi a Google Calendar" link for one event (no account linking needed). */
export function googleAddLink(it: IcsItem): string {
  const start = new Date(it.start), end = new Date(+start + it.minutes * 60_000);
  const q = new URLSearchParams({ action: "TEMPLATE", text: it.title, dates: `${stamp(start)}/${stamp(end)}`, details: it.description ?? it.url ?? "", location: it.location ?? "" });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** Subscribe links for the whole feed. */
export function subscribeLinks(site: string, path = "/calendario.ics") {
  const https = `${site}${path}`, webcal = https.replace(/^https?:/, "webcal:");
  return { https, webcal, google: `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`, outlook: `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(https)}&name=527th` };
}

