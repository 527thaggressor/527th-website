import { events } from "@/lib/data";
import { upcomingJatf } from "@/lib/jatf";
import { toIcs, fromSquadEvent, fromExternal } from "@/lib/ical";

// The squadron calendar as an iCal feed: subscribe once from Google Calendar,
// Apple Calendar or Outlook (webcal://527th.it/calendario.ics) and new events,
// changes and cancellations arrive on their own. ?jatf=1 adds the JATF missions,
// ?lang=en writes the descriptions in English.
export const revalidate = 600;
const SITE = process.env.SITE_URL ?? "https://527th.it";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const lang = q.get("lang") === "en" ? "en" : "it";
  const withJatf = q.get("jatf") === "1";
  const since = Date.now() - 60 * 864e5;   // the last two months stay, so past nights don't vanish from calendars
  const [ours, jatf] = await Promise.all([events(), withJatf ? upcomingJatf() : Promise.resolve([])]);
  const items = [
    ...ours.filter((e) => Date.parse(e.date) > since).map((e) => fromSquadEvent(e, SITE, lang)),
    ...jatf.map(fromExternal),
  ];
  const body = toIcs(items, { name: withJatf ? "527th Aggressor Squadron + JATF" : "527th Aggressor Squadron" });
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="527th.ics"',
      "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}
