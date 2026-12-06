import { readSession } from "@/lib/revoke";
import { NextResponse, type NextRequest } from "next/server";
import { findEvent } from "@/lib/data";
import { refreshAnnouncement } from "@/lib/discord-events";

export const dynamic = "force-dynamic";
// "Pubblica su Discord" by hand (officers and warrant officers): posts the
// announcement now, or redraws it if it's already there. The post also goes
// out by itself when an event is published (lib/discord-events.ts).
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const s = await readSession(req);
  if (!s || !["officer", "warrant"].includes(s.level)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const id = (await params).id;
  const e = await findEvent(id);
  if (!e) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (e.dksOp) return NextResponse.json({ error: "handled by DKS" }, { status: 409 });
  const r = await refreshAnnouncement(id, { force: true });
  if (r.error === "not-configured") return NextResponse.json({ error: "channel not configured" }, { status: 501 });
  return NextResponse.json({ ok: r.posted, error: r.error }, { status: r.posted ? 200 : 502 });
}
