import { NextResponse, after, type NextRequest } from "next/server";
import { revalidateEvent } from "@/lib/revalidate-event";
import { readSession } from "@/lib/revoke";
import { dbReady, newId } from "@/lib/db";
import { STAFF } from "@/lib/hangar";
import type { SquadEvent } from "@/lib/data";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };
const MAX = 1_500_000;   // the whole event JSON, picture included (scaled down in the browser)

async function staff(req: NextRequest) {
  const s = await readSession(req);
  return s && STAFF.includes(s.level) ? s : null;
}
/** Officers and warrants; also collaborators of an event and referents of an allied group (Tommy 8/12),
 *  who reach only their events (checked per event below). */
async function editor(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return null;
  if (STAFF.includes(s.level)) return { s, staff: true, referent: false };
  const { allies } = await import("@/lib/allies-store");
  const referent = (await allies()).some((a) => a.referents.includes(s.id));
  return { s, staff: false, referent };
}

// Events made with the wizard (officers and warrants): ?id=… one, else all, drafts too.
export async function GET(req: NextRequest) {
  const who = await editor(req);
  if (!who) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const s = who.s;
  const { mayEdit } = await import("@/lib/ops");
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const m = await import("@/lib/db/events");
  const id = req.nextUrl.searchParams.get("id");
  try {
    if (id) {
      const e = await m.getEvent(id, { image: true, maps: true });
      if (!e) return NextResponse.json({ error: "not-found" }, { status: 404 });
      if (!who.staff && !mayEdit(e.event.op, s)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
      // PvP: the other sides' briefings and the "Vede tutto" list only for the editor and who sees all (Tommy 7/12).
      const { viewer, forWizard } = await import("@/lib/see-all");
      const full = !e.event.op || (await viewer(e.event.op, s)).all;
      return NextResponse.json(forWizard(e, full), { headers: NO_STORE });
    }
    // The list without pictures, which can be big.
    const all = (await m.listEvents()).filter((e) => who.staff || mayEdit(e.event.op, s)).map((e) => ({ id: e.id, published: e.published, cancelled: !!e.event.cancelled, title: e.event.title, date: e.event.date, type: e.event.type, kind: e.event.op?.kind, campaign: e.event.op?.campaign, by: e.by, editor: e.event.op?.editor, collab: e.event.op?.collab, at: e.at }));
    return NextResponse.json(all, { headers: NO_STORE });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 40) || "evento";

// Save a draft or publish: { id?, published, draft, event }.
export async function POST(req: NextRequest) {
  const who = await editor(req);
  if (!who) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const s = who.s;
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const text = await req.text();
  if (text.length > MAX) return NextResponse.json({ error: "too-big" }, { status: 413 });
  let b: { id?: unknown; published?: unknown; draft?: unknown; event?: Partial<SquadEvent>; change?: unknown; series?: unknown };
  try { b = JSON.parse(text); } catch { return NextResponse.json({ error: "bad" }, { status: 400 }); }
  const ev = b.event;
  if (!ev || typeof ev.title !== "string" || typeof ev.date !== "string" || isNaN(Date.parse(ev.date)) || !Array.isArray(ev.flights) || typeof b.draft !== "object" || !b.draft)
    return NextResponse.json({ error: "bad" }, { status: 400 });
  // The picture stays in the draft only (served by /api/events/<id>/image).
  if (typeof ev.image === "string" && ev.image.startsWith("data:")) delete ev.image;
  const m = await import("@/lib/db/events");
  let id = typeof b.id === "string" && /^[\w-]{1,64}$/.test(b.id) ? b.id : "";
  if (id && !(await m.getEvent(id))) id = "";
  id ||= `${slug(ev.title)}-${newId().slice(-5)}`;
  try {
    const was = await m.getEvent(id, { maps: true });
    // Not officer/warrant: a collaborator edits only their events; a referent may also start a
    // joint event as a draft, which one of our editors publishes (Tommy 8/12).
    if (!who.staff) {
      const ops = await import("@/lib/ops");
      if (was ? !ops.mayEdit(was.event.op, s) : !who.referent || !ev.op) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
      if (!was?.published && b.published === true) return NextResponse.json({ error: "publish" }, { status: 403 });
    }
    // v2: an edit of a published event keeps the changelog line (public, "Aggiornato") and tells who's concerned.
    let notify: null | { kinds: import("@/lib/ops").Notice[]; touched: string[]; text: string } = null;
    if (ev.op) {
      const ops = await import("@/lib/ops");
      const before = was?.event.op;
      ev.op.changes = before?.changes ?? [];
      ev.op.editor = before?.editor ?? s.id;   // who made it: can edit it, gets the ratings
      // Missions imported from a Tacview: only officers and warrants correct the type (Tommy 16/12).
      if (before && was?.meta.imported && !who.staff && ev.op.kind !== before.kind) { ev.op.kind = before.kind; ev.type = was.event.type; (b.draft as Record<string, unknown>).kind = before.kind; }
      // Intel map (8/12): only well-formed elements are stored.
      { const { cleanMap } = await import("@/lib/intel-map"); ev.op.map = ev.op.map ? cleanMap(ev.op.map) : undefined; const dm = (b.draft as Record<string, unknown>).map; if (dm) (b.draft as Record<string, unknown>).map = cleanMap(dm); }
      // Officers and warrants who don't see all in a PvP event: its coalition files and "Vede tutto" stay as they were.
      if (before && was && before.coals.length > 1) {
        const { viewer, keepHidden } = await import("@/lib/see-all");
        if (!(await viewer(before, s)).all) keepHidden(ev.op, b.draft as Record<string, unknown>, { op: before, draft: was.draft });
      }
      // The "Vede tutto" list is changed only by the editor.
      if (before?.editor && before.editor !== s.id) { ev.op.seeAll = before.seeAll; (b.draft as Record<string, unknown>).seeAll = was?.draft.seeAll ?? before.seeAll; }
      // Collaborators: added and removed by the editor, officers and warrants; a collaborator can't change the list.
      if (before && before.editor !== s.id && !who.staff) { ev.op.collab = before.collab; (b.draft as Record<string, unknown>).collab = before.collab ?? []; }
      // "Evento da DKS": what the sync keeps on the link (who answered on DKS, DMs sent, Tacview) is the server's, not the wizard's.
      if (ev.op.dks) {
        const keep = before?.dks?.id === ev.op.dks.id ? before.dks : undefined;
        ev.op.dks = { ...ev.op.dks, answers: keep?.answers, seated: keep?.seated, nudged: keep?.nudged, tacview: keep?.tacview, synced: keep?.synced, botChannels: keep?.botChannels, gone: keep?.gone };
        if (typeof ev.op.dks.link !== "string" || !/^https:\/\//.test(ev.op.dks.link)) return NextResponse.json({ error: "bad" }, { status: 400 });
      }
      if (ev.op.collab) ev.op.collab = [...new Set(ev.op.collab.filter((x) => typeof x === "string" && /^\d{15,21}$/.test(x)))].slice(0, 20);
      const text = typeof b.change === "string" ? b.change.replace(/[\x00-\x1f]/g, " ").trim().slice(0, 300) : "";
      if (was?.published && b.published === true && before) {
        if (!text) return NextResponse.json({ error: "change" }, { status: 400 });
        const kinds = ops.noticesFor({ date: was.event.date, data: before }, { date: ev.date, data: ev.op });
        ev.op.changes = [...ev.op.changes, { at: new Date().toISOString(), by: s.name, text, kinds }];
        notify = { kinds, touched: ops.flightsTouched(before.fixed, ev.op.fixed), text };
      }
    }
    await m.saveEvent({ id, published: b.published === true, draft: b.draft as Record<string, unknown>, event: ev as SquadEvent }, s.name);
    // A copy made by "Ripeti": its Discord post waits until 2 weeks before (Tommy 19/12).
    if (!was && b.series === true) await m.setEventMeta(id, { series: true });
    // Registro (Tommy, 8/12/2026): someone else's event changed with admin powers.
    const owner = was?.event.op?.editor;
    if (was && who.staff && owner && owner !== s.id) await (await import("@/lib/audit")).audit(s, { section: "eventi", action: b.published === true && !was.published ? "event-publish" : "event-edit", target: ev.title, targetId: id,
      before: was.published ? "pubblicato" : "bozza", after: b.published === true ? "pubblicato" : "bozza", details: typeof b.change === "string" ? b.change.slice(0, 300) : null });
    // "Assegnazione manuale" of the support roles (Tommy 16/12): the chosen member takes the seat, if it's free and they have none.
    if (b.published === true && ev.op?.support.some((x) => x.who)) await assignSupport(id, ev.op.support).catch((e) => console.error("[events] support", e));
    // Published (or edited while published): the Discord post goes out or follows; back to draft: it goes away.
    if (b.published === true || was?.published) await afterChange(id);
    // Which missions count for the flight log may have changed (published, type).
    if (ev.op && (b.published === true || was?.published)) (await import("@/lib/db/flight-stats")).touchStats();
    else revalidateEvent(id);
    // From DKS: seats and answers are read at once (then every 2 hours by the sync).
    if (ev.op?.dks && (!was || was.event.op?.dks?.id !== ev.op.dks.id || b.published === true)) {
      const eid = id;
      after(async () => { try { await (await import("@/lib/planner-events")).syncPlannerEvents(eid); } catch { /* DKS down: the sync retries */ } });
    }
    if (notify) {
      const n = notify, full = { ...(ev as SquadEvent), id };
      after(async () => { try { await (await import("@/lib/notify")).notifyChange(full, n.kinds, n.touched, n.text); } catch { /* bot down */ } });
    }
    return NextResponse.json({ id }, { headers: NO_STORE });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

// Cancel or restore a published event: { id, cancelled }. It stays on the calendar, marked.
export async function PATCH(req: NextRequest) {
  const s = await staff(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; cancelled?: unknown };
  const m = await import("@/lib/db/events");
  const e = typeof b.id === "string" ? await m.getEvent(b.id) : null;
  if (!e) return NextResponse.json({ error: "not-found" }, { status: 404 });
  try {
    const event = { ...e.event, cancelled: b.cancelled === true || undefined };
    await m.saveEvent({ id: e.id, published: e.published, draft: e.draft, event }, s.name);
    if (!!event.cancelled !== !!e.event.cancelled) await (await import("@/lib/audit")).audit(s, { section: "eventi", action: event.cancelled ? "event-cancel" : "event-restore", target: e.event.title, targetId: e.id, before: e.event.cancelled ? "annullato" : "attivo", after: event.cancelled ? "annullato" : "attivo" });
    await afterChange(e.id);
    // Cancelled: a message to everyone signed up and to the editor (Tommy 6/12).
    if (!!event.cancelled !== !!e.event.cancelled) (await import("@/lib/db/flight-stats")).touchStats();
    if (event.cancelled && !e.event.cancelled) after(async () => { try { await (await import("@/lib/notify")).notifyCancel(event, event.op?.editor ?? null); } catch { /* bot down */ } });
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

// After an event changes: pages refresh, and the Discord post (and server event) follow, after the answer.
async function afterChange(id: string) {
  revalidateEvent(id);   // calendar, home and event pages
  after(async () => { try { await (await import("@/lib/discord-events")).refreshAnnouncement(id); } catch { /* Discord down: next change retries */ } });
}

export async function DELETE(req: NextRequest) {
  const s = await staff(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const id = req.nextUrl.searchParams.get("id") ?? "";
  try {
    const m = await import("@/lib/db/events");
    const old = await m.getEvent(id);
    if (old) await (await import("@/lib/discord-events")).withdraw(id, old.meta).catch(() => {});
    await m.deleteEvent(id);
    (await import("@/lib/db/flight-stats")).touchStats();
    if (old) await (await import("@/lib/audit")).audit(s, { section: "eventi", action: "event-delete", target: old.event.title, targetId: id, before: old.published ? "pubblicato" : "bozza", details: old.event.date.slice(0, 10) });
    revalidateEvent(id);   // calendar, home and event pages
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

async function assignSupport(id: string, support: import("@/lib/ops").Support[]) {
  const { readSignups, writeSignup } = await import("@/lib/db/signups");
  const st = await readSignups(id);
  for (const x of support) {
    if (!x.who) continue;
    const key = `s:${x.id}`;
    if (st.rows.some((r) => r.flight === key)) continue;
    const mine = st.rows.find((r) => r.id === x.who);
    if (mine?.flight) continue;
    const row = { id: x.who, name: mine?.name || x.whoName || x.who, rsvp: "yes", reserve: false, flight: key, slot: 0, aircraft: null, coal: x.coal };
    await writeSignup(id, row);
    st.rows = [...st.rows.filter((r) => r.id !== x.who), row];
  }
}
