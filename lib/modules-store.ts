// The module table for the pages and the API: ticks from the database, names and
// modex from the roster (sheet + Discord). Cached; a save refreshes it at once.
import { unstable_cache, revalidateTag } from "next/cache";
import { dbReady } from "./db/index.ts";
import { ALL_MODULES, type MatrixRow } from "./module-matrix.ts";
import { pilots } from "./data.ts";
import { DISCORD_IDS } from "./pilot-ids.ts";
import { currentLevels } from "./members.ts";
import { permissions } from "./permissions.ts";

export const MODULES_TAG = "modules";
async function read(): Promise<Record<string, string[]>> {
  if (!dbReady()) return {};
  return (await import("./db/modules.ts")).readChecks();
}
export const moduleChecks = unstable_cache(read, ["module-checks"], { revalidate: 3600, tags: [MODULES_TAG] });


/** The pilot's real Discord id: from Discord, else from the sheet/known list (never a stand-in id). */
const realId = (p: { discordId?: string; callsign: string }) => (p.discordId && /^\d{5,25}$/.test(p.discordId) ? p.discordId : DISCORD_IDS[p.callsign.toLowerCase()]);

/** Modules one pilot owns (public pages use only the WWII yes/no from it). */
export async function modulesOf(p: { discordId?: string; callsign: string }): Promise<string[]> {
  const id = realId(p);
  if (!id) return [];
  try { return (await moduleChecks())[id] ?? []; } catch { return []; }
}

/** One row per pilot who has ticked something, in roster order. */
// Only squadron members (Tommy, 6/12/2026): who loses the Aggressor or Cadet role
// leaves the table within 10 minutes (Discord copy of the sync); the ticks stay in
// the database until deleted in Pannello admin > Gestione dati.
const SQUADRON = ["officer", "warrant", "aggressor", "cadet"];
export async function matrixRows(): Promise<MatrixRow[]> {
  const [checks, list, levels, perms] = await Promise.all([moduleChecks(), pilots(), currentLevels(), permissions().catch(() => ({} as Awaited<ReturnType<typeof permissions>>))]);
  const inSquadron = (id: string) => !levels || SQUADRON.includes(perms[id]?.level ?? levels[id] ?? "");
  return list.flatMap((p) => {
    const id = realId(p);
    return id && checks[id]?.length && inSquadron(id) ? [{ id, name: p.callsign, modex: p.modex ?? "", has: checks[id] }] : [];
  });
}

export const cleanModules = (m: unknown): string[] | null =>
  Array.isArray(m) ? [...new Set(m.filter((x): x is string => typeof x === "string" && ALL_MODULES.includes(x)))] : null;

export async function saveModules(id: string, modules: string[], by: string | null) {
  await (await import("./db/modules.ts")).writeChecks(id, modules, by);
  revalidateTag(MODULES_TAG);
}

/** Recovery (Tommy, 6/12/2026): copies "527th Moduli.xlsx" from Drive into the database.
 *  The site and its database are the reference; the Excel file stays as a backup. By
 *  default only pilots with nothing saved on the site; with all = true, everyone. */
export async function importFromDrive(all = false): Promise<{ imported: string[]; skipped: string[] }> {
  const [{ driveReady, driveDownload }, { readXlsx }, sheet, dbm] = await Promise.all([
    import("./gdrive.ts"), import("./xlsx.ts"), import("./module-sheet.ts"), import("./db/modules.ts"),
  ]);
  if (!driveReady()) throw new Error("drive");
  const buf = await driveDownload(sheet.MODULES_FILE_ID());
  if (!buf) throw new Error("Foglio moduli non leggibile: condividi \"527th Moduli.xlsx\" con l'account di servizio (lettore)");
  const rows = sheet.parseModuleSheet(readXlsx(buf));
  const [list, sources] = await Promise.all([pilots(), dbm.checkSources()]);
  const lc = (s: string) => s.toLowerCase().trim();
  const imported: string[] = [], skipped: string[] = [];
  for (const p of list) {
    const id = realId(p);
    if (!id) continue;
    // Same callsign first ("Ludo/Luthor" counts as both), then the modex if only one row has it.
    const byName = rows.find((r) => r.name.split("/").some((x) => lc(x) === lc(p.callsign)));
    const byModex = rows.filter((r) => p.modex && r.modex === p.modex);
    const row = byName ?? (byModex.length === 1 ? byModex[0] : undefined);
    if (!row) continue;
    const src = sources.get(id);
    if (!all && src && src.some((b) => b !== sheet.DRIVE_TAG)) { skipped.push(p.callsign); continue; }   // saved on the site: the site wins
    await dbm.writeChecks(id, row.has, sheet.DRIVE_TAG);
    imported.push(p.callsign);
  }
  revalidateTag(MODULES_TAG);
  return { imported, skipped };
}

/** One-time import of the old table (name, modex, modules): matched to the roster by modex, then callsign. */
export async function importMatrix(rows: { name?: unknown; modex?: unknown; has?: unknown }[], by: string): Promise<{ imported: string[]; unmatched: string[] }> {
  const list = await pilots();
  const imported: string[] = [], unmatched: string[] = [];
  for (const r of rows) {
    const name = String(r.name ?? "").trim(), modex = String(r.modex ?? "").trim();
    const has = cleanModules(r.has);
    if (!name || !has) continue;
    const p = list.find((x) => modex && x.modex === modex && realId(x)) ?? list.find((x) => x.callsign.toLowerCase() === name.toLowerCase() && realId(x));
    const id = (p && realId(p)) ?? DISCORD_IDS[name.toLowerCase()];
    if (!id) { unmatched.push(name); continue; }
    await (await import("./db/modules.ts")).writeChecks(id, has, by);
    imported.push(name);
  }
  revalidateTag(MODULES_TAG);
  return { imported, unmatched };
}
