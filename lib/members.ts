// Who is in the squadron right now, from the copy of the Discord member list
// that the sync saves every 2 hours, or at once with "Aggiorna da Discord" (Tommy, 6/12 and
// 17/12/2026). A role given or taken away on Discord counts on the site from then, also for members
// already signed in: their cookie keeps the level of the sign-in, so every
// request checks it again here.
import { unstable_cache } from "next/cache";
import type { Member } from "./discord.ts";
import { levelOf, nameOf } from "./departures.ts";
import { fromRoles } from "./discord.ts";
export { levelOf, nameOf, departures, type Departure } from "./departures.ts";

export const MEMBERS_TAG = "discord-members";

/** One member of our server, only what the pages need (the full copy is 160 KB). */
export type LiteMember = { id: string; nick: string; name: string; roles: string[]; level?: string; squad?: string };

/** The members copy, read once and shared by every page (Supabase egress, Tommy 17/12/2026).
 *  Kept until the sync saves a different copy (it refreshes MEMBERS_TAG only then); a day at most. */
async function liteRead(): Promise<LiteMember[] | null> {
  if (!process.env.DATABASE_URL) return null;
  const s = await (await import("./db/snapshots.ts")).readSnapshot("discord.members");
  if (!s) return null;
  return (JSON.parse(s.data) as Member[]).map((m) => ({ id: m.user.id, nick: m.nick || m.user.global_name || m.user.username, name: nameOf(m), roles: m.roles ?? [], level: levelOf(m), squad: fromRoles(m.roles).level }));
}
const liteCached = unstable_cache(liteRead, ["discord-members-lite"], { revalidate: 86400, tags: [MEMBERS_TAG] });

/** When the saved copy was written: a few bytes, the only Vercel cache read of a normal request
 *  (Runtime Cache Reads, Tommy 17/12/2026: every 8 KB read counts, the list is several). */
async function versionRead(): Promise<string> {
  if (!process.env.DATABASE_URL) return "";
  const k = await (await import("./db/index.ts")).db();
  return (await k.selectFrom("snapshots").select("fetched_at").where("source", "=", "discord.members").executeTakeFirst())?.fetched_at ?? "";
}
const version = unstable_cache(versionRead, ["discord-members-v"], { revalidate: 86400, tags: [MEMBERS_TAG] });

// Each server keeps the list in memory and checks the version at most once a minute: the
// list is read again (from the Vercel cache, else Supabase) only when the sync saved a new one.
const CHECK_MS = 60_000;
let mem: { v: string; at: number; list: LiteMember[] | null } | null = null;
let loading: Promise<LiteMember[] | null> | null = null;
async function load(): Promise<LiteMember[] | null> {
  const v = await version();
  if (mem && mem.v === v) { mem.at = Date.now(); return mem.list; }
  const list = await liteCached();
  mem = { v, at: Date.now(), list };
  return list;
}
export async function membersLite(): Promise<LiteMember[] | null> {
  if (mem && Date.now() - mem.at < CHECK_MS) return mem.list;
  loading ??= load().finally(() => { loading = null; });
  return loading;
}
/** After "Aggiorna da Discord" or a sync on this server: read the new list at the next request. */
export function forgetMembers() { mem = null; }

/** id → level, from the last saved copy; null when there is no copy (no database, first run). */
async function cached(): Promise<Record<string, string> | null> {
  const all = await membersLite();
  return all ? Object.fromEntries(all.flatMap((m) => (m.level ? [[m.id, m.level]] : []))) : null;
}

/** id → Discord level of everyone with one now (null when unknown). */
export async function currentLevels(): Promise<Record<string, string> | null> {
  try { return await cached(); } catch { return null; }
}

/** The Discord level of a member now: a string, "" if they have none any more,
 *  or undefined when it can't be known (then the level of the sign-in stays). */
export async function discordLevel(id: string): Promise<string | undefined> {
  try {
    const all = await cached();
    return all ? all[id] ?? "" : undefined;
  } catch { return undefined; }   // database down: keep what the cookie says
}

