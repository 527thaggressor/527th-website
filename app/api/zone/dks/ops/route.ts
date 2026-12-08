import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import type { PlannerOp } from "@/lib/planners/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const NO_STORE = { "Cache-Control": "private, no-store" };

// Crea evento › Evento da DKS, step 1 (Tommy 8/12): the upcoming ops on the wing's ATO,
// each with the event it is already linked to (then it can't be picked again).
// Officers and warrants. Live from DKS; if DKS doesn't answer, the copy of the last sync.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !["officer", "warrant"].includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { dks } = await import("@/lib/planners/dks");
  const { dksSession } = await import("@/lib/dks-session");
  const session = await dksSession().catch(() => null);
  if (!(await dks.linked!())) return NextResponse.json({ linked: false, ops: [] }, { headers: NO_STORE });
  let ops: PlannerOp[] = [], stale: string | null = null, error: string | undefined;
  try { ops = await dks.upcoming!(); }
  catch (e) {
    error = (e as Error).message;
    if (dbReady()) {
      const snap = await (await import("@/lib/db/snapshots")).readSnapshot("planner-dks").catch(() => null);
      if (snap) { ops = (JSON.parse(snap.data) as PlannerOp[]).filter((o) => Date.parse(o.date) > Date.now() - 6 * 3600_000); stale = snap.fetched_at; }
    }
  }
  const used: Record<string, { id: string; title: string }> = {};
  if (dbReady()) {
    try { for (const e of await (await import("@/lib/db/events")).listEvents()) if (e.event.op?.dks) used[e.event.op.dks.id] = { id: e.id, title: e.event.title }; } catch { /* list without links */ }
  }
  return NextResponse.json({ linked: true, user: session?.user ?? null, stale, error, ops: ops.map((o) => ({ ...o, usedBy: used[o.id] ?? null })) }, { headers: NO_STORE });
}
