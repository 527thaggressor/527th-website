import { NextResponse, after, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { applySignup, type SignupAction } from "@/lib/signup-actions";
import { refreshAnnouncement } from "@/lib/discord-events";
import { findEvent } from "@/lib/data";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// Sign-ups for an event (members and allied guests): GET ?event=… the state,
// POST one action. The state comes back after every action.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const event = req.nextUrl.searchParams.get("event") ?? "";
  try { return NextResponse.json(await (await import("@/lib/db/signups")).readSignups(event), { headers: NO_STORE }); }
  catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as SignupAction & { event?: string };
  const ev = b.event ? await findEvent(b.event) : undefined;
  if (!ev || ev.dksOp) return NextResponse.json({ error: "no-event" }, { status: 404 });
  const r = await applySignup(ev, { id: s.id, name: s.name }, b);
  const m = await import("@/lib/db/signups");
  const state = await m.readSignups(ev.id);
  if (r.ok) after(() => refreshAnnouncement(ev.id).catch(() => {}));   // the Discord post follows
  if (!r.ok) return NextResponse.json({ error: r.error, ...state }, { status: r.error === "bad" ? 400 : 409 });
  return NextResponse.json(state, { headers: NO_STORE });
}
