import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import type { Ally } from "@/lib/allies";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };
const SITE = process.env.SITE_URL ?? "https://527th.it";
const API = "https://discord.com/api/v10";

// "Il mio gruppo" (Tommy 8/12/2026): the page of an allied group's referents. They add our bot
// to their server, give the ids of the channels where our announcements go (the site checks the
// bot's permissions there) and of the channel where their own bot posts their events, and the
// role that makes someone of theirs a guest here. Officers see it for every group.
// Officers reach any group, but only by naming it (?role=, or the role of a POST): the page
// "Il mio gruppo" lists only the groups someone is a referent of (Tommy 8/12: an officer who
// isn't in a group manages it from Pannello admin › Gruppi alleati).
async function mine(req: NextRequest, role?: string) {
  const s = await readSession(req);
  if (!s) return null;
  const { allies } = await import("@/lib/allies-store");
  const list = await allies();
  const officer = s.level === "officer";
  return { s, list, groups: list.filter((a) => !a.generic && (a.referents.includes(s.id) || (officer && !!role && a.role === role))) };
}

let appId: string | null = null;
async function botApp(): Promise<string | null> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (appId || !token) return appId;
  const r = await fetch(`${API}/oauth2/applications/@me`, { headers: { Authorization: `Bot ${token}` }, cache: "no-store" }).catch(() => null);
  appId = r?.ok ? ((await r.json()) as { id: string }).id : null;
  return appId;
}
async function botIn(guild?: string): Promise<{ name: string } | null> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!guild || !token) return null;
  const r = await fetch(`${API}/guilds/${guild}`, { headers: { Authorization: `Bot ${token}` }, cache: "no-store", signal: AbortSignal.timeout(6_000) }).catch(() => null);
  return r?.ok ? { name: ((await r.json()) as { name: string }).name } : null;
}

export async function GET(req: NextRequest) {
  const m = await mine(req, req.nextUrl.searchParams.get("role") ?? undefined);
  if (!m || !m.groups.length) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const [{ listChannels, resolveChannel }, { membersWith }, { slugOf, botInvite }] = await Promise.all([import("@/lib/discord-channels"), import("@/lib/allies-store"), import("@/lib/allies")]);
  const channels = await listChannels();
  const app = await botApp();
  const groups = await Promise.all(m.groups.map(async (a) => ({
    role: a.role, name: a.name, short: a.short, guild: a.guild ?? null, guildRole: a.guildRole ?? null,
    server: await botIn(a.guild),
    channels: channels.filter((c) => a.guild && c.guild === a.guild && !c.env),
    feed: a.feed ? { id: a.feed, info: await resolveChannel(a.feed) } : null,
    calendar: `${SITE.replace(/^https?:/, "webcal:")}/calendario.ics?gruppo=${slugOf(a)}`,
    guests: await membersWith(a.role),
    referents: a.referents.map((id) => ({ id, name: a.names?.[id] ?? id })),
  })));
  return NextResponse.json({ groups, invite: app ? botInvite(app) : null }, { headers: NO_STORE });
}

// { role, act: "channel" | "unchannel" | "feed" | "guildRole", id }
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { role?: unknown; act?: unknown; id?: unknown };
  const m = await mine(req, typeof b.role === "string" ? b.role : undefined);
  if (!m) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const a = m.groups.find((g) => g.role === b.role);
  if (!a) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = typeof b.id === "string" ? b.id.trim() : "";
  const dc = await import("@/lib/discord-channels");
  const { saveAllies } = await import("@/lib/allies-store");
  const save = (p: Partial<Ally>) => saveAllies(m.list.map((x) => (x.role === a.role ? { ...x, ...p } : x)));
  switch (b.act) {
    case "channel": {
      const r = await dc.resolveChannel(id);
      if (!r) return NextResponse.json({ error: "not-visible" }, { status: 400 });
      if (a.guild && r.guild !== a.guild) return NextResponse.json({ error: "other-server" }, { status: 400 });
      if (r.guild === process.env.DISCORD_GUILD_ID) return NextResponse.json({ error: "other-server" }, { status: 400 });
      const added = await dc.addChannel(id);
      if (!a.guild) await save({ guild: r.guild });
      return NextResponse.json(added, { status: added.ok ? 200 : 400, headers: NO_STORE });
    }
    case "unchannel": {
      const c = (await dc.listChannels()).find((x) => x.id === id);
      if (!c || c.guild !== a.guild || c.env) return NextResponse.json({ error: "bad" }, { status: 400 });
      await dc.removeChannel(id);
      return NextResponse.json({ ok: true }, { headers: NO_STORE });
    }
    case "feed": {
      if (!id) { await save({ feed: undefined }); return NextResponse.json({ ok: true }, { headers: NO_STORE }); }
      const r = await dc.resolveChannel(id);
      if (!r) return NextResponse.json({ error: "not-visible" }, { status: 400 });
      if (a.guild && r.guild !== a.guild) return NextResponse.json({ error: "other-server" }, { status: 400 });
      // Only reading is needed here: see the channel and its history.
      const missing = (r.missing ?? []).filter((x) => x === "View Channel" || x === "Read Message History" || x === "?");
      await save({ feed: id, ...(a.guild ? {} : { guild: r.guild }) });
      return NextResponse.json({ ok: true, channel: { ...r, ok: !missing.length, missing } }, { headers: NO_STORE });
    }
    case "guildRole": {
      if (id && !/^\d{15,21}$/.test(id)) return NextResponse.json({ error: "bad-id" }, { status: 400 });
      await save({ guildRole: id || undefined });
      return NextResponse.json({ ok: true }, { headers: NO_STORE });
    }
  }
  return NextResponse.json({ error: "bad" }, { status: 400 });
}
