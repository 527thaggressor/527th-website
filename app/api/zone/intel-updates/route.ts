import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";

export const dynamic = "force-dynamic";

// «Aggiornamenti Intel» of a campaign (Tommy 21/12/2026): for each Day flown, what came out of it, found by comparing
// its Intel map (the situation before the mission) with the next Day's map, or with today's state of the reports.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const name = (req.nextUrl.searchParams.get("campaign") ?? "").slice(0, 200);
  const [{ listEvents, getEvent }, { isOver }, { visibleIntel, mapAs }, { dayUpdates }] = await Promise.all([import("@/lib/db/events"), import("@/lib/ops"), import("@/lib/intel-view"), import("@/lib/intel-sync")]);
  const days = (await listEvents()).filter((e) => e.published && e.event.op?.campaign?.name === name).sort((a, b) => a.event.op!.campaign!.day - b.event.op!.campaign!.day);
  if (!days.length) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const { intel } = await visibleIntel(days, s);
  const maps = new Map<string, import("@/lib/intel-map").MEl[] | null>();
  const elsOf = async (id: string) => {
    if (!maps.has(id)) { const e = await getEvent(id, { maps: "op" }); maps.set(id, e ? (await mapAs(e, s))?.els ?? null : null); }
    return maps.get(id)!;
  };
  const out = [];
  for (const d of days) {
    if (!isOver(d.event.date, d.event.op!.hours)) continue;
    const n = d.event.op!.campaign!.day;
    const next = days.find((x) => x.event.op!.campaign!.day === n + 1);
    const u = dayUpdates(n, d.event.op!.map?.on ? await elsOf(d.id) : null, next?.event.op?.map?.on ? await elsOf(next.id) : null, intel);
    out.push({ day: n, date: d.event.date, ...u });
  }
  return NextResponse.json({ days: out.reverse() }, { headers: { "Cache-Control": "private, no-store" } });
}
