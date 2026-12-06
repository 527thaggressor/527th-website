import { events } from "@/lib/data";
import { upcomingJatf } from "@/lib/jatf";
import { toIcs, fromSquadEvent, fromExternal, REMINDER_MIN } from "@/lib/ical";
import { readPersonalToken } from "@/lib/ical-token";

// Personal feed (link in "Il mio profilo"): the whole 527th calendar, with a
// reminder 15 minutes before the events this member signed up for. The file
// name carries a signature, so nobody can open someone else's.
// /calendario/<id>-<sig>.ics, options ?jatf=1 and ?lang=en like the public feed.
export const dynamic = "force-dynamic";
const SITE = process.env.SITE_URL ?? "https://527th.it";

export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const file = (await params).file;
  const id = file.endsWith(".ics") ? readPersonalToken(file.slice(0, -4), process.env.AUTH_SECRET ?? "") : null;
  if (!id) return new Response("Not found", { status: 404 });
  const q = new URL(req.url).searchParams;
  const lang = q.get("lang") === "en" ? "en" : "it";
  const since = Date.now() - 60 * 864e5;
  const [ours, jatf, mine] = await Promise.all([
    events(), q.get("jatf") === "1" ? upcomingJatf() : Promise.resolve([]),
    process.env.DATABASE_URL ? import("@/lib/db/signups").then((m) => m.myYes(id)).catch(() => [] as string[]) : Promise.resolve([] as string[]),
  ]);
  const yes = new Set(mine);
  const items = [
    ...ours.filter((e) => Date.parse(e.date) > since).map((e) => ({ ...fromSquadEvent(e, SITE, lang), ...(yes.has(e.id) && !e.cancelled ? { alarm: REMINDER_MIN } : {}) })),
    ...jatf.map(fromExternal),
  ];
  return new Response(toIcs(items, { name: "527th Aggressor Squadron" }), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="527th.ics"', "Cache-Control": "private, max-age=300" },
  });
}
