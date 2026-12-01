// Real Discord avatars for the roster, read with the squadron's own bot.
// Needs DISCORD_BOT_TOKEN (secret, env only) and DISCORD_GUILD_ID, and the bot
// must have the "Server Members" privileged intent. REST only: the site never
// connects to the gateway, so the bot keeps doing its other jobs undisturbed.
import { parseNickname } from "./nickname.ts";

export type Member = { user: { id: string; username: string; global_name?: string | null; avatar: string | null }; nick?: string | null; avatar?: string | null; roles?: string[]; joined_at?: string };

// Squadron roles on the server (ids are stable even if a role is renamed).
export const LEVEL_ROLES: Record<string, "officer" | "warrant" | "aggressor" | "cadet"> = {
  "978784437670137946": "officer", "1329315575322775552": "warrant", "978783760608804894": "aggressor", "978788184618061904": "cadet",
};
export const QUAL_ROLES: Record<string, "navy-expert" | "airforce-expert" | "helo-expert" | "a2a-expert" | "a2g-expert"> = {
  "985487322713817121": "navy-expert", "985487368268169216": "airforce-expert", "985487434588504074": "helo-expert",
  "990284124365402172": "a2a-expert", "990284158528000030": "a2g-expert",
};
/** Guests from allied groups: they may sign in to join the events opened to them. */
export const GUEST_ROLES = ["978796436630159360", "1067424482890891344", "1245443080304463935"];
const RANK = ["officer", "warrant", "aggressor", "cadet"] as const;
/** Level and Expert qualifications from a member's roles (highest level wins). */
export function fromRoles(roles: string[] = []) {
  const levels = roles.flatMap((r) => (LEVEL_ROLES[r] ? [LEVEL_ROLES[r]] : []));
  const level = RANK.find((l) => levels.includes(l));
  const quals = roles.flatMap((r) => (QUAL_ROLES[r] ? [QUAL_ROLES[r]] : []));
  return { level, quals };
}

/** Avatar URL: the server avatar if set, else the account avatar, else none. */
export function avatarUrl(m: Member, guild: string, size = 256): string | undefined {
  if (m.avatar) return `https://cdn.discordapp.com/guilds/${guild}/users/${m.user.id}/avatars/${m.avatar}.webp?size=${size}`;
  if (m.user.avatar) return `https://cdn.discordapp.com/avatars/${m.user.id}/${m.user.avatar}.webp?size=${size}`;
  return undefined;
}

/** Avatar lookups from the server nicknames ("141 | {527th} ienatom"): by modex
 *  first, since the callsign in Discord often differs from the medals sheet
 *  (e.g. "iena er beduino" vs "ienatom"), then by callsign (lower case). */
export function memberIndex(members: Member[]) {
  const byModex = new Map<string, Member>(), byCallsign = new Map<string, Member>();
  for (const m of members) {
    const { callsign, modex } = parseNickname(m.nick || m.user.global_name || m.user.username);
    if (modex && modex !== "CDT") byModex.set(modex, m);
    if (callsign) byCallsign.set(callsign.toLowerCase(), m);
  }
  return (modex: string | null | undefined, callsign: string) =>
    (modex && modex !== "CDT" ? byModex.get(modex) : undefined) ?? byCallsign.get(callsign.toLowerCase());
}

export function avatarIndex(members: Member[], guild: string) {
  const byModex = new Map<string, string>(), byCallsign = new Map<string, string>();
  for (const m of members) {
    const url = avatarUrl(m, guild);
    if (!url) continue;
    const { callsign, modex } = parseNickname(m.nick || m.user.global_name || m.user.username);
    if (modex && modex !== "CDT") byModex.set(modex, url);
    if (callsign) byCallsign.set(callsign.toLowerCase(), url);
  }
  return {
    byModex, byCallsign,
    find: (modex: string | null | undefined, callsign: string) =>
      (modex && modex !== "CDT" ? byModex.get(modex) : undefined) ?? byCallsign.get(callsign.toLowerCase()),
  };
}

/** Callsign (lower case) → avatar. */
export const avatarsByCallsign = (members: Member[], guild: string) => avatarIndex(members, guild).byCallsign;

/** Members of the squadron server; empty when the bot is not configured or Discord fails. */
/** Last copy saved by the sync (lib/sync.ts), when the database is set up. */
async function savedMembers(): Promise<Member[]> {
  if (!process.env.DATABASE_URL) return [];
  try {
    const s = await (await import("./db/snapshots.ts")).readSnapshot("discord.members");
    return s ? (JSON.parse(s.data) as Member[]) : [];
  } catch { return []; }
}

export async function guildMembers(opts: { live?: boolean } = {}): Promise<{ guild: string; members: Member[] }> {
  const token = process.env.DISCORD_BOT_TOKEN, guild = process.env.DISCORD_GUILD_ID;
  if (!token || !guild) return { guild: "", members: [] };
  try {
    const r = await fetch(`https://discord.com/api/v10/guilds/${guild}/members?limit=1000`, {
      headers: { Authorization: `Bot ${token}` },
      ...(opts.live ? { cache: "no-store" } : { next: { revalidate: 3600 } }),
    } as RequestInit);
    if (r.ok) {
      const members = (await r.json()) as Member[];
      if (members.length || opts.live) return { guild, members };
    }
  } catch { /* Discord down: use the saved copy */ }
  return { guild, members: opts.live ? [] : await savedMembers() };
}
