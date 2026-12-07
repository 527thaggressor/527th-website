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
      const [state, mods, stored] = await Promise.all([(await import("@/lib/db/op")).readOpState(event), (await import("@/lib/modules-store")).modulesOf({ discordId: s.id, callsign: s.name }), (await import("@/lib/db/events")).getEvent(event)]);
      // "Vede tutto" (Tommy 7/12): whether I see both sides; the list only for the editor, and for
      // officers and warrants only when they are on it themselves.
      const op = stored?.event.op;
      const v = op ? await (await import("@/lib/see-all")).viewer(op, s) : null;
      const see = v ? { all: v.all, editor: v.editor, ...((v.editor || (v.all && ["officer", "warrant"].includes(s.level))) && op!.coals.length > 1 ? { list: op!.seeAll ?? {} } : {}) } : { all: false, editor: false };
      return NextResponse.json({ ...state, see, me: { id: s.id, name: s.name, level: s.level, modules: mods } }, { headers: NO_STORE });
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
    // The editor gives or takes "Vede tutto" to someone who answered: { act: "seeall", user, on }.
    if ((b as { act?: unknown }).act === "seeall") {
      const { user, on } = b as unknown as { user?: unknown; on?: unknown };
      if (ev.op.editor !== s.id) return NextResponse.json({ error: "forbidden" }, { status: 403 });
      if (typeof user !== "string" || !/^\d{15,21}$/.test(user)) return NextResponse.json({ error: "bad" }, { status: 400 });
      const m = await import("@/lib/db/events");
      const e = await m.getEvent(ev.id);
      if (!e?.event.op) return NextResponse.json({ error: "no-event" }, { status: 404 });
      const cur = e.event.op.seeAll ?? {};
      const users = [...new Set([...(cur.users ?? []).filter((u) => u !== user), ...(on === true ? [user] : [])])];
      const seeAll = { ...cur, users };
      await m.saveEvent({ id: e.id, published: e.published, draft: { ...e.draft, seeAll }, event: { ...e.event, op: { ...e.event.op, seeAll } } }, s.name);
      const v = await (await import("@/lib/see-all")).viewer({ ...e.event.op, seeAll }, s);
      return NextResponse.json({ ...(await db.readOpState(ev.id)), see: { all: v.all, editor: v.editor, list: seeAll } }, { headers: NO_STORE });
    }
    // The editor, officers and warrants can move or remove someone else ({ as: <user id>, act: "take" | "leave" }),
    // also to the other coalition in PvP (Tommy 6/12). Only people who already answered the event.
    const as = typeof (b as { as?: unknown }).as === "string" ? (b as { as: string }).as : "";
    let who = { id: s.id, name: s.name }, admin = false;
    if (as && as !== s.id) {
      if (!(["officer", "warrant"].includes(s.level) || ev.op.editor === s.id)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
      if (!["take", "leave"].includes(String(b.act))) return NextResponse.json({ error: "bad" }, { status: 400 });
      const row = (await db.readOpState(ev.id)).rows.find((r) => r.id === as);
      if (!row) return NextResponse.json({ error: "not-found" }, { status: 404 });
      who = { id: row.id, name: row.name }; admin = true;
    }
    const r = await db.applyOp(ev, who, b as import("@/lib/op-signup").OpAction, admin);
    const state = await db.readOpState(ev.id);
    if (r.ok) after(() => refreshAnnouncement(ev.id).catch(() => {}));
    if (r.ok && admin) {
      const { seatsOf } = await import("@/lib/op-signup");
      const row = state.rows.find((x) => x.id === who.id), seat = row?.flight ? seatsOf(ev.op, state).find((x) => x.key === row.flight) : undefined;
      const label = seat ? (seat.size > 1 ? `${seat.label}-${(row!.slot ?? 0) + 1}` : seat.label) : null;
      after(async () => { try { await (await import("@/lib/notify")).notifyMoved(who.id, ev, s.name, label); } catch { /* bot down */ } });
    }
    return NextResponse.json(r.ok ? state : { error: r.error, ...state }, { status: r.ok ? 200 : r.error === "bad" ? 400 : 409, headers: NO_STORE });
  }
  const r = await applySignup(ev, { id: s.id, name: s.name }, b);
  const m = await import("@/lib/db/signups");
  const state = await m.readSignups(ev.id);
  if (r.ok) after(() => refreshAnnouncement(ev.id).catch(() => {}));   // the Discord post follows
  if (!r.ok) return NextResponse.json({ error: r.error, ...state }, { status: r.error === "bad" ? 400 : 409 });
  return NextResponse.json(state, { headers: NO_STORE });
}
