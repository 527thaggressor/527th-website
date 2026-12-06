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
  if (req.nextUrl.searchParams.get("mine") === "1") {
    try {
      const [st, modules] = await Promise.all([(await import("@/lib/db/op")).myStatus(s.id), (await import("@/lib/modules-store")).modulesOf({ discordId: s.id, callsign: s.name }).catch(() => [] as string[])]);
      return NextResponse.json({ st, modules }, { headers: NO_STORE });
    } catch { return NextResponse.json({ st: {}, modules: [] }, { headers: NO_STORE }); }
  }
  if (req.nextUrl.searchParams.get("op") === "1") {
    try {
      const [state, mods] = await Promise.all([(await import("@/lib/db/op")).readOpState(event), (await import("@/lib/modules-store")).modulesOf({ discordId: s.id, callsign: s.name })]);
      return NextResponse.json({ ...state, me: { id: s.id, name: s.name, level: s.level, modules: mods } }, { headers: NO_STORE });
    } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
  }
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
  if (ev.op) {
    // v2 events: coalitions, reserves held for the first in line (lib/op-signup.ts).
    const { mayJoin } = await import("@/lib/op-signup");
    if (!mayJoin(ev, s.level)) return NextResponse.json({ error: "access" }, { status: 403 });
    const db = await import("@/lib/db/op");
    const r = await db.applyOp(ev, { id: s.id, name: s.name }, b as import("@/lib/op-signup").OpAction);
    const state = await db.readOpState(ev.id);
    if (r.ok) after(() => refreshAnnouncement(ev.id).catch(() => {}));
    return NextResponse.json(r.ok ? state : { error: r.error, ...state }, { status: r.ok ? 200 : r.error === "bad" ? 400 : 409, headers: NO_STORE });
  }
  const r = await applySignup(ev, { id: s.id, name: s.name }, b);
  const m = await import("@/lib/db/signups");
  const state = await m.readSignups(ev.id);
  if (r.ok) after(() => refreshAnnouncement(ev.id).catch(() => {}));   // the Discord post follows
  if (!r.ok) return NextResponse.json({ error: r.error, ...state }, { status: r.error === "bad" ? 400 : 409 });
  return NextResponse.json(state, { headers: NO_STORE });
}
