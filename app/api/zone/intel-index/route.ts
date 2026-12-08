import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";

export const dynamic = "force-dynamic";

export type IntelSum = { active: number; unconfirmed: number; destroyed: number; hidden: number; last?: { what: string; day?: number; byName: string } };

// Flight Ops › Intel (Tommy 8/12): for each campaign, how many Intel by state and the latest one,
// counting only what this person may read (PvP: the other coalition's stays out, as in /api/zone/intel).
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const [{ listEvents }, { visibleIntel }] = await Promise.all([import("@/lib/db/events"), import("@/lib/intel-view")]);
  const by = new Map<string, Awaited<ReturnType<typeof listEvents>>>();
  for (const e of await listEvents()) {
    const c = e.event.op?.campaign?.name;
    if (!e.published || !c) continue;
    by.set(c, [...(by.get(c) ?? []), e]);
  }
  const out: Record<string, IntelSum> = {};
  for (const [name, days] of by) {
    const { intel, hidden } = await visibleIntel(days, s);
    const n = (st: string) => intel.filter((x) => x.state === st).length;
    const last = [...intel].sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
    out[name] = { active: n("active"), unconfirmed: n("unconfirmed"), destroyed: n("destroyed"), hidden, last: last ? { what: last.what, day: last.day, byName: last.byName } : undefined };
  }
  return NextResponse.json({ campaigns: out }, { headers: { "Cache-Control": "private, no-store" } });
}
