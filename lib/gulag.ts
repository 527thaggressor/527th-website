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
export async function syncGulag(): Promise<number> {
  const guild = process.env.DISCORD_GUILD_ID;
  if (!process.env.DISCORD_BOT_TOKEN || !guild) return 0;
  const { readSnapshot, saveSnapshot } = await import("./db/snapshots.ts");
  const m = await readSnapshot("discord.members");
  if (!m) return 0;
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
  await saveSnapshot(SNAP, JSON.stringify(state));
  if (fail.length) throw new Error(`Non ho potuto togliere il ruolo Gulag (serve "Gestisci ruoli" e il ruolo del bot sopra "Presto nel gulag"): ${fail.join(", ")}`);
  return Object.keys(state).length;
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
}, ["gulag"], { revalidate: 600, tags: [GULAG_TAG, "flight-stats"] });
