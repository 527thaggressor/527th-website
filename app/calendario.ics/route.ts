import { events } from "@/lib/data";
import { upcomingJatf } from "@/lib/jatf";
import { toIcs, fromSquadEvent, fromExternal } from "@/lib/ical";
import { slugOf } from "@/lib/allies";

// The squadron calendar as an iCal feed: subscribe once from Google Calendar,
// Apple Calendar or Outlook (webcal://527th.it/calendario.ics) and new events,
// changes and cancellations arrive on their own. ?jatf=1 adds the JATF missions,
// ?lang=en writes the descriptions in English. ?gruppo=<slug> (link in "Il mio gruppo"):
// only the events opened to that allied group, for their own calendar.
export const revalidate = 600;
const SITE = process.env.SITE_URL ?? "https://527th.it";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const lang = q.get("lang") === "en" ? "en" : "it";
  const withJatf = q.get("jatf") === "1";
  const since = Date.now() - 60 * 864e5;   // the last two months stay, so past nights don't vanish from calendars
  const [ours, jatf] = await Promise.all([events(), withJatf ? upcomingJatf() : Promise.resolve([])]);
  const slug = q.get("gruppo");
  const group = slug ? await import("@/lib/allies-store").then(async (m) => (await m.allies()).find((a) => slugOf(a) === slug || a.role === slug)).catch(() => undefined) : undefined;
  if (slug && !group) return new Response("Gruppo sconosciuto", { status: 404 });
  const mine = group ? ours.filter((e) => e.access?.includes(group.role)) : ours;
  const items = [
    ...mine.filter((e) => Date.parse(e.date) > since).map((e) => fromSquadEvent(e, SITE, lang)),
    ...jatf.map(fromExternal),
  ];
  const body = toIcs(items, { name: group ? `527th Aggressor Squadron · ${group.name}` : withJatf ? "527th Aggressor Squadron + JATF" : "527th Aggressor Squadron" });
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="527th.ics"',
      "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=3600",
    },
  });
}
