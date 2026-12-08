// Allied groups (Tommy 8/12/2026, thread "Progettare la cooperazione con altri gruppi").
// A group is known by its role in our Discord server (the same id the events already use
// in "Chi partecipa"). For each one the admins decide, in Pannello admin > Gruppi alleati:
// - who gets in as a guest: the role in our server, and/or a role in THEIR server (our bot
//   must be there: a referent adds it from "Il mio gruppo");
// - the referents: trusted guests who manage the group's side (bot, channels) and may be
//   collaborators of joint events;
// - where their own bot posts their events (one channel of their server): we show them in
//   our calendar with a link to their event, like the JATF ones;
// - the order: someone with several groups shows the first one; "Alleati" (generic) is last.
// Pure helpers only: storage in lib/allies-store.ts.

export type Ally = {
  /** Role id in our server: the group's identity (also used by events in "Chi partecipa"). */
  role: string;
  name: string;
  short: string;
  color?: string;
  /** Their Discord server and the role that makes someone a guest here (needs our bot there). */
  guild?: string;
  guildRole?: string;
  /** Discord ids of the referents, with the name they had when picked (they may not be in our server). */
  referents: string[];
  names?: Record<string, string>;
  /** Channel of their server where their bot posts their events (read by our bot). */
  feed?: string;
  /** The generic "Alleati" role: always last, no events of its own. */
  generic?: boolean;
};

/** The groups there were before this section (lib/dcs.ts PARTICIPANT_ROLES): the starting list. */
export const ALLIES_ROLE = "978796436630159360";
export const DEFAULT_ALLIES: Ally[] = [
  { role: "1067424482890891344", name: "Flying Donkeys", short: "FD", color: "#3fbf6a", referents: [] },
  { role: "1245443080304463935", name: "10° Stormo Phoenix", short: "10°", color: "#4f8dff", referents: [] },
  { role: ALLIES_ROLE, name: "Alleati", short: "ALL", color: "#3fbf6a", referents: [], generic: true },
];

/** Stored groups in their order, the defaults that were never saved after them, the generic one always last. */
export function ordered(stored: Ally[]): Ally[] {
  const seen = new Set(stored.map((a) => a.role));
  const all = [...stored, ...DEFAULT_ALLIES.filter((d) => !seen.has(d.role))];
  return [...all.filter((a) => !a.generic && a.role !== ALLIES_ROLE), ...all.filter((a) => a.generic || a.role === ALLIES_ROLE).map((a) => ({ ...a, generic: true }))];
}

/** The groups of someone: from their roles in our server, plus the one they signed in through (their server). */
export function groupsOf(allies: Ally[], roles: string[] = [], via?: string): Ally[] {
  return allies.filter((a) => roles.includes(a.role) || a.role === via);
}
/** The group shown for someone with several: the first in the admins' order (the generic one last). */
export const mainGroup = (allies: Ally[], roles: string[] = [], via?: string): Ally | undefined => groupsOf(allies, roles, via)[0];

/** Roles that count for the events: the real ones plus the group they came in through. */
export const effectiveRoles = (roles: string[] = [], via?: string) => (via && !roles.includes(via) ? [...roles, via] : roles);

export const isReferent = (allies: Ally[], id: string) => allies.filter((a) => a.referents.includes(id));

/** Short code for links and the calendar (?gruppo=fd): letters and digits of the short name. */
export const slugOf = (a: Pick<Ally, "short" | "role">) => a.short.toLowerCase().replace(/[^a-z0-9]+/g, "") || a.role;

const ID = /^\d{15,21}$/;
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\x00-\x1f]/g, "").trim().slice(0, n) : "");
const optId = (v: unknown) => { const s = clip(v, 25); return ID.test(s) ? s : undefined; };

