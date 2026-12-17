// Presenze e medaglie in the database (Tommy, 7/12/2026). Once imported from
// the sheet ("master" mode) the pilots rows are the reference: the sync stops
// copying the sheet, counters change from the post mission and the admin panel,
// the computed ribbons follow the sheet formulas (lib/attendance.ts).
// In master mode pilots.awards holds only the ribbons given by hand; the worn
// rack is computed when read.
import type { Kysely, Transaction } from "kysely";
import { db, now, newId, json, parse } from "./index.ts";
import type { Database, PilotsTable } from "./types.ts";
import { saveSnapshot, readSnapshot } from "./snapshots.ts";
import { awardsFor, awardDiff, isAuto, plainName, today, type Col } from "../attendance.ts";
import { medalDef, type SheetPilot } from "../awards.ts";
import { DISCORD_IDS } from "../pilot-ids.ts";

export const MASTER = "pm.master";
const WORN = "pm.worn";
const RANKS = "pm.ranks";
const HIST = "pm.ranks.hist";
const COLNAME: Record<Col, string> = { squadron: "527th", jatf: "JATF", food: "Food Meets" };
const attCol = { squadron: "att_squadron", jatf: "att_jatf", food: "att_food" } as const;

export type PmPilot = { key: string; name: string; modex: string; since: string; att: Record<Col, number>; manual: string[]; overlays: string[]; awards: string[]; grounded: boolean; discordId: string | null };
export type News = { key: string; name: string; id: string; why: string };
export type LogRow = { id: string; at: string; who: string; kind: string; event: string | null; text: string; det: string[] };

export async function masterInfo(): Promise<{ at: string; by: string } | null> {
  const s = await readSnapshot(MASTER).catch(() => null);
  return s ? parse(s.data, null) : null;
}

const toPm = (r: PilotsTable): PmPilot => {
  const att = { squadron: Number(r.att_squadron), jatf: Number(r.att_jatf), food: Number(r.att_food) };
  const manual = parse<string[]>(r.awards, []);
  return { key: r.key, name: r.name, modex: r.modex, since: r.since, att, manual, overlays: parse<string[]>(r.overlays, []),
    awards: r.source === "master" ? awardsFor(manual, r.since, att) : manual, grounded: Number(r.grounded) === 1, discordId: r.discord_id };
};

export async function readPm(): Promise<PmPilot[]> {
  const k = await db();
  // Only people, and no GROUNDED (Tommy 7/12/2026): until the import the sync still
  // copies the sheet as it is, notes under the table included.
  return (await k.selectFrom("pilots").selectAll().orderBy("pos").execute()).map(toPm)
    .filter((p) => !p.grounded && /[a-z]/i.test(p.name) && !/update/i.test(p.name));
}

async function log(t: Kysely<Database> | Transaction<Database>, who: string, kind: string, text: string, det: string[], news: News[] = [], event: string | null = null) {
  await t.insertInto("pm_log").values({ id: newId(), at: now(), who: who.slice(0, 100), kind, event_id: event, text: text.slice(0, 400), det: json(det), news: news.length ? json(news) : null, seen: news.length ? 0 : 1 }).execute();
}

/** The worn racks last seen, to tell which ribbons a change gave. */
async function worn(): Promise<Record<string, string[]>> { return parse((await readSnapshot(WORN))?.data, {}); }

/** Recomputes the racks; returns what changed since the last time, per pilot. */
async function recompute(keys?: string[]): Promise<{ key: string; name: string; changes: ReturnType<typeof awardDiff> }[]> {
  const all = await readPm(), last = await worn(), out: { key: string; name: string; changes: ReturnType<typeof awardDiff> }[] = [];
  for (const p of all) {
    if (keys && !keys.includes(p.key)) continue;
    const changes = last[p.key] ? awardDiff(last[p.key], p.awards) : [];
    if (changes.length) out.push({ key: p.key, name: p.name, changes });
    last[p.key] = p.awards;
  }
  await saveSnapshot(WORN, json(last));
  return out;
}
const newsOf = (d: Awaited<ReturnType<typeof recompute>>, why: string): News[] =>
  d.flatMap((x) => x.changes.filter((c) => c.id).map((c) => ({ key: x.key, name: x.name, id: c.id!, why })));
