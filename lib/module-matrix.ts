// The squadron's module table ("527th Moduli" sheet, 30/11/2026), redone for the site.
// PRIVATE: served only to signed-in members through /api/zone/modules; pages may only use ww2Sides().
// Columns follow the sheet, grouped by type; a few extra modules (and mods) can be ticked from the profile.
export type Section = { id: string; it: string; en: string; cols: string[] };
export const SECTIONS: Section[] = [
  { id: "jet", it: "Aerei", en: "Aircraft", cols: ["F/A-18C", "F-16C", "F-15E", "F-14A/B", "F14BU", "F-4E", "JF-17", "AV-8B", "Viggen", "F-5", "M2000C", "F1", "A-10A", "A-10C", "A-10C II", "MiG-21", "MiG-19", "MiG-15", "C-101", "F-86", "Albatros", "MB339", "Hawk", "Su-25T", "C-130J"] },
  { id: "fc", it: "Flaming Cliffs", en: "Flaming Cliffs", cols: ["F-15C", "Su-25", "Su-27 (J-11A)", "Su-33", "MiG-29A", "MiG-29 FC"] },
  { id: "helo", it: "Elicotteri", en: "Helicopters", cols: ["Ka-50", "UH-1", "Mi-24", "AH-64D", "Gazelle", "Mi-8", "OH-58D", "CH-47"] },
  { id: "ww2", it: "Seconda guerra mondiale", en: "World War II", cols: ["Asset pack", "Bf-109 K-4", "Fw-190 A-8", "Fw-190 D-9", "I-16", "La-7", "Mosquito FB VI", "P-47D", "F4U Corsair", "P-51D", "Spitfire LF Mk. IX"] },
  // Community mods apart from the official modules (Tommy, 1/12/2026), shown after helicopters and WWII.
  { id: "mod", it: "Mod", en: "Mods", cols: ["A-4E (mod)", "F/A-18E (mod)", "F/A-18F (mod)", "EA-18G (mod)", "UH-60L (mod)", "AH-6J (mod)", "MH-6J (mod)"] },
  { id: "map", it: "Mappe", en: "Maps", cols: ["Persico", "Nevada", "Siria", "Normandia", "Canale", "Sinai", "Kola", "Afghanistan", "Iraq", "Germany"] },
  { id: "addon", it: "Add-on", en: "Add-ons", cols: ["Supercarrier", "Combined Arms"] },
];
export type MatrixRow = { name: string; modex: string; has: string[] };
export const MATRIX: MatrixRow[] = [
  { name: "Freccia", modex: "947", has: ["F/A-18C", "F-14A/B", "A-10C", "A-10C II", "F-15C", "Su-33", "UH-1", "Mi-24", "Persico", "Nevada", "Siria", "Normandia", "Canale", "Supercarrier", "Combined Arms", "Asset pack", "Bf-109 K-4", "P-51D"] },
  { name: "ienatom", modex: "141", has: ["F/A-18C", "F-16C", "F-15E", "F-14A/B", "F14BU", "F-4E", "A-10C", "A-10C II", "F-15C", "Su-27 (J-11A)", "Su-33", "MiG-29 FC", "Persico", "Siria", "Normandia", "Sinai", "Kola", "Afghanistan", "Germany", "Supercarrier", "Combined Arms", "Asset pack", "Bf-109 K-4", "Fw-190 A-8", "P-47D", "F4U Corsair", "P-51D", "Spitfire LF Mk. IX"] },
  { name: "Ned", modex: "512", has: ["F/A-18C", "F-16C", "F-15E", "M2000C", "A-10C", "A-10C II", "MB339", "F-15C", "Su-25", "Su-27 (J-11A)", "Su-33", "MiG-29 FC", "AH-64D", "Persico", "Siria", "Sinai", "Supercarrier", "Combined Arms", "Asset pack", "Bf-109 K-4"] },
  { name: "REDCharlie", modex: "082", has: ["F/A-18C", "F-16C", "F-15E", "AV-8B", "A-10A", "A-10C", "A-10C II", "MiG-21", "F-15C", "Su-25", "Su-27 (J-11A)", "Su-33", "MiG-29 FC", "Ka-50", "UH-1", "AH-64D", "Persico", "Nevada", "Siria", "Sinai", "Supercarrier", "Combined Arms", "Asset pack", "Bf-109 K-4"] },
  { name: "Zio Sam", modex: "088", has: ["F/A-18C", "F-16C", "F-14A/B", "JF-17", "AV-8B", "F-5", "M2000C", "A-10A", "MiG-21", "Albatros", "F-15C", "Su-25", "Su-27 (J-11A)", "Su-33", "MiG-29 FC", "Ka-50", "Mi-24", "Gazelle", "Mi-8", "Persico", "Nevada", "Siria", "Kola", "Germany", "Supercarrier", "Combined Arms"] },
  { name: "Andrewalbus", modex: "095", has: ["F/A-18C", "F-16C", "F-14A/B", "F-4E", "AV-8B", "Viggen", "F-5", "M2000C", "F1", "A-10A", "MiG-21", "MiG-19", "MiG-15", "F-15C", "Su-25", "Su-27 (J-11A)", "Su-33", "MiG-29 FC", "Ka-50", "UH-1", "Mi-24", "AH-64D", "Gazelle", "OH-58D", "Persico", "Siria", "Sinai", "Germany", "Supercarrier", "Combined Arms"] },
  { name: "Wender", modex: "505", has: ["F/A-18C", "F-16C", "F-14A/B", "Viggen", "M2000C", "A-10C", "A-10C II", "F-15C", "Su-27 (J-11A)", "Su-33", "MiG-29 FC", "Persico", "Nevada", "Siria", "Supercarrier", "Asset pack", "Bf-109 K-4", "Fw-190 A-8", "Fw-190 D-9", "I-16", "P-51D", "Spitfire LF Mk. IX"] },
  { name: "Angel", modex: "983", has: ["F/A-18C", "F-16C", "F-15E", "F-14A/B", "F-4E", "F1", "A-10A", "A-10C", "A-10C II", "F-15C", "Su-25", "Su-27 (J-11A)", "Su-33", "MiG-29A", "MiG-29 FC", "AH-64D", "Persico", "Nevada", "Siria", "Normandia", "Kola", "Supercarrier", "Asset pack", "Fw-190 D-9"] },
  { name: "Spin", modex: "939", has: ["F-16C", "F-15E", "F-14A/B", "F-4E", "A-10A", "F-15C", "Su-25", "Su-27 (J-11A)", "Su-33", "MiG-29 FC", "Persico", "Nevada", "Siria", "Normandia", "Canale", "Sinai", "Kola", "Germany", "Supercarrier", "Combined Arms", "Asset pack", "Bf-109 K-4", "Fw-190 D-9"] },
  { name: "Albe", modex: "042", has: ["F-16C", "F-15E", "A-10A", "F-15C", "Su-25", "Su-27 (J-11A)", "Su-33", "MiG-29 FC", "Ka-50", "Persico", "Nevada", "Siria", "Sinai"] },
  { name: "Luthor", modex: "033", has: ["F/A-18C", "A-10C", "A-10C II", "MiG-21", "Su-25", "Su-33", "MiG-29A", "MiG-29 FC", "Ka-50", "UH-1", "Mi-24", "AH-64D", "Mi-8", "OH-58D", "CH-47", "Persico", "Nevada", "Siria", "Normandia", "Canale", "Sinai", "Kola", "Afghanistan", "Germany", "Supercarrier", "Combined Arms", "Asset pack", "F4U Corsair", "P-51D"] },
  { name: "Spione88", modex: "666", has: ["F-16C", "F-14A/B", "A-10C", "A-10C II", "F-15C", "Su-27 (J-11A)", "Su-33", "Mi-24", "Persico", "Siria", "Combined Arms"] },
  { name: "Raptor", modex: "722", has: ["F/A-18C", "A-10A", "F-15C", "Su-25", "Su-27 (J-11A)", "Su-33", "MiG-29 FC", "Persico", "Siria", "Supercarrier", "Combined Arms"] },
  { name: "Parro", modex: "777", has: ["F/A-18C", "F-16C", "F-15E", "A-10C", "A-10C II", "Su-33", "UH-1", "Persico", "Siria", "Normandia", "Sinai", "Germany", "Supercarrier", "Bf-109 K-4", "F4U Corsair"] },
  { name: "Cooper", modex: "099", has: ["F/A-18C", "F-16C", "F-15E", "A-10A", "A-10C", "A-10C II", "Persico", "Nevada", "Siria", "Sinai", "Kola", "Afghanistan", "Iraq", "Supercarrier"] },
  { name: "UraniuM", modex: "235", has: ["F/A-18C", "F-16C", "A-10C", "A-10C II", "Su-27 (J-11A)", "Su-33", "Ka-50", "Mi-24", "AH-64D", "Mi-8", "Persico", "Siria", "Normandia", "Supercarrier", "Combined Arms", "Asset pack", "Bf-109 K-4"] },
  { name: "Elgri", modex: "691", has: ["F/A-18C", "F-16C", "F-5", "A-10A", "A-10C", "A-10C II", "F-15C", "Su-25", "Su-27 (J-11A)", "Su-33", "UH-1", "Persico", "Siria", "Germany", "Supercarrier"] },
  { name: "Draka", modex: "823", has: ["F/A-18C", "F-16C", "Su-33", "Persico", "Siria", "Supercarrier"] },
  { name: "Lobo", modex: "444", has: ["F/A-18C", "F-16C", "F-4E", "A-10C", "A-10C II", "AH-64D", "Persico", "Siria", "Sinai", "Afghanistan", "Germany", "Supercarrier", "Asset pack"] },
  { name: "Pimo", modex: "025", has: ["F/A-18C", "F-15E", "F-14A/B", "Su-33", "AH-64D", "Persico", "Siria", "Supercarrier"] },
];

// WWII side for the shadow box patches (Tommy, 30/11/2026): only this yes/no leaves
// the private table, never the module list itself.
const LUFTWAFFE = ["Bf-109 K-4", "Fw-190 A-8", "Fw-190 D-9"];
const ALLIED_WWII = ["P-47D", "F4U Corsair", "P-51D", "Spitfire LF Mk. IX", "Mosquito FB VI", "I-16", "La-7"];
export function ww2Sides(modex: string | null | undefined): { lw: boolean; al: boolean } {
  const row = MATRIX.find((r) => modex && r.modex === modex);
  const has = (list: string[]) => !!row && row.has.some((m) => list.includes(m));
  return { lw: has(LUFTWAFFE), al: has(ALLIED_WWII) };
}
