// Squadron charts for the Zona Aggressors (idea from the earlier PHP members
// portal's "Grafici" page). Only totals leave here, never who owns what:
// the per-pilot module table stays behind /api/zone/modules.
import type { Member } from "./discord.ts";
import { fromRoles } from "./discord.ts";
import type { MatrixRow, Section } from "./module-matrix.ts";

export type YearRow = { year: number; joined: number; total: number };
/** Squadron members (with a level role) by the year they joined the Discord server. */
export function joinsByYear(members: Member[]): YearRow[] {
  const years = members.filter((m) => fromRoles(m.roles).level && m.joined_at).map((m) => new Date(m.joined_at!).getUTCFullYear()).filter((y) => y > 2000);
  if (!years.length) return [];
  const out: YearRow[] = [];
  let total = 0;
  for (let y = Math.min(...years); y <= Math.max(...years); y++) {
    const joined = years.filter((x) => x === y).length;
    total += joined;
    out.push({ year: y, joined, total });
  }
  return out;
}

/** How many members per level (officer, warrant, aggressor, cadet). */
export function levels(members: Member[]): Record<string, number> {
  const out: Record<string, number> = { officer: 0, warrant: 0, aggressor: 0, cadet: 0 };
  for (const m of members) { const l = fromRoles(m.roles).level; if (l) out[l]++; }
  return out;
}

export type SectionStats = { id: string; it: string; en: string; owned: number; avg: number; top: { name: string; owners: number }[] };
/** Per module category: total modules owned, average per pilot, the modules by number of owners. */
export function sectionStats(sections: Section[], rows: MatrixRow[]): SectionStats[] {
  return sections.map((s) => {
    const top = s.cols.map((name) => ({ name, owners: rows.filter((r) => r.has.includes(name)).length })).filter((x) => x.owners > 0).sort((a, b) => b.owners - a.owners || a.name.localeCompare(b.name));
    const owned = top.reduce((n, x) => n + x.owners, 0);
    return { id: s.id, it: s.it, en: s.en, owned, avg: rows.length ? Math.round((owned / rows.length) * 10) / 10 : 0, top };
  });
}
