import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const NO_STORE = { "Cache-Control": "private, no-store" };

// Pagina evento of an "Evento da DKS" (Tommy 8/12), for the editor, collaborators, officers and warrants:
// { event, act: "sync" }   "Riallinea da DKS": read the op now instead of waiting for the sync;
// { event, act: "unlink" } "Scollega da DKS": a normal event with the last data read.
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { event?: unknown; act?: unknown };
  const { getEvent } = await import("@/lib/db/events");
  const e = typeof b.event === "string" ? await getEvent(b.event) : null;
  if (!e?.event.op?.dks) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const { mayEdit } = await import("@/lib/ops");
  if (!mayEdit(e.event.op, s)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const pe = await import("@/lib/planner-events");
  try {
    if (b.act === "sync") await pe.syncPlannerEvents(e.id);
    else if (b.act === "unlink") await pe.unlinkPlanner(e.id);
    else return NextResponse.json({ error: "bad" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: "planner", message: (err as Error).message }, { status: 502, headers: NO_STORE });
  }
  revalidatePath("/", "layout");
  if (b.act === "unlink" && e.event.op.editor !== s.id) await (await import("@/lib/audit")).audit(s, { section: "eventi", action: "event-dks-unlink", target: e.event.title, targetId: e.id });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