/** The bot's announcement of the ribbons a change gave or took (lib/medal-announce.ts). */
async function announce(d: Awaited<ReturnType<typeof recompute>>, ctx: import("../medal-announce.ts").Ctx) {
  if (!d.length) return;
  const { announceMedals } = await import("../medal-announce.ts");
  const ps = await readPm();
  await announceMedals(d, ps.map((p) => ({ key: p.key, name: p.name, modex: p.modex, discordId: p.discordId, att: p.att })), ctx);
}
const detOf = (d: Awaited<ReturnType<typeof recompute>>) => d.flatMap((x) => x.changes.map((c) => `${x.name}: ${c.text} (automatico)`));

/** Sync job: the ribbons that come with time (anniversaries). Logged once, with the yellow box. */
export async function autoJob(): Promise<number> {
  if (!(await masterInfo())) return 0;
  const d = await recompute();
  if (d.length) await (async () => { const k = await db(); await log(k, "Sito (automatico)", "auto", `nastrini automatici aggiornati: ${d.length} ${d.length === 1 ? "pilota" : "piloti"}`, detOf(d), newsOf(d, "anniversario nel gruppo")); })();
  await announce(d, { kind: "auto" });
  return d.length;
}

/** Sync job: "Membro da" set on the day a member becomes Aggressor, taken away from
 *  cadets (lib/promotion.ts). Logged, so the officers can fix a date by hand. */
export async function rankJob(): Promise<number> {
  if (!(await masterInfo())) return 0;
  const snap = await readSnapshot("discord.members");
  if (!snap) return 0;
  const { fromRoles } = await import("../discord.ts");
  const { parseNickname } = await import("../nickname.ts");
  const { rankSteps } = await import("../promotion.ts");
  const members = JSON.parse(snap.data) as import("../discord.ts").Member[];
  if (!members.length) return 0;
  const ranks: Record<string, string> = Object.fromEntries(members.map((m) => [m.user.id, fromRoles(m.roles).level ?? ""]));
  const prev = parse<Record<string, string> | null>((await readSnapshot(RANKS))?.data, null);
  const k = await db();
  const rows = await k.selectFrom("pilots").select(["key", "discord_id", "since", "name"]).execute();
  const day = today();
  const { steps, hist } = rankSteps(prev, ranks, rows.map((r) => ({ key: r.key, id: r.discord_id, since: r.since })), await rankHist(), day);
  const det: string[] = [], keys: string[] = [];
  if (steps.length) await k.transaction().execute(async (t) => {
    for (const s of steps) {
      const m = members.find((x) => x.user.id === s.id);
      const n = m ? parseNickname(m.nick || m.user.global_name || m.user.username) : null;
      const name = rows.find((r) => r.key === (s.key ?? ""))?.name ?? n?.callsign ?? s.id;
      if (s.kind === "cadet") {
        await t.updateTable("pilots").set({ since: "", updated_at: now() }).where("key", "=", s.key).execute();
        det.push(`${name}: Membro da ${s.was} tolto (cadetto)`);
        keys.push(s.key);
        continue;
      }
      const key = s.key ?? await keyFor(t, s.id, { name, modex: n?.modex ?? null });
      await t.updateTable("pilots").set({ since: s.since, updated_at: now() }).where("key", "=", key).execute();
      det.push(s.why === "new" ? `${name}: Membro da ${s.since} (nuovo Aggressor)` : `${name}: di nuovo Aggressor, Membro da ${s.since} (la prima data; da controllare)`);
      keys.push(key);
    }
    await log(t, "Sito (automatico)", "auto", `membro da aggiornato dai ruoli Discord: ${steps.length} ${steps.length === 1 ? "pilota" : "piloti"}`, det);
  });
  await saveSnapshot(HIST, json(hist));
  await saveSnapshot(RANKS, json(ranks));
  if (keys.length) {
    const d = await recompute(keys);
    await announce(d, { kind: "auto" });
  }
  return steps.length;
}

async function rankHist(): Promise<import("../promotion.ts").RankHist> { return parse((await readSnapshot(HIST))?.data, {}); }

