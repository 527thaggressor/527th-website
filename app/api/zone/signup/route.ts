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
      const lab = (await import("@/lib/apollo")).APOLLO_IMPORT && (await import("@/lib/lab/access")).canLab(s.id);
      const see = v ? { lab, all: v.all, editor: v.editor, ...((v.editor || (v.all && ["officer", "warrant"].includes(s.level))) && op!.coals.length > 1 ? { list: op!.seeAll ?? {} } : {}) } : { lab, all: false, editor: false };
      const { roles, list } = await (await import("@/lib/allies-store")).whoIs(s);
      const allies = list.map((a) => ({ role: a.role, name: a.name, short: a.short, color: a.color }));
      const edit = (await import("@/lib/ops")).mayEdit(op, s);
      const collab = edit && op?.collab?.length ? await (await import("@/lib/allies-store")).namesOf(op.collab) : undefined;
      // "Modifica volo" (Tommy 14/12): the requests waiting, for who decides and for who asked.
      const reqs = (await (await import("@/lib/db/items")).items<import("@/lib/flight-edit").FlightReq>(event, ["flightreq"])).filter((x) => edit || x.owner === s.id).map((x) => ({ id: x.id, flight: x.ref, by: x.owner, at: x.at, ...x.data, missing: [] as string[] }));
      // For who decides: who in the flight hasn't got the new aircraft.
      if (edit && reqs.length) {
        const [{ modulesOf }, { ownsAircraft }] = await Promise.all([import("@/lib/modules-store"), import("@/lib/ops")]);
        for (const q of reqs) for (const r of state.rows.filter((x) => x.flight === q.flight && x.id !== q.by)) {
          const m = await modulesOf({ discordId: r.id, callsign: r.name }).catch(() => null);
          if (m && !ownsAircraft(q.aircraft, m)) q.missing.push(r.name);
        }
      }
      // "Assegna target" (Tommy 19/12): the targets of the flights this user sees (in PvP only his coalition's).
      let tgts: import("@/lib/db/targets").Tgt[] = [];
      if (stored?.event.op?.map?.on) {
        const t = await import("@/lib/db/targets"), mine = state.rows.find((r) => r.id === s.id)?.coal;
        const all = op!.coals.length < 2 || edit || !!v?.all || (await import("@/lib/ops")).isOver(stored.event.date, op!.hours);
        const fl = t.tgtFlights(stored.event, state).filter((f) => all || f.coal === mine);
        tgts = (await t.readTargets(stored.event, state)).filter((x) => fl.some((f) => f.key === x.flight));
      }
      return NextResponse.json({ ...state, reqs, see, allies, collab, tgts, me: { id: s.id, name: s.name, level: s.level, modules: mods, roles, edit } }, { headers: NO_STORE });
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
    // Roles in our server plus the allied group they came in through (Tommy 8/12).
    const { roles } = await (await import("@/lib/allies-store")).whoIs(s);
    if (!mayJoin(ev, s.level, roles)) return NextResponse.json({ error: "access" }, { status: 403 });
    const db = await import("@/lib/db/op");
    // Editor, officers and warrants: bring in the answers of the same event made with the Apollo bot
    // on Discord ({ act: "apollo", url: <message link> }). Who already answered on the site is left as is.
    if ((b as { act?: unknown }).act === "apollo") {
      // Used once for Silent Strait Day 10 (Tommy 7/12): kept, but switched off for everyone but the Testing users.
      if (!(await import("@/lib/apollo")).APOLLO_IMPORT || !(await import("@/lib/lab/access")).canLab(s.id)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
      const ap = await import("@/lib/apollo");
      const link = ap.messageLink(String((b as { url?: unknown }).url ?? ""));
      const token = process.env.DISCORD_BOT_TOKEN;
      if (!link || !token) return NextResponse.json({ error: "bad" }, { status: 400 });
      const r = await fetch(`https://discord.com/api/v10/channels/${link.channel}/messages/${link.message}`, { headers: { Authorization: `Bot ${token}` }, cache: "no-store", signal: AbortSignal.timeout(8_000) }).catch(() => null);
      const msg = r?.ok ? ((await r.json()) as { author?: { id: string }; embeds?: { fields?: { name: string; value: string }[] }[] }) : null;
      if (!msg || msg.author?.id !== ap.APOLLO_BOT) return NextResponse.json({ error: "apollo" }, { status: 400 });
      const [{ guildMembers, fromRoles, GUEST_ROLES }, { mayJoin }, { parseNickname }, { DISCORD_IDS }] = await Promise.all([import("@/lib/discord"), import("@/lib/op-signup"), import("@/lib/nickname"), import("@/lib/pilot-ids")]);
      const { members } = await guildMembers({ live: true });
      const before = await db.readOpState(ev.id);
      const report = { done: [] as string[], already: [] as string[], denied: [] as string[], unmatched: [] as string[] };
      for (const a of ap.apolloAnswers(msg.embeds?.[0]?.fields ?? [])) {
        const m = ap.matchMember(a.name, members);
        if (!m) { report.unmatched.push(a.name); continue; }
        const roles = m.roles ?? [];
        const level = fromRoles(roles).level ?? (roles.some((x) => GUEST_ROLES.includes(x)) ? "guest" : "");
        if (!level || !mayJoin(ev, level, roles)) { report.denied.push(a.name); continue; }
        if (before.rows.some((x) => x.id === m.user.id && x.rsvp)) { report.already.push(a.name); continue; }
        const known = Object.entries(DISCORD_IDS).find(([, d]) => d === m.user.id)?.[0];
        const nick = parseNickname(m.nick || m.user.global_name || m.user.username).callsign;
        const res = await db.applyOp(ev, { id: m.user.id, name: known ? (nick.toLowerCase() === known ? nick : known) : nick }, { act: "rsvp", rsvp: a.rsvp }, true);
        (res.ok ? report.done : report.denied).push(`${a.name}${res.ok ? ` → ${a.rsvp}` : ""}`);
      }
      after(() => refreshAnnouncement(ev.id).catch(() => {}));
      return NextResponse.json({ ...(await db.readOpState(ev.id)), apollo: report }, { headers: NO_STORE });
    }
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
    // "Modifica volo" (Tommy 14/12): who opened a dynamic flight, the editor, officers and warrants.
    if ((b as { act?: unknown }).act === "flight-edit") {
      const x = b as unknown as { flight?: unknown; patch?: import("@/lib/flight-edit").FlightPatch; why?: string };
      const staff = (await import("@/lib/ops")).mayEdit(ev.op, s);
      const r = await (await import("@/lib/db/flight-edit")).editFlight(ev, { id: s.id, name: s.name, staff }, String(x.flight ?? ""), x.patch ?? {}, x.why);
      const state = await db.readOpState(ev.id);
      if (r.ok) after(() => refreshAnnouncement(ev.id).catch(() => {}));
      if (r.ok && staff && ev.op.editor !== s.id && !state.flights.some((f) => f.key === x.flight && f.by === s.id)) await (await import("@/lib/audit")).audit(s, { section: "eventi", action: "flight-edit", target: ev.title, targetId: ev.id, after: String(x.flight ?? "") });
      return NextResponse.json(r.ok ? { ...state, asked: r.asked } : { error: r.error, ...state }, { status: r.ok ? 200 : r.error === "forbidden" ? 403 : r.error === "bad" ? 400 : 409, headers: NO_STORE });
    }
    if ((b as { act?: unknown }).act === "flight-req") {
      const x = b as unknown as { id?: unknown; ok?: unknown };
      if (!(await import("@/lib/ops")).mayEdit(ev.op, s)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
      const r = await (await import("@/lib/db/flight-edit")).answerFlightReq(ev, String(x.id ?? ""), x.ok === true, { id: s.id, name: s.name });
      if (r.ok && x.ok === true) after(() => refreshAnnouncement(ev.id).catch(() => {}));
      return NextResponse.json(r.ok ? await db.readOpState(ev.id) : { error: r.error, ...(await db.readOpState(ev.id)) }, { status: r.ok ? 200 : 409, headers: NO_STORE });
    }
    // The editor, officers and warrants can move or remove someone else ({ as: <user id>, act: "take" | "leave" }),
    // also to the other coalition in PvP (Tommy 6/12). Only people who already answered the event.
    const as = typeof (b as { as?: unknown }).as === "string" ? (b as { as: string }).as : "";
    let who: { id: string; name: string; level?: string; roles?: string[]; coal?: "blue" | "red" } = { id: s.id, name: s.name, level: s.level, roles }, admin = false;
    if (as && as !== s.id) {
      if (!(await import("@/lib/ops")).mayEdit(ev.op, s)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
      if (!["take", "leave"].includes(String(b.act))) return NextResponse.json({ error: "bad" }, { status: 400 });
      const row = (await db.readOpState(ev.id)).rows.find((r) => r.id === as);
      if (!row) return NextResponse.json({ error: "not-found" }, { status: 404 });
      who = { id: row.id, name: row.name }; admin = true;
    }
    // "Coalizione nella campagna: Bloccata" (Tommy 15/12): the coalition picked on another day of the campaign.
    if (!admin && ev.op.coalLock && ev.op.campaign && ev.op.coals.length > 1) {
      const name = ev.op.campaign.name;
      const days = (await (await import("@/lib/db/events")).listEvents()).filter((e) => e.id !== ev.id && e.event.op?.campaign?.name === name);
      const sm = await import("@/lib/db/signups");
      for (const d of days) { const c = (await sm.readSignups(d.id)).rows.find((x) => x.id === s.id)?.coal; if (c === "blue" || c === "red") { who.coal = c; break; } }
    }
    const before = (await db.readOpState(ev.id)).rows.find((x) => x.id === who.id);
    const r = await db.applyOp(ev, who, b as import("@/lib/op-signup").OpAction, admin);
    const state = await db.readOpState(ev.id);
    if (r.ok) after(() => refreshAnnouncement(ev.id).catch(() => {}));
    // "Iscrizione confermata" (Tommy 16/12): a DM with the ATO line when you take (or open) a flight seat yourself.
    if (r.ok && !admin && (b.act === "take" || b.act === "open")) {
      const row = state.rows.find((x) => x.id === who.id);
      if (row?.flight && row.slot != null && (row.flight !== before?.flight || row.slot !== before?.slot)) {
        const key = row.flight, slot = row.slot;
        after(async () => { try { await (await import("@/lib/notify")).notifyConfirmed(who.id, ev, state.flights, key, slot); } catch { /* bot down */ } });
      }
    }
    if (r.ok && admin) {
      const { seatsOf } = await import("@/lib/op-signup");
      const row = state.rows.find((x) => x.id === who.id), seat = row?.flight ? seatsOf(ev.op, state).find((x) => x.key === row.flight) : undefined;
      const label = seat ? (seat.size > 1 ? `${seat.label}-${(row!.slot ?? 0) + 1}` : seat.label) : null;
      after(async () => { try { await (await import("@/lib/notify")).notifyMoved(who.id, ev, s.name, label); } catch { /* bot down */ } });
      if (ev.op.editor !== s.id) await (await import("@/lib/audit")).audit(s, { section: "eventi", action: b.act === "leave" ? "signup-remove" : "signup-move", target: `${ev.title} · ${who.name}`, targetId: who.id, after: label ?? (b.act === "leave" ? "tolto" : null) });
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
