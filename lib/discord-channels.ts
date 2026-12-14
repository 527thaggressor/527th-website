// Where the event announcements go on Discord (Tommy 7/12/2026). An officer adds
// the channels in Pannello admin > Integrazioni by pasting the channel id: the
// site reads the server, the section (category) and the channel name, and checks
// that the bot may write there. Channels of other groups' servers (e.g. the
// Flying Donkeys) work the same once their admin has invited our bot. The
// editor ticks one or more in Crea evento > Pubblica; DISCORD_EVENTS_CHANNEL_ID
// is always on the list and is the default unless another one is marked.

import { CADET_ROLE } from "./notam-text.ts";

const API = "https://discord.com/api/v10";

export type DChannel = {
  id: string; guild: string; guildName: string; category?: string; categoryName?: string; name: string;
  /** Ticked by default in Crea evento. */
  def: boolean;
  /** The bot may see the channel, write and send embeds. */
  ok: boolean; missing?: string[];
  /** From DISCORD_EVENTS_CHANNEL_ID: always there, can't be removed. */
  env?: boolean;
  /** The bot announces new medals here (Tommy 8/12/2026, the «medagliere» channel). */
  medals?: boolean;
  /** The bot announces the NOTAM of Pubblicazioni here (Tommy 14/12/2026): one channel only. */
  pubs?: boolean;
  /** The Cadetti role can see the channel (a warning on the card and when sending a NOTAM). */
  cadets?: boolean;
  /** The bot may open a thread under its announcement (Create Public Threads); unknown for channels added before 7/12. */
  threads?: boolean;
};

// ——— pure helpers (tested) ———

export const P = { ADMIN: 1n << 3n, VIEW: 1n << 10n, SEND: 1n << 11n, EMBED: 1n << 14n, HISTORY: 1n << 16n, THREADS: 1n << 35n } as const;
type Overwrite = { id: string; type: 0 | 1; allow: string; deny: string };

/** Discord's permission rules: @everyone + roles, then channel overwrites (@everyone, roles, member). */
export function channelPerms(o: { guild: string; everyone: string; roles: { id: string; permissions: string }[]; memberRoles: string[]; member: string; overwrites: Overwrite[] }): bigint {
  const role = (id: string) => BigInt(o.roles.find((r) => r.id === id)?.permissions ?? "0");
  let p = role(o.everyone);
  for (const r of o.memberRoles) p |= role(r);
  if (p & P.ADMIN) return ~0n;
  const ow = (id: string, type: 0 | 1) => o.overwrites.find((x) => x.id === id && x.type === type);
  const ev = ow(o.guild, 0);
  if (ev) p = (p & ~BigInt(ev.deny)) | BigInt(ev.allow);
  let allow = 0n, deny = 0n;
  for (const r of o.memberRoles) { const x = ow(r, 0); if (x) { allow |= BigInt(x.allow); deny |= BigInt(x.deny); } }
  p = (p & ~deny) | allow;
  const me = ow(o.member, 1);
  if (me) p = (p & ~BigInt(me.deny)) | BigInt(me.allow);
  return p;
}
export function missingPerms(p: bigint): string[] {
  const need: [bigint, string][] = [[P.VIEW, "View Channel"], [P.SEND, "Send Messages"], [P.EMBED, "Embed Links"], [P.HISTORY, "Read Message History"]];
  return need.filter(([b]) => !(p & b)).map(([, n]) => n);
}

/** The channels an event goes to: the ones it names that still exist, else the defaults. */
export function targetsOf(chosen: string[] | undefined, list: Pick<DChannel, "id" | "def">[]): string[] {
  const known = (chosen ?? []).filter((c) => list.some((x) => x.id === c));
  if (known.length) return [...new Set(known)];
  const def = list.filter((x) => x.def).map((x) => x.id);
  return def.length ? def : list.slice(0, 1).map((x) => x.id);
}

/** The channels events can go to: the «Medagliere» ones are only for the medals (Tommy 8/12/2026),
 *  the «Pubblicazioni» one only for the NOTAM (14/12/2026). */