export type RankCheck = { key: string; name: string; since: string; first: string; moves: { at: string; on: boolean }[] };
/** Pilots whose Aggressor role was taken and given back: "Date da controllare". */
export async function rankChecks(): Promise<RankCheck[]> {
  const hist = await rankHist();
  const ids = Object.keys(hist).filter((id) => hist[id].check);
  if (!ids.length) return [];
  const rows = (await (await db()).selectFrom("pilots").select(["key", "name", "since", "discord_id"]).execute());
  return ids.flatMap((id) => {
    const r = rows.find((x) => x.discord_id === id);
    return r ? [{ key: r.key, name: r.name, since: r.since, first: hist[id].first, moves: hist[id].moves }] : [];
  });
}
/** The date was checked (or set by hand): out of "Date da controllare". A new date becomes the first one. */
export async function rankChecked(key: string, since?: string): Promise<void> {
  const r = await (await db()).selectFrom("pilots").select(["discord_id"]).where("key", "=", key).executeTakeFirst();
  const hist = await rankHist(), h = r?.discord_id ? hist[r.discord_id] : undefined;
  if (!h) return;
  h.check = false;
  if (since) h.first = since;
  await saveSnapshot(HIST, json(hist));
}

/** Imports the pilots of the sheet (or of the .xlsx turned into JSON): from now on the database is the reference. */
export async function importPilots(list: SheetPilot[], who: string, source: string): Promise<number> {
  const k = await db();
  const at = now();
  const old = await k.selectFrom("pilots").selectAll().execute();
  const byName = new Map(old.map((r) => [r.name.toLowerCase(), r]));
  const seen = new Set<string>();
  const rows: PilotsTable[] = [];
  list.forEach((p, i) => {
    const o = byName.get(p.name.toLowerCase());
    const did = p.discordId ?? o?.discord_id ?? DISCORD_IDS[p.name.toLowerCase()] ?? null;
    const key = (did ? `d:${did}` : `n:${p.name.toLowerCase()}`).slice(0, 64);
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({ key, pos: i, name: p.name, modex: p.modex ?? "", since: p.since ?? "",
      att_squadron: p.attendance.squadron, att_jatf: p.attendance.jatf, att_food: p.attendance.food,
      awards: json(p.awards.filter((id) => !isAuto(id))), aircraft: p.aircraft?.length ? json(p.aircraft) : o?.aircraft ?? "[]",
      overlays: json(p.overlays ?? []), grounded: p.grounded ? 1 : 0, discord_id: did, city: p.city ?? o?.city ?? null, motto: p.motto ?? o?.motto ?? null,
      source: "master", updated_at: at });
  });
  if (!rows.length) throw new Error("Nessun pilota da importare");
  await k.transaction().execute(async (t) => {
    await t.deleteFrom("pilots").execute();
    for (let i = 0; i < rows.length; i += 100) await t.insertInto("pilots").values(rows.slice(i, i + 100)).execute();
    await t.deleteFrom("att_log").execute();
    const base = rows.flatMap((r) => (["squadron", "jatf", "food"] as Col[]).map((c) => ({ id: newId(), pilot_key: r.key, col: c, delta: Number(r[attCol[c]]), event_id: null, note: `Importate da ${source}`, by_name: who, at })));
    for (let i = 0; i < base.length; i += 200) await t.insertInto("att_log").values(base.slice(i, i + 200)).execute();
    await log(t, who, "import", `importazione da ${source}: ${rows.length} piloti, contatori e nastrini`, [
      `${rows.length} piloti`, "Contatori 527th, JATF e Food copiati",
      "Nastrini dati a mano copiati", "Nastrini automatici ricalcolati da «Membro da» e dai contatori", "Da adesso il riferimento è il database del sito"]);
  });
  await saveSnapshot(MASTER, json({ at, by: who }));
  await saveSnapshot(WORN, json({}));
  await recompute();
  return rows.length;
}

