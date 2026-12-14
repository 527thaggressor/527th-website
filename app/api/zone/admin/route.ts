import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { guildMembers, fromRoles, avatarUrl } from "@/lib/discord";
import { parseNickname } from "@/lib/nickname";
import { SECTIONS } from "@/lib/module-matrix";
import { matrixRows } from "@/lib/modules-store";
import { permissions, isSuper, superAdmins } from "@/lib/permissions";
import { joinsByYear, levels, sectionStats } from "@/lib/squad-stats";
import { canPanel } from "@/lib/admin-rights";
import { canLab } from "@/lib/lab/access";
import { readLastSeen, readVisits, type Visits } from "@/lib/db/last-seen";
import { readRejects, signupCounts, type Reject } from "@/lib/db/rejects";
import { guestsOf } from "@/lib/access";
import { levelOf, nameOf } from "@/lib/members";

export const dynamic = "force-dynamic";
// Admin panel data (Zona Aggressors > Pannello admin): officers and warrants (8/12/2026), never in the page HTML.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !canPanel(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { guild, members } = await guildMembers();
  const squad = members.flatMap((m) => {
    const r = fromRoles(m.roles);
    if (!r.level) return [];
    const n = parseNickname(m.nick || m.user.global_name || m.user.username);
    return [{ id: m.user.id, name: n.callsign, modex: n.modex ?? null, level: r.level, quals: r.quals, joined: m.joined_at ?? null, lastSeen: null as string | null, avatar: avatarUrl(m, guild, 64) ?? null }];
  });
  const rank = ["officer", "warrant", "aggressor", "cadet"];
  squad.sort((a, b) => rank.indexOf(a.level) - rank.indexOf(b.level) || a.name.localeCompare(b.name));
  // Ticks and hand-made levels from the database (empty until it answers).
  const [matrix, perms, seen, visits, rejects, signups] = await Promise.all([
    matrixRows().catch(() => []), permissions().catch(() => ({} as Awaited<ReturnType<typeof permissions>>)), readLastSeen().catch(() => ({} as Record<string, string>)),
    readVisits().catch(() => ({} as Record<string, Visits>)), readRejects().catch(() => [] as Reject[]), signupCounts().catch(() => ({} as Record<string, number>)),
  ]);
  // A squadron level set by hand to someone without the Discord role (Tommy 14/12/2026: Joker, an
  // ally made cadet on the site) puts him in the squadron list; before he was in no list at all.
  const inSquad = new Set(squad.map((m) => m.id));
  for (const m of members) {
    const lv = perms[m.user.id]?.level;
    if (inSquad.has(m.user.id) || !lv || !rank.includes(lv) || perms[m.user.id]?.blocked) continue;
    const n = parseNickname(m.nick || m.user.global_name || m.user.username);
    squad.push({ id: m.user.id, name: n.callsign, modex: n.modex ?? null, level: lv as (typeof squad)[number]["level"], quals: [], joined: m.joined_at ?? null, lastSeen: null, avatar: avatarUrl(m, guild, 64) ?? null });
  }
  squad.sort((a, b) => rank.indexOf(a.level) - rank.indexOf(b.level) || a.name.localeCompare(b.name));
  for (const m of squad) m.lastSeen = seen[m.id] ?? null;
  // Membri e accessi (8/12/2026): guests only if they really used the site.
  const access = (id: string) => ({ lastSeen: seen[id] ?? null, first: visits[id]?.first ?? null, days: visits[id]?.days ?? 0, events: signups[id] ?? 0 });
  // Groups in the order of Gruppi alleati (dragged by the officers), with their names.
  const ally = await import("@/lib/allies-store").then((x) => x.allies()).catch(() => []);
  const groupNames = Object.fromEntries(ally.map((g) => [g.role, g.name]));
  const guests = guestsOf(members, perms, (m) => avatarUrl(m, guild, 64) ?? null, ally.length ? ally.map((g) => g.role) : undefined).filter((g) => seen[g.id] || visits[g.id]).map((g) => ({ ...g, ...access(g.id) }));
  const byId = new Map(members.map((m) => [m.user.id, m]));
  const blocked = Object.entries(perms).filter(([, p]) => p.blocked).map(([id, p]) => {
    const m = byId.get(id);
    return { id, name: m ? nameOf(m) : id, avatar: m ? avatarUrl(m, guild, 64) ?? null : null, level: levelOf(m) ?? null, note: p.note, ...access(id) };
  });
  // Refused sign-ins, unless the person has a level now (role given or guest by hand).
  const refused = rejects.filter((r) => !levelOf(byId.get(r.id)) && !perms[r.id]).map((r) => ({ ...r, inServer: r.inServer && byId.has(r.id) }));
  const used = new Set([...Object.keys(seen), ...Object.keys(visits)]);
  const month = Date.now() - 30 * 864e5;
  const counts = { used: used.size, active: Object.values(seen).filter((at) => Date.parse(at) >= month).length };
  return NextResponse.json({
    bot: members.length > 0,
    joins: joinsByYear(members), levels: levels(members), sections: sectionStats(SECTIONS, matrix), pilots: matrix.length,
    members: squad.map((m) => ({ ...m, ...access(m.id) })), guests, groupNames, blocked, rejects: refused, counts, perms, matrix, superAdmin: isSuper(s.id), supers: superAdmins(), lab: canLab(s.id),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
