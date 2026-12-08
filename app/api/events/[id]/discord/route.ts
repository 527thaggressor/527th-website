import { readSession } from "@/lib/revoke";
import { NextResponse, type NextRequest } from "next/server";
import { findEvent } from "@/lib/data";
import { refreshAnnouncement } from "@/lib/discord-events";

export const dynamic = "force-dynamic";
// "Ripubblica su Discord" by hand (the event's editor, officers and warrant officers): posts the
// announcement again if it was deleted on Discord, or redraws it if it's still there. The post
// goes out by itself only once, when the event is published (lib/discord-events.ts).
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const id = (await params).id;
  const e = await findEvent(id);
  if (!e) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (!["officer", "warrant"].includes(s.level) && e.op?.editor !== s.id) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (e.dksOp) return NextResponse.json({ error: "handled by DKS" }, { status: 409 });
  const r = await refreshAnnouncement(id, { force: true });
  if (r.posted && e.op?.editor !== s.id) await (await import("@/lib/audit")).audit(s, { section: "eventi", action: "event-repost", target: e.title, targetId: id });
  if (r.error === "not-configured") return NextResponse.json({ error: "channel not configured" }, { status: 501 });
  return NextResponse.json({ ok: r.posted, error: r.error }, { status: r.posted ? 200 : 502 });
}
