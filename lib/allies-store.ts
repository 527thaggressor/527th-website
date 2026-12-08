// Storage of the allied groups (event_items: event "-", kind "allies", one item with the
// whole ordered list) and the checks that need Discord. See lib/allies.ts.
import { unstable_cache, revalidateTag } from "next/cache";
import { ordered, groupsOf, type Ally, type AllyEvent } from "./allies.ts";
import type { Member } from "./discord.ts";

export const ALLIES_TAG = "allies";
const API = "https://discord.com/api/v10";

async function read(): Promise<Ally[]> {
  if (!process.env.DATABASE_URL) return ordered([]);
  try {
    const it = (await (await import("./db/items.ts")).items<{ list: Ally[] }>("-", ["allies"]))[0];
    return ordered(it?.data.list ?? []);
  } catch { return ordered([]); }
}
/** Every group in the admins' order (the generic "Alleati" last). Cached two minutes; a save refreshes. */
export const allies = unstable_cache(read, ["allies"], { revalidate: 120, tags: [ALLIES_TAG] });

export async function saveAllies(list: Ally[]) {
  const m = await import("./db/items.ts");
  const old = (await m.items("-", ["allies"]))[0];
  const data = { list: ordered(list) };
  if (old) await m.updateItem(old.id, data); else await m.addItem("-", "allies", null, data);
  revalidateTag(ALLIES_TAG);
}

/** Roles of everyone in our server, from the copy the sync saves every 10 minutes. */
async function rolesRead(): Promise<Record<string, string[]>> {
  if (!process.env.DATABASE_URL) return {};
  const s = await (await import("./db/snapshots.ts")).readSnapshot("discord.members");
  if (!s) return {};
  return Object.fromEntries((JSON.parse(s.data) as Member[]).map((m) => [m.user.id, m.roles ?? []]));
}
const rolesCached = unstable_cache(rolesRead, ["discord-roles"], { revalidate: 120, tags: ["discord-members"] });
/** Roles of one person in our server ([] when unknown). */
export async function homeRoles(id: string): Promise<string[]> {
  try { return (await rolesCached())[id] ?? []; } catch { return []; }
}
/** Everyone in our server with a role (for the referents' picker and the group's guests). */
export async function membersWith(role: string): Promise<{ id: string; name: string }[]> {
  if (!process.env.DATABASE_URL) return [];
  const s = await (await import("./db/snapshots.ts")).readSnapshot("discord.members").catch(() => null);
  if (!s) return [];
  const { nameOf } = await import("./departures.ts");
  return (JSON.parse(s.data) as Member[]).filter((m) => m.roles?.includes(role)).map((m) => ({ id: m.user.id, name: nameOf(m) })).sort((a, b) => a.name.localeCompare(b.name));
}

/** Names of some people, from the members snapshot (who isn't there keeps the id out). */
export async function namesOf(ids: string[]): Promise<{ id: string; name: string }[]> {
  if (!ids.length || !process.env.DATABASE_URL) return [];
  const s = await (await import("./db/snapshots.ts")).readSnapshot("discord.members").catch(() => null);
  if (!s) return [];
  const { nameOf } = await import("./departures.ts");
  const all = JSON.parse(s.data) as Member[];
  return ids.flatMap((id) => { const m = all.find((x) => x.user.id === id); return m ? [{ id, name: nameOf(m) }] : []; });
}

/** The group someone belongs to through THEIR server (our bot there, their role), or undefined.
 *  `fresh` for the sign-in; otherwise Discord's answer is kept 10 minutes. */
export async function viaTheirServer(id: string, list?: Ally[], fresh = false): Promise<Ally | undefined> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return undefined;
  for (const a of list ?? (await allies())) {
    if (!a.guild || !a.guildRole) continue;
    try {
      const r = await fetch(`${API}/guilds/${a.guild}/members/${id}`, { headers: { Authorization: `Bot ${token}` }, signal: AbortSignal.timeout(6_000), ...(fresh ? { cache: "no-store" } : { next: { revalidate: 600 } }) } as RequestInit);
      if (r.ok && ((await r.json()) as { roles?: string[] }).roles?.includes(a.guildRole)) return a;
    } catch { /* their server unreachable: try the next */ }
  }
  return undefined;
}

/** The roles that count for the events (ours + the group they came in through) and their groups. */
export async function whoIs(s: { id: string; via?: string }) {
  const [list, roles] = await Promise.all([allies(), homeRoles(s.id)]);
  const all = s.via && !roles.includes(s.via) ? [...roles, s.via] : roles;
  return { roles: all, groups: groupsOf(list, all), list };
}

// ——— their events (sync job "allies.events") ———

/** Reads the last 50 messages of every group's feed channel. Kept in the snapshot "allies.events". */
export async function pullAllyEvents(): Promise<{ events: AllyEvent[]; errors: string[] }> {
  const token = process.env.DISCORD_BOT_TOKEN;
  const { parseFeed } = await import("./allies.ts");
  const events: AllyEvent[] = [], errors: string[] = [];
  if (!token) return { events, errors: ["no-token"] };
  for (const a of await read()) {
    if (!a.feed) continue;
    try {
      const r = await fetch(`${API}/channels/${a.feed}/messages?limit=50`, { headers: { Authorization: `Bot ${token}` }, cache: "no-store", signal: AbortSignal.timeout(8_000) });
      if (!r.ok) { errors.push(`${a.name}: ${r.status}`); continue; }
      events.push(...parseFeed(await r.json(), a.role, a.guild ?? "@me"));
    } catch { errors.push(`${a.name}: rete`); }
  }
  return { events, errors };
}
async function eventsRead(): Promise<AllyEvent[]> {
  if (!process.env.DATABASE_URL) return [];
  const s = await (await import("./db/snapshots.ts")).readSnapshot("allies.events").catch(() => null);
  return s ? (JSON.parse(s.data) as AllyEvent[]) : [];
}
/** Their events from the last read (every 10 minutes). */
export const allyEvents = unstable_cache(eventsRead, ["ally-events"], { revalidate: 300, tags: [ALLIES_TAG] });

/** Their upcoming events as calendar items (Operazioni list/calendar, like JATF: a click opens their link). */
export async function upcomingAllyEvents(now = Date.now()): Promise<import("./ics.ts").ExternalEvent[]> {
  const [evs, list] = await Promise.all([allyEvents().catch(() => [] as AllyEvent[]), allies().catch(() => [] as Ally[])]);
  return evs
    .filter((e) => Date.parse(e.end ?? e.start) + 3 * 3600_000 > now)
    .map((e) => ({ id: `ally-${e.id}`, title: e.title, org: list.find((a) => a.role === e.ally)?.name ?? "Alleati", date: e.start, url: e.url }));
}