export const eventChannels = <C extends Pick<DChannel, "medals" | "pubs">>(list: C[]) => list.filter((c) => !c.medals && !c.pubs);
export const eventServers = <S extends { channels: Pick<DChannel, "medals" | "pubs">[] }>(gs: S[]) =>
  gs.map((g) => ({ ...g, channels: eventChannels(g.channels) })).filter((g) => g.channels.length) as S[];

/** Servers first ours (the env channel's), then by name; inside, by section and channel. */
export function grouped(list: DChannel[]): { guild: string; guildName: string; channels: DChannel[] }[] {
  const home = list.find((x) => x.env)?.guild;
  const gs = [...new Set(list.map((x) => x.guild))].sort((a, b) => (a === home ? -1 : b === home ? 1 : (list.find((x) => x.guild === a)!.guildName).localeCompare(list.find((x) => x.guild === b)!.guildName)));
  return gs.map((g) => ({
    guild: g, guildName: list.find((x) => x.guild === g)!.guildName,
    channels: list.filter((x) => x.guild === g).sort((a, b) => (a.categoryName ?? "").localeCompare(b.categoryName ?? "") || a.name.localeCompare(b.name)),
  }));
}
export const channelLabel = (c: Pick<DChannel, "categoryName" | "name">) => `${c.categoryName ? `${c.categoryName} › ` : ""}#${c.name}`;

// ——— Discord ———

