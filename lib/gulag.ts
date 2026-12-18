// The Gulag on the site (see lib/gulag-core.ts): the sync job that follows the
// Discord role and releases after the set days, and the readers the pages use.
// State in the "snapshots" table under "gulag": { discordId: { since } }.
import { unstable_cache } from "next/cache";
import { GULAG_ROLE, TOUCHDOWN_CHANNEL, GULAG_DAYS, arrestsFrom, nextState, due, releaseAt, type GulagState, type Msg } from "./gulag-core.ts";
import type { Member } from "./discord.ts";

export const GULAG_TAG = "gulag";
const API = "https://discord.com/api/v10";
const SNAP = "gulag";

async function call(path: string, method = "GET"): Promise<Response | null> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;
  try { return await fetch(`${API}${path}`, { method, headers: { Authorization: `Bot ${token}` }, cache: "no-store", signal: AbortSignal.timeout(10_000) }); }
  catch { return null; }
}

/** MEE6's announcements in #touchdown-zone: reads back up to 1000 messages, only when someone new is in. */
async function arrests(ids: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  let before = "";
  for (let i = 0; i < 10 && ids.some((id) => !out[id]); i++) {
    const r = await call(`/channels/${TOUCHDOWN_CHANNEL}/messages?limit=100${before}`);
    if (!r?.ok) break;
    const msgs = (await r.json()) as (Msg & { id: string })[];
    if (!msgs.length) break;
    for (const [id, at] of Object.entries(arrestsFrom(msgs))) if (!out[id] || out[id] < at) out[id] = at;
    before = `&before=${msgs[msgs.length - 1].id}`;
  }
  return out;
}

async function days(): Promise<number> {
  try {
    const { readParams } = await import("./db/flight-stats.ts");
    const v = (await readParams()).values.gulagDays;
    const n = Array.isArray(v) ? v[0] : v;
    return typeof n === "number" && n > 0 ? n : GULAG_DAYS;
  } catch { return GULAG_DAYS; }
}

/** Sync job: who has the role, since when, and the release of who has served their time. */
export async function syncGulag(): Promise<{ rows: number; changed: boolean }> {
  const guild = process.env.DISCORD_GUILD_ID;
  if (!process.env.DISCORD_BOT_TOKEN || !guild) return { rows: 0, changed: false };
  const { readSnapshot, saveSnapshot } = await import("./db/snapshots.ts");
  const m = await readSnapshot("discord.members");
  if (!m) return { rows: 0, changed: false };
  const jailed = (JSON.parse(m.data) as Member[]).filter((x) => x.roles?.includes(GULAG_ROLE)).map((x) => x.user.id);
  const prevSnap = await readSnapshot(SNAP);
  const prev = prevSnap ? (JSON.parse(prevSnap.data) as GulagState) : {};
  const nowIso = new Date().toISOString();
  const fresh = jailed.filter((id) => !prev[id]);
  let state = nextState(prev, jailed, fresh.length ? await arrests(fresh) : {}, nowIso);
  const fail: string[] = [];
  for (const id of due(state, await days(), nowIso)) {
    const r = await call(`/guilds/${guild}/members/${id}/roles/${GULAG_ROLE}`, "DELETE");
    if (r && (r.ok || r.status === 404)) { const { [id]: _gone, ...rest } = state; state = rest; }
    else fail.push(`${id}: ${r ? r.status : "rete"}`);
  }
  const text = JSON.stringify(state), changed = text !== (prevSnap?.data ?? "{}");
  if (changed) await saveSnapshot(SNAP, text);
  if (fail.length) throw new Error(`Non ho potuto togliere il ruolo Gulag (serve "Gestisci ruoli" e il ruolo del bot sopra "Presto nel gulag"): ${fail.join(", ")}`);
  return { rows: Object.keys(state).length, changed };
}

/** Who is in now, with the release time: { discordId: { since, until } }. Empty without the database. */
export const gulag = unstable_cache(async (): Promise<Record<string, { since: string; until: string }>> => {
  if (!process.env.DATABASE_URL) return {};
  try {
    const s = await (await import("./db/snapshots.ts")).readSnapshot(SNAP);
    if (!s) return {};
    const d = await days();
    return Object.fromEntries(Object.entries(JSON.parse(s.data) as GulagState).map(([id, v]) => [id, { since: v.since, until: releaseAt(v.since, d) }]));
  } catch { return {}; }
}, ["gulag"], { revalidate: 3600, tags: [GULAG_TAG, "flight-stats"] });

