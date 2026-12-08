// "Evento da DKS" (Tommy, 8/12/2026): events made from an op on the planner's board.
// Every 10 minutes (and when the editor presses "Riallinea da DKS") the sync reads
// the board and brings each linked event in step: date, duration, map, server,
// flights, seats and answers are the planner's ("per voli, posti e risposte vale
// DKS"). The site keeps only one thing of its own: who said "Ci sono" on the site
// and has no seat on the planner yet ("posto da prendere"); after an hour the bot
// sends them a DM with the link. Once the op is flown, the planner's Tacview is
// noted on the event and the event page reads it into the statistics.
import type { SquadEvent } from "./data.ts";
import type { PlannerLink } from "./ops.ts";
import type { Planner, PlannerOp } from "./planners/types.ts";
import type { StoredEvent } from "./db/events.ts";

const NUDGE_AFTER = 3600_000;

type Row = { discord_id: string; name: string; rsvp: string; reserve: number; flight: string | null; slot: number | null; aircraft: string | null; coal: string | null; updated_at: string };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N}]+/gu, "");
/** "141 | {527th} iena er beduino" → "iena er beduino". */
const bareNick = (n: string) => n.replace(/^\s*\d{1,4}\s*[|·-]\s*/, "").replace(/^\s*[{[(][^}\])]*[}\])]\s*/, "").trim();

/** Planner names → Discord ids: the planner's own roster first (Discord avatar), then the members' Discord names. */
export function matcher(people: Record<string, string>, members: { id: string; names: string[] }[]) {
  const byNorm = new Map<string, string>();
  for (const [n, id] of Object.entries(people)) byNorm.set(norm(n), id);
  for (const m of members) for (const n of m.names) { const k = norm(n); if (k && !byNorm.has(k)) byNorm.set(k, m.id); }
  return (label: string): string | undefined => byNorm.get(norm(label));
}

/** The sign-ups after a read: the planner's answers and seats win; site "Ci sono" without a planner answer stay, without a seat. */
export function mergeRows(p: PlannerOp, rows: Row[], prevFromPlanner: string[], idOf: (label: string) => string | undefined, nameOf: (id: string) => string | undefined, now: string) {
  const out = new Map<string, Row>();
  const answers: string[] = [], seated: string[] = [];
  const idFor = (label: string) => idOf(label) ?? `dks:${label.slice(0, 58)}`;
  for (const a of p.answers) {
    const id = idFor(a.label);
    const seat = p.seats.find((s) => s.label === a.label);
    const old = rows.find((r) => r.discord_id === id);
    const row: Row = { discord_id: id, name: old?.name ?? nameOf(id) ?? a.label, rsvp: a.status, reserve: 0, flight: seat?.key ?? null, slot: seat ? seat.slot : null, aircraft: null, coal: "blue", updated_at: now };
    // unchanged: keep the time (it says since when)
    if (old && old.rsvp === row.rsvp && old.flight === row.flight && old.slot === row.slot) row.updated_at = old.updated_at;
    out.set(id, row);
    answers.push(id);
    if (a.seated || seat) seated.push(id);
  }
  for (const r of rows) {
    if (out.has(r.discord_id)) continue;
    if (prevFromPlanner.includes(r.discord_id) || r.discord_id.startsWith("dks:")) continue;   // left the planner: gone here too
    out.set(r.discord_id, { ...r, flight: null, slot: null, reserve: 0 });                   // said it on the site: seat still to take
  }
  return { rows: [...out.values()], answers, seated };
}

async function members(): Promise<{ id: string; names: string[] }[]> {
  try {
    const { readSnapshot } = await import("./db/snapshots.ts");
    const s = await readSnapshot("discord.members");
    if (!s) return [];
    return (JSON.parse(s.data) as { nick?: string | null; user: { id: string; username: string; global_name?: string | null } }[]).map((m) => ({
      id: m.user.id, names: [m.user.username, m.user.global_name ?? "", m.nick ?? "", bareNick(m.nick ?? ""), bareNick(m.user.global_name ?? "")].filter(Boolean),
    }));
  } catch { return []; }
}

