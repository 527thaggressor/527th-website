// The module table for the pages and the API: ticks from the database, names and
// modex from the roster (sheet + Discord). Cached; a save refreshes it at once.
import { unstable_cache, revalidateTag } from "next/cache";
import { dbReady } from "./db/index.ts";
import { ALL_MODULES, type MatrixRow } from "./module-matrix.ts";
import { pilots } from "./data.ts";
import { DISCORD_IDS } from "./pilot-ids.ts";

export const MODULES_TAG = "modules";
async function read(): Promise<Record<string, string[]>> {
  if (!dbReady()) return {};
  return (await import("./db/modules.ts")).readChecks();
}
export const moduleChecks = unstable_cache(read, ["module-checks"], { revalidate: 600, tags: [MODULES_TAG] });


/** The pilot's real Discord id: from Discord, else from the sheet/known list (never a stand-in id). */
const realId = (p: { discordId?: string; callsign: string }) => (p.discordId && /^\d{5,25}$/.test(p.discordId) ? p.discordId : DISCORD_IDS[p.callsign.toLowerCase()]);

/** Modules one pilot owns (public pages use only the WWII yes/no from it). */
export async function modulesOf(p: { discordId?: string; callsign: string }): Promise<string[]> {
  const id = realId(p);
  if (!id) return [];
  try { return (await moduleChecks())[id] ?? []; } catch { return []; }
}

/** One row per pilot who has ticked something, in roster order. */
export async function matrixRows(): Promise<MatrixRow[]> {
  const [checks, list] = await Promise.all([moduleChecks(), pilots()]);
  return list.flatMap((p) => {
    const id = realId(p);
    return id && checks[id]?.length ? [{ id, name: p.callsign, modex: p.modex ?? "", has: checks[id] }] : [];
  });
}

export const cleanModules = (m: unknown): string[] | null =>
  Array.isArray(m) ? [...new Set(m.filter((x): x is string => typeof x === "string" && ALL_MODULES.includes(x)))] : null;

export async function saveModules(id: string, modules: string[], by: string | null) {
  await (await import("./db/modules.ts")).writeChecks(id, modules, by);
  revalidateTag(MODULES_TAG);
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
