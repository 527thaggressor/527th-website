import { guildMembers, fromRoles, type Member } from "../discord.ts";
import { parseNickname } from "../nickname.ts";
import { now, probe, type Connector } from "./types.ts";

export type DiscordMember = { id: string; callsign: string; modex: string | null; level: string | null; quals: string[]; avatar: string | null; joined: string | null };

export const toMember = (m: Member): DiscordMember => {
  const n = parseNickname(m.nick || m.user.global_name || m.user.username);
  const r = fromRoles(m.roles);
  return { id: m.user.id, callsign: n.callsign, modex: n.modex ?? null, level: r.level ?? null, quals: r.quals, avatar: m.avatar ?? m.user.avatar, joined: m.joined_at ?? null };
};

// Squadron Discord server, read with the bot (REST only): levels from roles,
// Expert qualifications, nicknames (modex + callsign), avatars.
export const discord: Connector<DiscordMember> = {
  id: "discord", label: "Discord (bot)", kind: "data", env: ["DISCORD_BOT_TOKEN", "DISCORD_GUILD_ID"],
  fallback: "Senza bot restano i dati del foglio, senza avatar né ruoli",
  en: { label: "Discord (bot)", fallback: "Without the bot the sheet data stays, with no avatars or roles" }, table: "snapshots (discord)",
  async pull() {
    const { members } = await guildMembers();
    return { records: members.map(toMember), live: members.length > 0, at: now(), error: members.length ? undefined : "nessun membro letto" };
  },
  check: () => probe(async () => {
    const token = process.env.DISCORD_BOT_TOKEN, guild = process.env.DISCORD_GUILD_ID;
    if (!token || !guild) throw new Error("variabili mancanti");
    const r = await fetch(`https://discord.com/api/v10/guilds/${guild}?with_counts=true`, { headers: { Authorization: `Bot ${token}` }, cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const g = (await r.json()) as { name?: string; approximate_member_count?: number };
    return `${g.name ?? "server"}, ${g.approximate_member_count ?? "?"} membri`;
  }),
};