/** Cleans what the admin panel sends. null when the role id is not valid. */
export function cleanAlly(v: unknown): Ally | null {
  const o = (v ?? {}) as Record<string, unknown>;
  const role = clip(o.role, 25);
  if (!ID.test(role)) return null;
  const name = clip(o.name, 60), short = clip(o.short, 8);
  if (!name) return null;
  const color = /^#[0-9a-f]{6}$/i.test(String(o.color ?? "")) ? String(o.color) : undefined;
  const referents = Array.isArray(o.referents) ? [...new Set(o.referents.map((x) => clip(x, 25)).filter((x) => ID.test(x)))].slice(0, 20) : [];
  const n = (o.names ?? {}) as Record<string, unknown>;
  const names = Object.fromEntries(referents.flatMap((r) => (clip(n[r], 40) ? [[r, clip(n[r], 40)]] : [])));
  return { role, name, short: short || name.slice(0, 3).toUpperCase(), color, guild: optId(o.guild), guildRole: optId(o.guildRole), referents, names, feed: optId(o.feed), generic: role === ALLIES_ROLE || undefined };
}

// ——— seats kept for one group (Tommy 8/12: "per chi è il posto") ———

/** Who a seat is for: undefined = everyone invited, "527" = the squadron, else a group's role id. */
export type SeatFor = string | undefined;
export const SQUAD = "527";
const SQUAD_LEVELS = ["officer", "warrant", "aggressor", "cadet"];

/** May this person take a seat kept for `f`? */
export function fitsSeat(f: SeatFor, who: { level?: string; roles?: string[] }): boolean {
  if (!f) return true;
  if (f === SQUAD) return !!who.level && SQUAD_LEVELS.includes(who.level);
  return !!who.roles?.includes(f);
}
/** Label of a kept seat: "527th", the group's name, or "" when it is for everyone. */
export function seatForLabel(f: SeatFor, allies: Pick<Ally, "role" | "name">[]): string {
  if (!f) return "";
  if (f === SQUAD) return "527th";
  return allies.find((a) => a.role === f)?.name ?? "";
}

// ——— their events, read from the channel where their bot posts them ———

export type AllyEvent = { id: string; ally: string; title: string; start: string; end?: string; url: string };
type Embed = { title?: string; url?: string; description?: string; timestamp?: string; fields?: { name: string; value: string }[] };
type Msg = { id: string; channel_id: string; content?: string; timestamp: string; embeds?: Embed[] };

/** First Discord timestamp (<t:1765000000:F>) in a text, as ISO. */
function stamp(text: string): { start?: string; end?: string } {
  const all = [...text.matchAll(/<t:(\d{9,11})(?::[a-zA-Z])?>/g)].map((m) => new Date(Number(m[1]) * 1000).toISOString());
  return { start: all[0], end: all[1] };
}
/** The events in the last messages of their channel: a title and a date (Discord timestamp) are needed.
 *  The link is the embed's (DKS, Apollo…), else the first link in the text, else the message itself. */
export function parseFeed(msgs: Msg[], ally: string, guild: string): AllyEvent[] {
  const out: AllyEvent[] = [];
  for (const m of msgs) {
    const e = m.embeds?.[0];
    const text = [m.content ?? "", e?.title ?? "", e?.description ?? "", ...(e?.fields ?? []).flatMap((f) => [f.name, f.value])].join("\n");
    const { start, end } = stamp(text);
    const title = (e?.title ?? (m.content ?? "").split("\n")[0] ?? "").replace(/<[^>]+>/g, "").replace(/https?:\/\/\S+/g, "").replace(/[*_`~#]/g, "").replace(/\s+/g, " ").trim().slice(0, 120);
    if (!start || !title) continue;
    const link = e?.url ?? (m.content ?? "").match(/https?:\/\/\S+/)?.[0] ?? `https://discord.com/channels/${guild}/${m.channel_id}/${m.id}`;
    out.push({ id: `${ally}:${m.id}`, ally, title, start, end, url: link });
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

/** The bot invite link for a group's server: read channels and history, write, embed links, threads. */
export function botInvite(appId: string): string {
  const perms = (1n << 10n) | (1n << 11n) | (1n << 14n) | (1n << 16n) | (1n << 35n) | (1n << 38n);
  return `https://discord.com/oauth2/authorize?client_id=${appId}&scope=bot%20applications.commands&permissions=${perms}`;
}
