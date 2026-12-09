// Standards of the visual circuit after an overhead break (Tommy 9/12/2026). Everyone on the USAF
// overhead; the Navy field break (FCLP) only when the landing is ticked by hand as carrier practice.
// Edited in Standard e parametri (ids cu.<family>.<item>).

export type Family = "usaf" | "navy";
export type Win = [number, number];
export type CircuitStd = { init: Win; spd: Win; bspd: Win; brk: Win; dw: Win; abeam: Win; perch?: Win; p90?: Win; roll: Win; rollH: Win; fin: Win };

export const CIRCUIT_STD: Record<Family, CircuitStd> = {
  usaf: { init: [1400, 1600], spd: [280, 320], bspd: [280, 320], brk: [0, 0.5], dw: [1400, 1600], abeam: [0.75, 1.25], perch: [40, 50], roll: [0.5, 1.2], rollH: [250, 450], fin: [15, 40] },
  navy: { init: [700, 900], spd: [250, 300], bspd: [250, 300], brk: [0, 0.5], dw: [550, 650], abeam: [0.9, 1.1], p90: [400, 500], roll: [0.4, 0.8], rollH: [325, 375], fin: [15, 18] },
};
export const CIRCUIT_NAME: Record<Family, { it: string; en: string; src: string }> = {
  usaf: { it: "Overhead USAF", en: "USAF overhead", src: "AFMAN 11-2F-16 v3 / guide F-16 (codex UOAF, 87th)" },
  navy: { it: "Field break Marina (FCLP)", en: "Navy field break (FCLP)", src: "CNATRA P-1211 / P-1238 (FCLP)" },
};
/** Items: unit and Italian/English names. */
export const CIRCUIT_ITEMS: { k: keyof CircuitStd; unit: string; it: string; en: string }[] = [
  { k: "init", unit: "ft", it: "Quota all'initial", en: "Height at the initial" },
  { k: "spd", unit: "kt", it: "Velocità all'initial", en: "Speed at the initial" },
  { k: "bspd", unit: "kt", it: "Velocità alla break", en: "Speed at the break" },
  { k: "brk", unit: "", it: "Punto della break (frazione di pista)", en: "Break point (fraction of the runway)" },
  { k: "dw", unit: "ft", it: "Quota in sottovento", en: "Downwind height" },
  { k: "abeam", unit: "nm", it: "Distanza al traverso", en: "Abeam distance" },
  { k: "perch", unit: "°", it: "Perch: soglia a … gradi dietro", en: "Perch: threshold … degrees behind" },
  { k: "p90", unit: "ft", it: "Quota alla 90°", en: "Height at the 90°" },
  { k: "roll", unit: "nm", it: "Fine virata in finale (distanza)", en: "Rolled out on final (distance)" },
  { k: "rollH", unit: "ft", it: "Quota a fine virata", en: "Height rolled out" },
  { k: "fin", unit: "s", it: "Finale ad ali livellate", en: "Wings-level final" },
];
