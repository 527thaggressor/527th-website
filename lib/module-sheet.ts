// "527th Moduli.xlsx" on the squadron Drive (Tommy, 2/12/2026): the starting
// point of the module table. The sync reads it and fills the ticks of every pilot
// who hasn't changed them on the site yet; after that the site is the reference
// (profile, or officers and warrants for anyone).
import { ALL_MODULES } from "./module-matrix.ts";

export const MODULES_FILE_ID = () => process.env.DRIVE_MODULES_FILE_ID || "19xPCSmPucu93GSc53upq6GW3SeQ9I6v4";
export const DRIVE_TAG = "Drive";   // by_name of the ticks copied from the sheet

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
// Sheet headings that are spelled differently on the site.
const ALIAS: Record<string, string> = {
  f14bu: "F14BU", miragef1: "F1", mig29fc: "MiG-29 FC", mi24p: "Mi-24", spitlfmkix: "Spitfire LF Mk. IX",
  supercarrier: "Supercarrier", combinedarms: "Combined Arms",
};
const BY_NORM = new Map(ALL_MODULES.map((m) => [norm(m), m]));
export const siteModule = (h: string): string | undefined => ALIAS[norm(h)] ?? BY_NORM.get(norm(h));

export type SheetModules = { name: string; modex: string; has: string[] };

/** Pilot rows ("Freccia - 947", then Y in the module columns) from the sheet's grid. */
export function parseModuleSheet(rows: string[][]): SheetModules[] {
  const head = rows.findIndex((r) => r?.some((c) => siteModule(c ?? "") === "F/A-18C"));
  if (head < 0) throw new Error("Foglio moduli: riga delle intestazioni non trovata");
  const cols = rows[head].map((h) => siteModule(h ?? ""));
  const out: SheetModules[] = [];
  for (const r of rows.slice(head + 1)) {
    const cell = r?.find((c) => /^\s*[^\d\s].*\s[-–]\s*\d{2,4}\s*$/.test(c ?? ""));
    if (!cell) continue;
    const m = /^\s*(.*?)\s*[-–]\s*(\d{2,4})\s*$/.exec(cell)!;
    const has = [...new Set(cols.flatMap((mod, i) => (mod && /^(y|x|si|sì|1|✓|true)$/i.test((r[i] ?? "").trim()) ? [mod] : [])))];
    out.push({ name: m[1], modex: m[2], has });
  }
  return out;
}