const live = (e: StoredEvent, now: number) => e.event.op?.dks && !e.event.cancelled && Date.parse(e.event.date) + ((e.event.op.hours ?? 6) + 72) * 3600_000 > now;

/** Sync job (and "Riallinea"): every linked event, or only one. Returns how many events were read. */
export async function syncPlannerEvents(only?: string): Promise<number> {
  const { listEvents, getEvent } = await import("./db/events.ts");
  const now = Date.now();
  const list = only ? [await getEvent(only)].filter((e): e is StoredEvent => !!e && !!e.event.op?.dks) : (await listEvents()).filter((e) => live(e, now));
  if (!list.length) return 0;
  const { plannerById } = await import("./planners/index.ts");
  const groups = new Map<Planner, StoredEvent[]>();
  for (const e of list) { const p = plannerById(e.event.op!.dks!.planner); if (p?.upcoming) groups.set(p, [...(groups.get(p) ?? []), e]); }
  let n = 0;
  for (const [planner, evs] of groups) {
    const ops = await planner.upcoming!();   // throws: the events keep their last copy, the sync logs the error
    let past: PlannerOp[] | null = null;
    const [people, mem, bot] = await Promise.all([planner.people?.().catch(() => ({})) ?? {}, members(), planner.botChannels?.().catch(() => []) ?? []]);
    const idOf = matcher(people, mem);
    // Matched people show with their Discord name (as everywhere on the site); the others with the planner's.
    const nameOf = (id: string) => { const n = mem.find((m) => m.id === id)?.names; return n ? bareNick(n[2] || n[1] || n[0]) || undefined : undefined; };
    for (const e of evs) {
      const link = e.event.op!.dks!;
      let p = ops.find((o) => o.id === link.id);
      const started = Date.parse(e.event.date) <= now;
      if (!p && started) { past ??= await planner.past?.().catch(() => []) ?? []; p = past.find((o) => o.id === link.id); }
      if (!p) {
        // Not on the board any more: still to come → marked; already flown → only the Tacview is looked for.
        if (!started && !link.gone) await save(e, { ...e.event, op: { ...e.event.op!, dks: { ...link, gone: true, synced: new Date(now).toISOString() } } }, { ...e.draft, dks: { ...link, gone: true } });
        else if (started) await tacview(e, planner, { id: link.id, date: e.event.date, minutes: e.event.minutes ?? null }, now);
        n++;
        continue;
      }
      await applyOp(e, p, idOf, nameOf, bot, now);
      if (started) await tacview(e, planner, p, now);
      n++;
    }
  }
  return n;
}

async function save(e: StoredEvent, event: SquadEvent, draft: Record<string, unknown>) {
  const { saveEvent } = await import("./db/events.ts");
  await saveEvent({ id: e.id, published: e.published, draft, event }, e.by ?? "DKS");
}

