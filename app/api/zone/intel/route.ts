import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";

export const dynamic = "force-dynamic";

// Intel of a campaign, day by day (from the debriefs and the editors). PvP: each coalition's
// Intel is classified for the other one until the whole campaign is over (Tommy 6/12).
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const name = (req.nextUrl.searchParams.get("campaign") ?? "").slice(0, 200);
  const [{ listEvents }, { isOver }, { visibleIntel }] = await Promise.all([import("@/lib/db/events"), import("@/lib/ops"), import("@/lib/intel-view")]);
  const days = (await listEvents()).filter((e) => e.published && e.event.op?.campaign?.name === name).sort((a, b) => a.event.op!.campaign!.day - b.event.op!.campaign!.day);
  if (!days.length) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const staff = ["officer", "warrant"].includes(s.level);
  const { pvp, ended, intel, hidden } = await visibleIntel(days, s);
  return NextResponse.json({
    name, theatre: days[0].event.theatre, pvp, ended, hidden, staff,
    // map: the Day has its Intel map; ev: what the map of the campaign page needs of the event (21/12).
    days: days.map((d) => ({ id: d.id, day: d.event.op!.campaign!.day, date: d.event.date, title: d.event.title, over: isOver(d.event.date, d.event.op!.hours), map: !!d.event.op!.map?.on,
      ev: { id: d.id, title: d.event.title, date: d.event.date, theatre: d.event.theatre, op: { campaign: d.event.op!.campaign, coals: d.event.op!.coals, fixed: d.event.op!.fixed.map((f) => ({ id: f.id, name: f.name, number: f.number })) } } })),
    intel,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
