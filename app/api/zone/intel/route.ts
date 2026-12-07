import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import type { Intel } from "@/lib/debrief";

export const dynamic = "force-dynamic";

// Intel of a campaign, day by day (from the debriefs and the editors). PvP: each coalition's
// Intel is classified for the other one until the whole campaign is over (Tommy 6/12).
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const name = (req.nextUrl.searchParams.get("campaign") ?? "").slice(0, 200);
  const [{ listEvents }, { isOver }, it, { readSignups }] = await Promise.all([import("@/lib/db/events"), import("@/lib/ops"), import("@/lib/db/items"), import("@/lib/db/signups")]);
  const days = (await listEvents()).filter((e) => e.published && e.event.op?.campaign?.name === name).sort((a, b) => a.event.op!.campaign!.day - b.event.op!.campaign!.day);
  if (!days.length) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const pvp = days.some((d) => d.event.op!.coals.length > 1);
  const ended = days.every((d) => isOver(d.event.date, d.event.op!.hours));
  const staff = ["officer", "warrant"].includes(s.level);
  // PvP: officers and warrants are like everyone else; both sides only for an editor of the campaign
  // or who is on a day's "Vede tutto" list (Tommy 7/12).
  const { viewer } = await import("@/lib/see-all");
  const seeAll = pvp && !ended ? (await Promise.all(days.map((d) => viewer(d.event.op!, s)))).some((v) => v.all) : true;
  let mine: string | null = null;
  if (pvp && !ended && !seeAll) for (const d of days) { const r = (await readSignups(d.id)).rows.find((x) => x.id === s.id && x.coal); if (r) { mine = r.coal!; break; } }
  const all = (await it.itemsOf<Intel>(days.map((d) => d.id), ["intel"])).map((i) => ({ id: i.id, at: i.at, ...i.data }));
  const intel = all.filter((x) => !pvp || ended || seeAll || x.coal === mine);
  return NextResponse.json({
    name, theatre: days[0].event.theatre, pvp, ended, hidden: all.length - intel.length, staff,
    days: days.map((d) => ({ id: d.id, day: d.event.op!.campaign!.day, date: d.event.date, title: d.event.title, over: isOver(d.event.date, d.event.op!.hours) })),
    intel,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