async function get<T>(path: string): Promise<T | null> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;
  try {
    const r = await fetch(`${API}${path}`, { headers: { Authorization: `Bot ${token}` }, cache: "no-store", signal: AbortSignal.timeout(8_000) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch { return null; }
}

let botId: string | null = null;
/** Reads server, section and name of a channel and whether the bot can post there. null: the bot can't see it. */
export async function resolveChannel(id: string): Promise<Omit<DChannel, "def"> | null> {
  if (!/^\d{15,21}$/.test(id)) return null;
  type Ch = { id: string; type: number; name: string; guild_id?: string; parent_id?: string | null; permission_overwrites?: Overwrite[] };
  const ch = await get<Ch>(`/channels/${id}`);
  if (!ch?.guild_id || ![0, 5].includes(ch.type)) return null;   // text or announcement channel of a server
  botId ??= (await get<{ id: string }>("/users/@me"))?.id ?? null;
  const [guild, cat, member] = await Promise.all([
    get<{ id: string; name: string; roles: { id: string; permissions: string }[] }>(`/guilds/${ch.guild_id}`),
    ch.parent_id ? get<Ch>(`/channels/${ch.parent_id}`) : Promise.resolve(null),
    botId ? get<{ roles: string[] }>(`/guilds/${ch.guild_id}/members/${botId}`) : Promise.resolve(null),
  ]);
  if (!guild) return null;
  // The section's overwrites count only when the channel is synced with it (it then has the same list).
  const perms = member && botId
    ? channelPerms({ guild: guild.id, everyone: guild.id, roles: guild.roles, memberRoles: member.roles, member: botId, overwrites: ch.permission_overwrites ?? [] })
    : null;
  const missing = perms === null ? ["?"] : missingPerms(perms);
  // Whether the cadets see it: @everyone + the Cadetti role, with the channel's overwrites.
  const cadets = guild.roles.some((r) => r.id === CADET_ROLE)
    ? !!(channelPerms({ guild: guild.id, everyone: guild.id, roles: guild.roles, memberRoles: [CADET_ROLE], member: "-", overwrites: ch.permission_overwrites ?? [] }) & P.VIEW)
    : undefined;
  return { id: ch.id, cadets, guild: guild.id, guildName: guild.name, category: cat?.id, categoryName: cat?.name, name: ch.name, ok: !missing.length, missing: missing.length ? missing : undefined, threads: perms === null ? undefined : !!(perms & P.THREADS) };
}

// ——— list (event_items: event "-", kind "dchan", ref = channel id) ———

type Stored = Omit<DChannel, "env">;
let envCache: { at: number; v: Omit<DChannel, "def"> | null } | null = null;

/** Every channel the editors may pick, the env one first. Quiet (only the env one, unnamed) without the database. */
export async function listChannels(): Promise<DChannel[]> {
  const env = process.env.DISCORD_EVENTS_CHANNEL_ID;
  let stored: Stored[] = [];
  if (process.env.DATABASE_URL) {
    try { stored = (await (await import("./db/items.ts")).items<Stored>("-", ["dchan"])).map((i) => i.data); } catch { /* table down */ }
  }
  const out: DChannel[] = stored.filter((c) => c.id !== env);
  if (env) {
    const mine = stored.find((c) => c.id === env);
    if (!envCache || Date.now() - envCache.at > 600_000) envCache = { at: Date.now(), v: await resolveChannel(env) };
    const r = envCache.v;
    out.unshift({ ...(r ?? { id: env, guild: process.env.DISCORD_GUILD_ID ?? "", guildName: "Discord", name: env, ok: false }), env: true, def: mine ? mine.def : !stored.some((c) => c.def), medals: mine?.medals, pubs: mine?.pubs });
  }
  return out;
}

export async function addChannel(id: string): Promise<{ ok: true; channel: DChannel } | { ok: false; error: "bad-id" | "not-visible" | "db" }> {
  if (!/^\d{15,21}$/.test(id)) return { ok: false, error: "bad-id" };
  const r = await resolveChannel(id);
  if (!r) return { ok: false, error: "not-visible" };
  if (!process.env.DATABASE_URL) return { ok: false, error: "db" };
  const m = await import("./db/items.ts");
  const old = (await m.items<Stored>("-", ["dchan"])).find((i) => i.ref === id);
  const ch: Stored = { ...r, def: old?.data.def ?? false, medals: old?.data.medals, pubs: old?.data.pubs };
  if (old) await m.updateItem(old.id, ch); else await m.addItem("-", "dchan", null, ch, id);
  if (id === process.env.DISCORD_EVENTS_CHANNEL_ID) envCache = null;
  return { ok: true, channel: ch };
}

/** Marks a channel as ticked by default (or not). The env channel is stored too, to remember the choice. */
export async function setDefault(id: string, def: boolean) {
  const m = await import("./db/items.ts");
  const old = (await m.items<Stored>("-", ["dchan"])).find((i) => i.ref === id);
  if (old) return m.updateItem(old.id, { ...old.data, def });
  if (id === process.env.DISCORD_EVENTS_CHANNEL_ID) {
    const r = await resolveChannel(id);
    if (r) await m.addItem("-", "dchan", null, { ...r, def }, id);
  }
}

/** Marks a channel as the one for the medal announcements (or not). */
export async function setMedals(id: string, medals: boolean) {
  const m = await import("./db/items.ts");
  const old = (await m.items<Stored>("-", ["dchan"])).find((i) => i.ref === id);
  if (old) return m.updateItem(old.id, { ...old.data, medals });
  if (id === process.env.DISCORD_EVENTS_CHANNEL_ID) {
    const r = await resolveChannel(id);
    if (r) await m.addItem("-", "dchan", null, { ...r, def: !(await listChannels()).some((c) => c.def && !c.env), medals }, id);
  }
}

/** Marks the channel of the Pubblicazioni NOTAM: only one, so marking it unmarks the others. */
export async function setPubs(id: string, pubs: boolean) {
  const m = await import("./db/items.ts");
  const all = await m.items<Stored>("-", ["dchan"]);
  if (pubs) for (const o of all) if (o.ref !== id && o.data.pubs) await m.updateItem(o.id, { ...o.data, pubs: false });
  const old = all.find((i) => i.ref === id);
  if (old) return m.updateItem(old.id, { ...old.data, pubs });
  if (id === process.env.DISCORD_EVENTS_CHANNEL_ID) {
    const r = await resolveChannel(id);
    if (r) await m.addItem("-", "dchan", null, { ...r, def: !(await listChannels()).some((c) => c.def && !c.env), pubs }, id);
  }
}

export async function removeChannel(id: string) {
  if (id === process.env.DISCORD_EVENTS_CHANNEL_ID) return;
  await (await import("./db/items.ts")).deleteItems("-", ["dchan"], undefined, id);
}
