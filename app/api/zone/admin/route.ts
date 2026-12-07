import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { guildMembers, fromRoles, avatarUrl } from "@/lib/discord";
import { parseNickname } from "@/lib/nickname";
import { SECTIONS } from "@/lib/module-matrix";
import { matrixRows } from "@/lib/modules-store";
import { permissions, isSuper, superAdmins } from "@/lib/permissions";
import { joinsByYear, levels, sectionStats } from "@/lib/squad-stats";
import { ADMIN } from "@/lib/hangar";
import { canLab } from "@/lib/lab/access";
import { readLastSeen } from "@/lib/db/last-seen";

export const dynamic = "force-dynamic";
// Admin panel data (Zona Aggressors > Pannello admin): officers only, never in the page HTML.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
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
  const [matrix, perms, seen] = await Promise.all([matrixRows().catch(() => []), permissions().catch(() => ({})), readLastSeen().catch(() => ({} as Record<string, string>))]);
  for (const m of squad) m.lastSeen = seen[m.id] ?? null;
  return NextResponse.json({
    bot: members.length > 0,
    joins: joinsByYear(members), levels: levels(members), sections: sectionStats(SECTIONS, matrix), pilots: matrix.length,
    members: squad, perms, matrix, superAdmin: isSuper(s.id), supers: superAdmins(), lab: canLab(s.id),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