export type Edit = { att?: Partial<Record<Col, number>>; since?: string; manual?: string[]; grounded?: boolean; name?: string; modex?: string; note?: string };
/** A change from the admin panel. Counters changed by hand need a note. */
export async function editPilot(key: string, e: Edit, who: string): Promise<{ ok: boolean; error?: string }> {
  const k = await db();
  const r = await k.selectFrom("pilots").selectAll().where("key", "=", key).executeTakeFirst();
  if (!r) return { ok: false, error: "not-found" };
  const p = toPm(r), det: string[] = [], at = now();
  const set: Partial<PilotsTable> = { updated_at: at };
  const atts: { col: Col; delta: number }[] = [];
  for (const c of ["squadron", "jatf", "food"] as Col[]) {
    const v = e.att?.[c];
    if (v == null || v === p.att[c]) continue;
    atts.push({ col: c, delta: v - p.att[c] });
    (set as Record<string, number>)[attCol[c]] = v;
    det.push(`${COLNAME[c]}: ${p.att[c]} → ${v}`);
  }
  if (atts.length && !e.note?.trim()) return { ok: false, error: "note" };
  if (e.since && e.since !== p.since) { det.push(`Membro da: ${p.since} → ${e.since}`); set.since = e.since; }
  if (e.name && e.name !== p.name) { det.push(`Nome: ${p.name} → ${e.name}`); set.name = e.name; }
  if (e.modex != null && e.modex !== p.modex) { det.push(`Modex: ${p.modex || "—"} → ${e.modex || "—"}`); set.modex = e.modex; }
  if (e.grounded != null && e.grounded !== p.grounded) { det.push(e.grounded ? "messo GROUNDED" : "tolto da GROUNDED"); set.grounded = e.grounded ? 1 : 0; }
  if (e.manual) {
    const want = e.manual.filter((id) => medalDef(id) && !isAuto(id));
    const ov = want.filter((id) => medalDef(id)!.overlay), keep = want.filter((id) => !medalDef(id)!.overlay);
    for (const id of keep.filter((x) => !p.manual.includes(x))) det.push(`assegnato ${medalDef(id)!.name}`);
    for (const id of p.manual.filter((x) => !keep.includes(x))) det.push(`tolto ${medalDef(id)?.name ?? id}`);
    for (const id of ov.filter((x) => !p.overlays.includes(x))) det.push(`assegnato ${medalDef(id)!.name}`);
    for (const id of p.overlays.filter((x) => !ov.includes(x))) det.push(`tolto ${medalDef(id)?.name ?? id}`);
    set.awards = json(keep); set.overlays = json(ov);
  }
  if (!det.length) return { ok: true };
  await k.transaction().execute(async (t) => {
    await t.updateTable("pilots").set(set).where("key", "=", key).execute();
    for (const a of atts) await t.insertInto("att_log").values({ id: newId(), pilot_key: key, col: a.col, delta: a.delta, event_id: null, note: `A mano: ${e.note!.trim().slice(0, 280)}`, by_name: who, at }).execute();
  });
  const d = await recompute([key]);
  await log(k, who, "edit", `ha modificato ${e.name ?? p.name}${e.note ? ` («${e.note.trim().slice(0, 120)}»)` : ""}`, [...det, ...d.flatMap((x) => x.changes.map((c) => `${c.text} (automatico)`))], newsOf(d, "dopo una modifica a mano"));
  await announce(d, { kind: "hand", by: who });
  return { ok: true };
}

/** Pilot row for a member, made on the spot when they are not in the list yet (a new cadet). */
async function keyFor(t: Kysely<Database> | Transaction<Database>, id: string, member?: { name: string; modex?: string | null; joined?: string | null }): Promise<string> {
  const rows = await t.selectFrom("pilots").select(["key", "name", "discord_id", "pos"]).execute();
  const hit = rows.find((r) => r.discord_id === id) ?? rows.find((r) => DISCORD_IDS[r.name.toLowerCase()] === id) ?? (member ? rows.find((r) => r.name.toLowerCase() === member.name.toLowerCase()) : undefined);
  if (hit) { if (!hit.discord_id) await t.updateTable("pilots").set({ discord_id: id }).where("key", "=", hit.key).execute(); return hit.key; }
  const key = `d:${id}`.slice(0, 64);
  await t.insertInto("pilots").values({ key, pos: Math.max(0, ...rows.map((r) => Number(r.pos))) + 1, name: member?.name ?? id, modex: member?.modex && member.modex !== "CDT" ? member.modex : "",
    // No date: a cadet. "Membro da" comes when the Aggressor role does (rankJob).
    since: "", att_squadron: 0, att_jatf: 0, att_food: 0, awards: "[]", aircraft: "[]", overlays: "[]", grounded: 0,
    discord_id: id, city: null, motto: null, source: "master", updated_at: now() }).execute();
  return key;
}

export type Confirm = { event: string; title: string; col: Col; present: { id: string; name: string; modex?: string | null; joined?: string | null; how: string }[]; names: { tac: string; id: string; member: string }[]; ai: string[]; flights: string[] };
/** Confirms the attendance of a mission: +1 to each one present. Confirming again
 *  first takes back the +1 of the last time, so a mission never counts twice. */
