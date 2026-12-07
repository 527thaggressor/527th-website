// The Presenze sheet copied into the database. Until the import from the admin
// panel (Presenze e medaglie) each sync replaces the rows that came from the sheet;
// after it the rows are "master" and the sheet is no longer read (lib/db/presenze.ts).
import type { SheetPilot } from "../awards.ts";
import { db, now, json, parse } from "./index.ts";
import type { PilotsTable } from "./types.ts";
import { awardsFor } from "../attendance.ts";

const keyOf = (p: SheetPilot) => (p.discordId ? `d:${p.discordId}` : `n:${p.name.toLowerCase()}`).slice(0, 64);

export function toRow(p: SheetPilot, pos: number, at = now()): PilotsTable {
  return {
    key: keyOf(p), pos, name: p.name, modex: p.modex ?? "", since: p.since ?? "",
    att_squadron: p.attendance.squadron, att_jatf: p.attendance.jatf, att_food: p.attendance.food,
    awards: json(p.awards), aircraft: json(p.aircraft), overlays: json(p.overlays), grounded: p.grounded ? 1 : 0,
    discord_id: p.discordId ?? null, city: p.city ?? null, motto: p.motto ?? null, source: "sheet", updated_at: at,
  };
}

export function fromRow(r: PilotsTable): SheetPilot {
  const att = { squadron: Number(r.att_squadron), jatf: Number(r.att_jatf), food: Number(r.att_food) };
  // Database as the reference (7/12/2026): only the hand-given ribbons are stored,
  // the ones of the sheet formulas are computed here.
  const awards = r.source === "master" ? awardsFor(parse<string[]>(r.awards, []), r.since, att) : parse<string[]>(r.awards, []);
  return {
    name: r.name, modex: r.modex, since: r.since,
    attendance: att,
    awards, aircraft: parse<string[]>(r.aircraft, []), overlays: parse<string[]>(r.overlays, []),
    grounded: Number(r.grounded) === 1,
    ...(r.discord_id ? { discordId: r.discord_id } : {}), ...(r.city ? { city: r.city } : {}), ...(r.motto ? { motto: r.motto } : {}),
  };
}

export async function readPilots(): Promise<SheetPilot[]> {
  const k = await db();
  return (await k.selectFrom("pilots").selectAll().orderBy("pos").execute()).map(fromRow);
}

/** Replaces the sheet rows in one transaction; returns how many were written. */
export async function replaceSheetPilots(pilots: SheetPilot[]): Promise<number> {
  const at = now();
  const seen = new Set<string>();
  const rows = pilots.map((p, i) => toRow(p, i, at)).filter((r) => !seen.has(r.key) && !!seen.add(r.key));
  const k = await db();
  await k.transaction().execute(async (t) => {
    const admin = new Set((await t.selectFrom("pilots").select("key").where("source", "=", "admin").execute()).map((r) => r.key));
    await t.deleteFrom("pilots").where("source", "=", "sheet").execute();
    const fresh = rows.filter((r) => !admin.has(r.key));
    for (let i = 0; i < fresh.length; i += 100) await t.insertInto("pilots").values(fresh.slice(i, i + 100)).execute();
  });
  return rows.length;
}
