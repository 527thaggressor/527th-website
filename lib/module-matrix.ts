// The squadron's module table ("527th Moduli" sheet, 30/11/2026), redone for the site.
// Who owns what is PRIVATE: it is in the database and served only to signed-in members
// through /api/zone/modules; public pages may only use ww2Sides().
// Columns follow the sheet, grouped by type; a few extra modules (and mods) can be ticked from the profile.
export type Section = { id: string; it: string; en: string; cols: string[] };
export const SECTIONS: Section[] = [
  { id: "jet", it: "Aerei", en: "Aircraft", cols: ["F/A-18C", "F-16C", "F-15E", "F-14A/B", "F14BU", "F-4E", "JF-17", "AV-8B", "Viggen", "F-5", "M2000C", "F1", "A-10A", "A-10C", "A-10C II", "MiG-21", "MiG-19", "MiG-15", "C-101", "F-86", "F-100D", "F-104G", "Albatros", "MB339", "Hawk", "Su-25T", "C-130J"] },
  { id: "fc", it: "Flaming Cliffs", en: "Flaming Cliffs", cols: ["F-15C", "Su-25", "Su-27 (J-11A)", "Su-33", "MiG-29A", "MiG-29 FC"] },
  { id: "helo", it: "Elicotteri", en: "Helicopters", cols: ["Ka-50", "UH-1", "Mi-24", "AH-64D", "Gazelle", "Mi-8", "OH-58D", "CH-47"] },
  { id: "ww2", it: "Seconda guerra mondiale", en: "World War II", cols: ["Asset pack", "Bf-109 K-4", "Fw-190 A-8", "Fw-190 D-9", "I-16", "La-7", "Mosquito FB VI", "P-47D", "F4U Corsair", "P-51D", "Spitfire LF Mk. IX"] },
  // Community mods apart from the official modules (Tommy, 1/12/2026), shown after helicopters and WWII.
  { id: "mod", it: "Mod", en: "Mods", cols: ["A-4E (mod)", "F/A-18E (mod)", "F/A-18F (mod)", "EA-18G (mod)", "UH-60L (mod)", "AH-6J (mod)", "MH-6J (mod)"] },
  { id: "map", it: "Mappe", en: "Maps", cols: ["Persico", "Nevada", "Siria", "Normandia", "Canale", "Sinai", "Kola", "Afghanistan", "Iraq", "Germany"] },
  { id: "addon", it: "Add-on", en: "Add-ons", cols: ["Supercarrier", "Combined Arms"] },
];
// One row per pilot: who owns what. The ticks live in the database (module_checks,
// lib/db/modules.ts), never in this public code (Tommy, 2/12/2026).
export type MatrixRow = { id?: string; name: string; modex: string; has: string[] };
export const ALL_MODULES = SECTIONS.flatMap((s) => s.cols);

// WWII side for the shadow box patches (Tommy, 30/11/2026): only this yes/no leaves
// the private table, never the module list itself.
const LUFTWAFFE = ["Bf-109 K-4", "Fw-190 A-8", "Fw-190 D-9"];
const ALLIED_WWII = ["P-47D", "F4U Corsair", "P-51D", "Spitfire LF Mk. IX", "Mosquito FB VI", "I-16", "La-7"];
export function ww2Sides(owned: string[] | null | undefined): { lw: boolean; al: boolean } {
  const has = (list: string[]) => !!owned && owned.some((m) => list.includes(m));
  return { lw: has(LUFTWAFFE), al: has(ALLIED_WWII) };
}