export async function confirmEvent(c: Confirm, who: string): Promise<{ count: number; news: number }> {
  const k = await db();
  const at = now();
  const prev = await k.selectFrom("att_log").selectAll().where("event_id", "=", c.event).execute();
  const det: string[] = [];
  const keys: string[] = [];
  await k.transaction().execute(async (t) => {
    for (const r of prev) {
      const col = attCol[r.col as Col]; if (!col) continue;
      const p = await t.selectFrom("pilots").select(["key", col]).where("key", "=", r.pilot_key).executeTakeFirst();
      if (p) await t.updateTable("pilots").set({ [col]: Math.max(0, Number((p as Record<string, unknown>)[col]) - Number(r.delta)) }).where("key", "=", r.pilot_key).execute();
    }
    await t.deleteFrom("att_log").where("event_id", "=", c.event).execute();
    if (prev.length) det.push(`Conferma precedente sostituita (${prev.length} presenze tolte e rimesse)`);
    for (const m of c.present) {
      const key = await keyFor(t, m.id, m);
      if (keys.includes(key)) continue;
      keys.push(key);
      const col = attCol[c.col];
      const p = await t.selectFrom("pilots").select(["name", col]).where("key", "=", key).executeTakeFirstOrThrow();
      const v = Number((p as Record<string, unknown>)[col]);
      await t.updateTable("pilots").set({ [col]: v + 1, updated_at: at }).where("key", "=", key).execute();
      await t.insertInto("att_log").values({ id: newId(), pilot_key: key, col: c.col, delta: 1, event_id: c.event, note: c.title.slice(0, 280), by_name: who, at }).execute();
      det.push(`${p.name}: ${COLNAME[c.col]} ${v} → ${v + 1}${m.how ? ` (${m.how})` : ""}`);
    }
    for (const n of c.names) {
      if (plainName(n.tac, n.member)) continue;
      const old = await t.selectFrom("tacview_names").selectAll().where("name", "=", n.tac).executeTakeFirst();
      const first = !prev.length;
      if (old) await t.updateTable("tacview_names").set({ discord_id: n.id, ignored: 0, uses: Number(old.uses) + (first || old.discord_id !== n.id ? 1 : 0), last_event: c.title.slice(0, 200), by_name: who, updated_at: at }).where("name", "=", n.tac).execute();
      else await t.insertInto("tacview_names").values({ name: n.tac.slice(0, 100), discord_id: n.id, ignored: 0, uses: 1, last_event: c.title.slice(0, 200), by_name: who, updated_at: at }).execute();
      det.push(`Nome Tacview «${n.tac}» → ${n.member}${old && old.discord_id === n.id ? " (già nel database)" : " (salvato nel database)"}`);
    }
    for (const a of c.ai) {
      const old = await t.selectFrom("tacview_names").select("name").where("name", "=", a).executeTakeFirst();
      if (old) await t.updateTable("tacview_names").set({ discord_id: null, ignored: 1, by_name: who, updated_at: at }).where("name", "=", a).execute();
      else await t.insertInto("tacview_names").values({ name: a.slice(0, 100), discord_id: null, ignored: 1, uses: 0, last_event: c.title.slice(0, 200), by_name: who, updated_at: at }).execute();
      det.push(`«${a}» segnato come IA: non verrà più mostrato`);
    }
    det.push(...c.flights);
  });
  const d = await recompute(keys);
  det.push(...detOf(d));
  const news = newsOf(d, `dalle presenze ${COLNAME[c.col]}, ${c.title}`);
  await log(k, who, "confirm", `presenze ${COLNAME[c.col]} confermate per «${c.title}» (${keys.length} piloti)`, det, news, c.event);
  await announce(d, { kind: "event", title: c.title });
  return { count: keys.length, news: news.length };
}

/** Takes back exactly the +1 of a mission. */
export async function undoEvent(event: string, title: string, who: string): Promise<number> {
  const k = await db();
  const prev = await k.selectFrom("att_log").selectAll().where("event_id", "=", event).execute();
  const det: string[] = [];
  await k.transaction().execute(async (t) => {
    for (const r of prev) {
      const col = attCol[r.col as Col]; if (!col) continue;
      const p = await t.selectFrom("pilots").select(["name", col]).where("key", "=", r.pilot_key).executeTakeFirst();
      if (!p) continue;
      const v = Number((p as Record<string, unknown>)[col]);
      await t.updateTable("pilots").set({ [col]: Math.max(0, v - Number(r.delta)) }).where("key", "=", r.pilot_key).execute();
      det.push(`${p.name}: ${COLNAME[r.col as Col]} ${v} → ${Math.max(0, v - Number(r.delta))}`);
    }
    await t.deleteFrom("att_log").where("event_id", "=", event).execute();
  });
  const d = await recompute([...new Set(prev.map((r) => r.pilot_key))]);
  await log(k, who, "undo", `ha annullato la conferma presenze di «${title}» (−1 a ${prev.length} piloti)`, [...det, ...detOf(d)], [], event);
  await announce(d, { kind: "event", title });
  return prev.length;
}