/** Release on request (Tommy 17/12/2026): when someone opens the site and a sentence is over, the
 *  bot takes the role away then (no sync every few minutes). Tried at most every 10 minutes per server. */
let tried = 0;
export async function releaseIfDue(): Promise<void> {
  if (Date.now() - tried < 600_000) return;
  const g = await gulag().catch(() => ({} as Record<string, { until: string }>));
  if (!Object.values(g).some((x) => Date.parse(x.until) <= Date.now())) return;
  tried = Date.now();
  await (await import("./sync.ts")).runSync(["discord.gulag"]).catch(() => null);
}

// ── Pannello admin › Gulag (Tommy, 10/12/2026): officers and warrants put in, let out and
// correct the arrest date by hand. The role goes through the site's bot (MEE6 announces it
// as when it is given on Discord); the state is written at once, so the sync keeps the date.

export type GulagMember = { id: string; name: string; avatar?: string; since?: string; until?: string };

async function readState(): Promise<GulagState> {
  const { readSnapshot } = await import("./db/snapshots.ts");
  const s = await readSnapshot(SNAP);
  return s ? (JSON.parse(s.data) as GulagState) : {};
}
async function writeState(s: GulagState) {
  await (await import("./db/snapshots.ts")).saveSnapshot(SNAP, JSON.stringify(s));
  try { (await import("next/cache")).revalidateTag(GULAG_TAG); } catch { /* outside a request */ }
}

/** The detainees (with dates) and everyone on the server, for the panel. */
export async function gulagAdmin(): Promise<{ jailed: GulagMember[]; members: GulagMember[]; days: number }> {
  const guild = process.env.DISCORD_GUILD_ID ?? "";
  const { readSnapshot } = await import("./db/snapshots.ts");
  const { avatarUrl } = await import("./discord.ts");
  const m = await readSnapshot("discord.members");
  const all = m ? (JSON.parse(m.data) as Member[]).filter((x) => !(x.user as { bot?: boolean }).bot) : [];
  const members = all.map((x) => ({ id: x.user.id, name: x.nick || x.user.global_name || x.user.username, avatar: avatarUrl(x, guild, 64) }))
    .sort((a, b) => a.name.localeCompare(b.name, "it", { sensitivity: "base" }));
  const state = await readState();
  const d = await days();
  const byId = new Map(members.map((x) => [x.id, x]));
  const jailed = Object.entries(state).map(([id, v]) => ({ ...(byId.get(id) ?? { id, name: id }), since: v.since, until: releaseAt(v.since, d) }))
    .sort((a, b) => a.since.localeCompare(b.since));
  return { jailed, members, days: d };
}

async function role(id: string, method: "PUT" | "DELETE", reason: string): Promise<string | null> {
  const guild = process.env.DISCORD_GUILD_ID;
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!guild || !token) return "Bot Discord non collegato";
  try {
    const r = await fetch(`${API}/guilds/${guild}/members/${id}/roles/${GULAG_ROLE}`, { method, headers: { Authorization: `Bot ${token}`, "X-Audit-Log-Reason": encodeURIComponent(reason).slice(0, 500) }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (r.ok || (method === "DELETE" && r.status === 404)) return null;
    return r.status === 403 ? "Al bot del sito manca \"Gestisci ruoli\" o il suo ruolo non è sopra \"Presto nel gulag\"" : `Discord ha risposto ${r.status}`;
  } catch { return "Discord non risponde"; }
}

/** Puts a member in (the role, then the date: now or the one given). */
export async function jail(id: string, since: string, by: string): Promise<string | null> {
  const e = await role(id, "PUT", `Gulag dal sito (${by})`);
  if (e) return e;
  await writeState({ ...(await readState()), [id]: { since } });
  return null;
}
/** Lets a member out before the time. */
export async function free(id: string, by: string): Promise<string | null> {
  const e = await role(id, "DELETE", `Liberato dal sito (${by})`);
  if (e) return e;
  const { [id]: _gone, ...rest } = await readState();
  await writeState(rest);
  return null;
}
/** Corrects the arrest date (the release follows from it). */
export async function setSince(id: string, since: string): Promise<string | null> {
  const s = await readState();
  if (!s[id]) return "Non è nel Gulag";
  await writeState({ ...s, [id]: { since } });
  return null;
}
