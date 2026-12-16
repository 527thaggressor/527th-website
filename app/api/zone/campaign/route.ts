import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { STAFF } from "@/lib/hangar";

export const dynamic = "force-dynamic";

// "Chiudi la campagna" (Tommy 15/12): { event } closes the campaign of that event on every Day.
// The other coalition then opens where the Day says "A fine campagna". Officers, warrants and the editor.
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { event?: unknown };
  const m = await import("@/lib/db/events");
  const e = typeof b.event === "string" ? await m.getEvent(b.event) : null;
  const camp = e?.event.op?.campaign;
  if (!e || !camp) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const { mayEdit } = await import("@/lib/ops");
  if (!STAFF.includes(s.level) && !mayEdit(e.event.op!, s)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const at = new Date().toISOString();
  const days = (await m.listEvents()).filter((x) => x.event.op?.campaign?.name === camp.name && !x.event.op.campaignClosed);
  for (const x of days) await m.saveEvent({ id: x.id, published: x.published, draft: x.draft, event: { ...x.event, op: { ...x.event.op!, campaignClosed: at } } }, s.name);
  await (await import("@/lib/audit")).audit(s, { section: "eventi", action: "campaign-close", target: camp.name, targetId: e.id, before: "aperta", after: "chiusa" }).catch(() => {});
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true, at, days: days.length });
}