async function applyOp(e: StoredEvent, p: PlannerOp, idOf: (l: string) => string | undefined, nameOf: (id: string) => string | undefined, bot: string[], now: number) {
  const { eventFromPlanner, draftFromPlanner } = await import("./op-draft.ts");
  const prev = e.event.op!.dks!;
  const at = new Date(now).toISOString();
  // ——— sign-ups ———
  const { db } = await import("./db/index.ts");
  const k = await db();
  const rows = (await k.selectFrom("event_signups").selectAll().where("event_id", "=", e.id).execute()).map((r) => ({ ...r, reserve: Number(r.reserve), slot: r.slot == null ? null : Number(r.slot) })) as Row[];
  const m = mergeRows(p, rows, prev.answers ?? [], idOf, nameOf, at);
  const same = (a: Row[], b: Row[]) => JSON.stringify(a.map((r) => [r.discord_id, r.rsvp, r.flight, r.slot]).sort()) === JSON.stringify(b.map((r) => [r.discord_id, r.rsvp, r.flight, r.slot]).sort());
  const rowsChanged = !same(rows, m.rows);
  if (rowsChanged) {
    await k.transaction().execute(async (t) => {
      await t.deleteFrom("event_signups").where("event_id", "=", e.id).execute();
      await t.deleteFrom("event_flights").where("event_id", "=", e.id).execute();
      for (const r of m.rows) await t.insertInto("event_signups").values({ event_id: e.id, ...r }).execute();
    });
  }
  // ——— DM "seat still to take": said Ci sono on the site, an hour later still nothing on the planner ———
  const nudged = [...(prev.nudged ?? [])];
  if (prev.nudge !== false && e.published && Date.parse(p.date) > now) {
    const due = m.rows.filter((r) => r.rsvp === "yes" && !m.answers.includes(r.discord_id) && /^\d{15,21}$/.test(r.discord_id) && !nudged.includes(r.discord_id) && now - Date.parse(r.updated_at) > NUDGE_AFTER);
    for (const r of due) {
      try { if (await (await import("./notify.ts")).notifySeatToTake(r.discord_id, e.event, p.link)) nudged.push(r.discord_id); } catch { /* bot down: next round */ }
    }
  }
  // ——— the event ———
  const link: PlannerLink = { ...prev, link: p.link, view: p.view, server: p.server, from: p.from, squadron: p.squadron, repeat: p.repeat, image: p.image,
    gone: undefined, synced: at, answers: m.answers, seated: m.seated, nudged, botChannels: bot.length ? bot : prev.botChannels };
  const siteImage = typeof e.draft.image === "string" && !!e.draft.image;
  const r = eventFromPlanner(e.event, p, link, siteImage);
  const ev = r.event;
  if (p.cancelled && !e.event.cancelled) ev.cancelled = true;
  if (r.moved && e.published) ev.op = { ...ev.op!, changes: [...ev.op!.changes, { at, by: "DKS", text: "Data o durata cambiate su DKS", kinds: ["time"] }] };
  const draft = draftFromPlanner({ ...(e.draft as unknown as import("./op-draft.ts").Draft) }, p, link);
  await save(e, ev, { ...draft, image: e.draft.image });
  if (r.moved || r.flights || rowsChanged || ev.cancelled !== e.event.cancelled) {
    try { const { revalidatePath } = await import("next/cache"); revalidatePath("/", "layout"); } catch { /* outside Next */ }
    if (e.published && link.announce) { try { await (await import("./discord-events.ts")).refreshAnnouncement(e.id); } catch { /* Discord down */ } }
  }
}

/** Once flown: the planner's original Tacview, noted on the event (the event page reads it into the statistics). */
async function tacview(e: StoredEvent, planner: Planner, op: { id: string; date: string; minutes?: number | null; debriefId?: string }, now: number) {
  const link = e.event.op!.dks!;
  if (link.tacview || !planner.tacview || now < Date.parse(e.event.date) + 30 * 60_000) return;
  const t = await planner.tacview(op).catch(() => null);
  if (!t) return;
  const fresh = (await (await import("./db/events.ts")).getEvent(e.id)) ?? e;
  const l = { ...fresh.event.op!.dks!, tacview: t };
  await save(fresh, { ...fresh.event, op: { ...fresh.event.op!, dks: l } }, { ...fresh.draft, dks: l });
  try { const { revalidatePath } = await import("next/cache"); revalidatePath(`/it/operazioni/${e.id}`); revalidatePath(`/en/operazioni/${e.id}`); } catch { /* outside Next */ }
}

/** "Scollega da DKS": the event becomes a normal one with the last data read; the sign-ups stay as they are. */
export async function unlinkPlanner(id: string) {
  const { getEvent } = await import("./db/events.ts");
  const e = await getEvent(id);
  if (!e?.event.op?.dks) return false;
  const { dks: _d, ...op } = e.event.op;
  const { dks: _x, ...draft } = e.draft as Record<string, unknown>;
  // sign-ups of people not matched to a Discord account can't act on the site: they go
  const { db } = await import("./db/index.ts");
  await (await db()).deleteFrom("event_signups").where("event_id", "=", id).where("discord_id", "like", "dks:%").execute();
  await save(e, { ...e.event, op }, draft);
  return true;
}