/** Missions taken off «Da confermare» (Tommy 7/12/2026), with who did it. */
export const IGNORED = "pm.ignored";
export type Ignored = Record<string, { title: string; date: string; by: string; at: string }>;
export async function ignoredEvents(): Promise<Ignored> { return parse((await readSnapshot(IGNORED).catch(() => null))?.data, {}); }
export async function ignoreEvent(ev: { id: string; title: string; date: string }, on: boolean, who: string) {
  const all = await ignoredEvents();
  if (on) all[ev.id] = { title: ev.title, date: ev.date, by: who, at: now() }; else delete all[ev.id];
  await saveSnapshot(IGNORED, json(all));
  await log(await db(), who, "edit", on ? `ha ignorato «${ev.title}» nelle missioni da confermare` : `ha ripreso «${ev.title}» tra le missioni da confermare`, [], [], ev.id);
}

export async function confirmedOf(event: string): Promise<{ at: string; by: string; count: number; col: string } | null> {
  const k = await db();
  const r = await k.selectFrom("att_log").selectAll().where("event_id", "=", event).execute();
  return r.length ? { at: r[0].at, by: r[0].by_name ?? "", count: r.length, col: r[0].col } : null;
}

/** How many attendances each mission gave (Registro dei Tacview: «togli anche le presenze»). */
export async function attCounts(): Promise<Map<string, number>> {
  const k = await db();
  const r = await k.selectFrom("att_log").select(["event_id"]).where("event_id", "is not", null).execute();
  const m = new Map<string, number>();
  for (const x of r) if (x.event_id) m.set(x.event_id, (m.get(x.event_id) ?? 0) + 1);
  return m;
}

export async function history(key: string) {
  const k = await db();
  return (await k.selectFrom("att_log").selectAll().where("pilot_key", "=", key).orderBy("at", "desc").limit(300).execute())
    .map((r) => ({ col: r.col, delta: Number(r.delta), event: r.event_id, note: r.note, by: r.by_name, at: r.at }));
}

export async function readLog(limit = 200): Promise<LogRow[]> {
  const k = await db();
  return (await k.selectFrom("pm_log").selectAll().orderBy("at", "desc").limit(limit).execute())
    .map((r) => ({ id: r.id, at: r.at, who: r.who, kind: r.kind, event: r.event_id, text: r.text, det: parse<string[]>(r.det, []) }));
}

export async function unseenNews(): Promise<(News & { log: string; at: string })[]> {
  const k = await db();
  return (await k.selectFrom("pm_log").select(["id", "at", "news"]).where("seen", "=", 0).orderBy("at", "desc").limit(50).execute())
    .flatMap((r) => parse<News[]>(r.news, []).map((n) => ({ ...n, log: r.id, at: r.at })));
}
export async function markSeen() { const k = await db(); await k.updateTable("pm_log").set({ seen: 1 }).where("seen", "=", 0).execute(); }

export type TacName = { name: string; id: string | null; ignored: boolean; uses: number; last: string | null; by: string | null };
export async function tacNames(): Promise<TacName[]> {
  const k = await db();
  return (await k.selectFrom("tacview_names").selectAll().orderBy("updated_at", "desc").execute())
    .map((r) => ({ name: r.name, id: r.discord_id, ignored: Number(r.ignored) === 1, uses: Number(r.uses), last: r.last_event, by: r.by_name }));
}
export async function forgetName(name: string, who: string) {
  const k = await db();
  const r = await k.selectFrom("tacview_names").selectAll().where("name", "=", name).executeTakeFirst();
  if (!r) return;
  await k.deleteFrom("tacview_names").where("name", "=", name).execute();
  await log(k, who, "name", `ha dimenticato il nome Tacview «${name}»`, [Number(r.ignored) ? `«${name}» non è più segnato come IA` : `«${name}» non verrà più proposto per lo stesso pilota`]);
}
