import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { guildMembers, fromRoles, avatarUrl } from "@/lib/discord";
import { parseNickname } from "@/lib/nickname";
import { SECTIONS, MATRIX } from "@/lib/module-matrix";
import { joinsByYear, levels, sectionStats } from "@/lib/squad-stats";
import { ADMIN } from "@/lib/hangar";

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
    return [{ id: m.user.id, name: n.callsign, modex: n.modex ?? null, level: r.level, quals: r.quals, joined: m.joined_at ?? null, avatar: avatarUrl(m, guild, 64) ?? null }];
  });
  const rank = ["officer", "warrant", "aggressor", "cadet"];
  squad.sort((a, b) => rank.indexOf(a.level) - rank.indexOf(b.level) || a.name.localeCompare(b.name));
  return NextResponse.json({
    bot: members.length > 0,
    joins: joinsByYear(members), levels: levels(members), sections: sectionStats(SECTIONS, MATRIX), pilots: MATRIX.length,
    members: squad,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
