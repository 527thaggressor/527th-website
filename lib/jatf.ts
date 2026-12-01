// JATF mission schedule, read from the same live source as
// https://dcsjatf.github.io/JATF-calendar/ (their Apps Script web app).
// When it can't be reached, the copy in jatf-snapshot.json is used.
import type { ExternalEvent } from "./ics.ts";
import { JATF_SNAPSHOT as snapshot } from "./jatf-snapshot.ts";

export const JATF_API = "https://script.google.com/macros/s/AKfycbzTI3mC7yHBmLbHRVCEqlwhKm7PWls_rTqBuWteNSK3JM5VnN9ram8RHmo-WEFlkkXo6g/exec";
export const JATF_CAL = "https://dcsjatf.github.io/JATF-calendar/";

type Booking = { title?: string; type?: string; era?: string; map?: string; time?: string; status?: string; ato?: string };

/** Bookings keyed by "YYYY-MM-DD" (time in UTC) -> confirmed missions. */
export function jatfEvents(bookings: Record<string, Booking>): ExternalEvent[] {
  return Object.entries(bookings)
    .filter(([k, b]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && b.status === "confirmed")
    .map(([k, b]) => {
      const time = /^\d{1,2}:\d{2}$/.test(b.time ?? "") ? b.time!.padStart(5, "0") : "20:00";
      const kind = [b.type, b.era].filter(Boolean).join(" · ");
      return {
        id: `jatf-${k}`,
        title: b.title?.trim() || `JATF ${b.type ?? ""} mission`.replace(/\s+/g, " "),
        org: "JATF",
        date: `${k}T${time}Z`,
        url: b.ato || JATF_CAL,
        location: [b.map, kind].filter(Boolean).join(" · ") || undefined,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Upcoming JATF missions (from today), live when possible. */
export async function upcomingJatf(now = new Date()): Promise<ExternalEvent[]> {
  let bookings: Record<string, Booking> = snapshot ;
  try {
    const r = await fetch(JATF_API, { next: { revalidate: 600 }, signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    if (j?.ok && j.bookings) bookings = j.bookings;
    else throw new Error("invalid");
  } catch {
    // JATF down: the last copy the sync saved in the database, else the one in the code.
    if (process.env.DATABASE_URL) {
      try {
        const s = await (await import("./db/snapshots.ts")).readSnapshot("jatf.bookings");
        if (s) bookings = JSON.parse(s.data) as Record<string, Booking>;
      } catch { /* keep the built-in copy */ }
    }
  }
  const today = now.toISOString().slice(0, 10);
  return jatfEvents(bookings).filter((e) => e.date.slice(0, 10) >= today);
}
