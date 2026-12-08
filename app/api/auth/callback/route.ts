import { NextResponse, type NextRequest } from "next/server";
import { sign, COOKIE } from "@/lib/session";
import { fromRoles, GUEST_ROLES, avatarUrl, type Member } from "@/lib/discord";
import { parseNickname } from "@/lib/nickname";
import { pilots } from "@/lib/data";
import { applyPermissions } from "@/lib/permissions";
import { noteReject, clearReject } from "@/lib/db/rejects";

// Discord sends the user back here. Only members of the squadron server with a
// squadron role (Officer, Warrant Officer, Aggressor, Cadetto) get a session.
export async function GET(req: NextRequest) {
  const { DISCORD_CLIENT_ID: id, DISCORD_CLIENT_SECRET: secret, DISCORD_BOT_TOKEN: bot, DISCORD_GUILD_ID: guild, AUTH_SECRET: key } = process.env;
  const fail = (why: string) => NextResponse.redirect(new URL(`/?login=${why}`, req.nextUrl.origin));
  if (!id || !secret || !bot || !guild || !key) return fail("config");
  let saved: { state?: string; back?: string } = {};
  try { saved = JSON.parse(req.cookies.get("527th_oauth")?.value ?? "{}"); } catch {}
  const code = req.nextUrl.searchParams.get("code");
  if (!code || !saved.state || saved.state !== req.nextUrl.searchParams.get("state")) return fail("state");
  const tok = await fetch("https://discord.com/api/v10/oauth2/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: "authorization_code", code, redirect_uri: `${req.nextUrl.origin}/api/auth/callback` }),
  });
  if (!tok.ok) return fail("discord");
  const { access_token } = (await tok.json()) as { access_token: string };
  const me = await fetch("https://discord.com/api/v10/users/@me", { headers: { Authorization: `Bearer ${access_token}` } });
  if (!me.ok) return fail("discord");
  const user = (await me.json()) as Member["user"];
  // Roles and server nickname, read with the squadron bot.
  const mr = await fetch(`https://discord.com/api/v10/guilds/${guild}/members/${user.id}`, { headers: { Authorization: `Bot ${bot}` } });
  // Not in our server: a guest of an allied group may come in through their own (Tommy 8/12).
  const plain = user.global_name || user.username;
  const member: Member = mr.ok ? ((await mr.json()) as Member) : { user, roles: [] };
  const { allies, viaTheirServer } = await import("@/lib/allies-store");
  const groups = await allies().catch(() => []);
  // Squadron members by level; allied groups sign in as guests, for events only.
  let discordLevel = fromRoles(member.roles).level ?? (member.roles?.some((r) => GUEST_ROLES.includes(r) || groups.some((a) => a.role === r)) ? "guest" : undefined);
  let via: string | undefined;
  if (!discordLevel) { via = (await viaTheirServer(user.id, groups, true))?.role; if (via) discordLevel = "guest"; }
  // Neither in our Discord nor in an allied one: noted for Pannello admin > Membri e accessi > Respinti (8/12/2026).
  if (!mr.ok && !via) { if (mr.status === 404) await noteReject(user.id, plain, false); return fail("member"); }
  // A level set by hand in the admin panel wins; a blocked member doesn't get in.
  const over = await applyPermissions({ id: user.id, name: "", level: discordLevel ?? "", exp: 0 });
  if (!over) return fail("blocked");
  const level = over.level || undefined;
  if (!level) { await noteReject(user.id, parseNickname(member.nick || plain).callsign || plain, true); return fail("member"); }
  await clearReject(user.id);
  // Signed in under the squadron callsign (from the sheet) even if the Discord name differs.
  const nick = parseNickname(member.nick || user.global_name || user.username);
  const known = level === "guest" ? undefined : (await pilots().catch(() => [])).find((p) => p.discordId === user.id);
  const name = known?.callsign ?? nick.callsign, modex = known?.modex ?? nick.modex ?? undefined;
  const res = NextResponse.redirect(new URL(saved.back ?? "/", req.nextUrl.origin));
  res.cookies.set(COOKIE, sign({ id: user.id, name, modex, avatar: avatarUrl(member, guild, 128), level, ...(via ? { via } : {}), iat: Date.now(), exp: Date.now() + 30 * 864e5 }, key), { httpOnly: true, secure: true, sameSite: "lax", maxAge: 30 * 86400, path: "/" });
  res.cookies.delete("527th_oauth");
  return res;
}
