// Module of an uploaded picture guessed from its file name (8/12/2026).
import { SECTIONS } from "./module-matrix.ts";

import { mediaName } from "./module-names.ts";
export { mediaName };
/** The modules of the upload menus: the squadron's module table (no maps or add-ons), with the
 *  names that photos and liveries share (lib/module-names.ts). Su-27 and J-11A are two, as in Liveries. */
export const MEDIA_MODULES = [...new Set(SECTIONS.filter((s) => !["map", "addon"].includes(s.id)).flatMap((s) => s.cols).flatMap((c) => c === "Su-27 (J-11A)" ? ["Su-27", "J-11A"] : [mediaName(c)]))];

/** Module guessed from the file name (f16c, fa18, f-14b…): only a suggestion, with the ⚠ that says so. */
export function guessModule(name: string, modules: string[]): string | null {
  const pick = (m: string) => (modules.includes(m) ? m : modules.includes(mediaName(m)) ? mediaName(m) : null);
  if (pick(name)) return pick(name);
  const n = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const key = (m: string) => m.toLowerCase().replace(/[^a-z0-9]/g, "");
  const alias: [RegExp, string][] = [[/fa18e|f18e/, "F/A-18E (mod)"], [/fa18|f18/, "F/A-18C"], [/f16/, "F-16C"], [/f14/, "F-14A/B"], [/f15e/, "F-15E"], [/f15/, "F-15C"], [/a10a/, "A-10A"], [/a10/, "A-10C II"], [/f4e|f4/, "F-4E"], [/av8/, "AV-8B"], [/uh60/, "UH-60L (mod)"], [/uh1/, "UH-1"], [/ah64/, "AH-64D"], [/ah6/, "AH-6J (mod)"], [/mig29/, "MiG-29A"], [/mig21/, "MiG-21"], [/j11/, "J-11A"], [/su27/, "Su-27"], [/su33/, "Su-33"], [/su25/, "Su-25"], [/fw190d/, "Fw-190 D-9"], [/fw190/, "Fw-190 A-8"], [/bf109/, "Bf-109 K-4"], [/spit/, "Spitfire LF Mk. IX"], [/p51/, "P-51D"], [/p47/, "P-47D"], [/corsair|f4u/, "F4U Corsair"], [/m2000|mirage2000/, "M-2000C"], [/mirage|f1/, "F1"], [/a4e|a4/, "A-4E (mod)"], [/ka50/, "Ka-50"], [/mi24/, "Mi-24"], [/mi8/, "Mi-8"], [/jf17/, "JF-17"]];
  for (const [re, m] of alias) if (re.test(n) && pick(m)) return pick(m);
  const hits = modules.filter((m) => key(m).length >= 3 && n.includes(key(m))).sort((a, b) => key(b).length - key(a).length);
  if (hits.length) return hits[0];
  return null;
}
