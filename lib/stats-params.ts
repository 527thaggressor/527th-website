// "Standard e parametri" (Pannello admin, Tommy 8/12/2026): the numbers the site
// judges and counts with. Each has its standard (the correct value, with where it
// comes from) and the value in use, which officers and warrants may change; a
// changed value shows in yellow with "Ripristina". Ranges are [min, max].

export type ParamGroup = "case1" | "case3" | "lso" | "aar" | "rank";
export type ParamDef = { id: string; group: ParamGroup; it: string; en: string; unit: string; std: number | [number, number]; src: string; tol?: string; min?: number; max?: number };

export const PARAM_GROUPS: { id: ParamGroup; it: string; en: string }[] = [
  { id: "case1", it: "Circuito Case I", en: "Case I pattern" },
  { id: "case3", it: "Case III", en: "Case III" },
  { id: "lso", it: "LSO e appontaggi", en: "LSO and traps" },
  { id: "aar", it: "Rifornimenti in volo", en: "Air-to-air refuelling" },
  { id: "rank", it: "Classifiche e record", en: "Rankings and records" },
];

/** Sources and units in English (the table keeps the Italian text as written). */
const EN_TEXT: Record<string, string> = { "predefinito del sito": "site default", "DKS / Marina": "DKS / Navy", "Tommy 8/12": "Tommy 8/12",
  "misurato sui nostri Tacview e confrontato con DKS (8 cavi su 9 uguali)": "measured on our Tacviews and checked against DKS (8 wires out of 9 match)",
  "misurato sui nostri Tacview (classe Nimitz: circa 9°)": "measured on our Tacviews (Nimitz class: about 9°)", appontaggi: "traps" };
export const paramEn = (s: string) => EN_TEXT[s] ?? s.replace(/(\d),(\d)/g, "$1.$2");

export const PARAMS: ParamDef[] = [
  { id: "break", group: "case1", it: "Break", en: "Break", unit: "ft", std: 800, src: "CV NATOPS / P-1211", tol: "± 50" },
  { id: "downwind", group: "case1", it: "Sottovento", en: "Downwind", unit: "ft", std: 600, src: "P-1211", tol: "± 50" },
  { id: "abeam", group: "case1", it: "Abeam (distanza dalla nave)", en: "Abeam (distance from the ship)", unit: "nm", std: [0.9, 1.1], src: "P-1211" },
  { id: "ninety", group: "case1", it: "Al 90°", en: "At the 90", unit: "ft", std: 450, src: "P-1211", tol: "± 50" },
  { id: "fortyfive", group: "case1", it: "Al 45°", en: "At the 45", unit: "ft", std: [325, 375], src: "P-1211" },
  { id: "groove", group: "case1", it: "Groove", en: "Groove", unit: "s", std: [15, 18], src: "P-1211" },
  { id: "glide", group: "lso", it: "Planata", en: "Glideslope", unit: "°", std: 3.5, src: "P-1211", tol: "± 0,25" },
  { id: "gsTol", group: "lso", it: "Planata: scarto \"un po'\" (oltre = molto)", en: "Glideslope: \"a little\" (beyond = a lot)", unit: "°", std: [0.25, 0.6], src: "predefinito del sito" },
  { id: "luTol", group: "lso", it: "Allineamento: scarto \"un po'\" (oltre = molto)", en: "Lineup: \"a little\" (beyond = a lot)", unit: "°", std: [0.5, 1.5], src: "predefinito del sito" },
  { id: "aoa", group: "lso", it: "AoA on speed (F/A-18C)", en: "On-speed AoA (F/A-18C)", unit: "°", std: 8.1, src: "NATOPS", tol: "6,7 – 9,1" },
  { id: "wires", group: "lso", it: "Cavi: distanza dalla rampa (1° – 4°, passo uguale)", en: "Wires: distance from the ramp (1st – 4th, evenly spaced)", unit: "m", std: [33, 84], src: "misurato sui nostri Tacview e confrontato con DKS (8 cavi su 9 uguali)" },
  { id: "angled", group: "lso", it: "Ponte angolato rispetto alla prua", en: "Angled deck from the bow", unit: "°", std: 9.7, src: "misurato sui nostri Tacview (classe Nimitz: circa 9°)" },
  { id: "platform", group: "case3", it: "Platform", en: "Platform", unit: "ft", std: 5000, src: "P-1211" },
  { id: "dirty", group: "case3", it: "Dirty-up a 10 nm", en: "Dirty-up at 10 nm", unit: "ft", std: 1200, src: "P-1211" },
  { id: "intercept", group: "case3", it: "Intercetto della planata", en: "Glideslope intercept", unit: "nm", std: 3, src: "P-1211" },
  { id: "aarRange", group: "aar", it: "Sessione col tanker (raggio)", en: "Tanker session (radius)", unit: "nm", std: 5, src: "Tommy 8/12" },
  { id: "aarContact", group: "aar", it: "Aggancio: distanza dal tanker", en: "Contact: distance from the tanker", unit: "m", std: 35, src: "predefinito del sito" },
  { id: "aarMin", group: "aar", it: "Aggancio: durata minima", en: "Contact: shortest", unit: "s", std: 30, src: "predefinito del sito" },
  { id: "topHook", group: "rank", it: "Top Hook: appontaggi minimi", en: "Top Hook: fewest traps", unit: "", std: 5, src: "DKS / Marina" },
  { id: "gpaLast", group: "rank", it: "Media voti: ultimi", en: "Grade average: last", unit: "appontaggi", std: 10, src: "DKS / Marina" },
  { id: "accMin", group: "rank", it: "Precisione armi: lanci minimi", en: "Weapon accuracy: fewest shots", unit: "", std: 4, src: "predefinito del sito" },
];

export type Params = Record<string, number | [number, number]>;
export type ParamChange = { id: string; from: string; to: string; by: string; at: string };
/** What the database keeps: only the values changed from the standard, and the history. */
export type StoredParams = { values: Params; log: ParamChange[] };

export const DEFAULTS: Params = Object.fromEntries(PARAMS.map((p) => [p.id, p.std]));
export const withDefaults = (v?: Params): Params => ({ ...DEFAULTS, ...(v ?? {}) });
export const num = (p: Params, id: string): number => { const v = p[id] ?? DEFAULTS[id]; return Array.isArray(v) ? (v[0] + v[1]) / 2 : v; };
export const range = (p: Params, id: string): [number, number] => { const v = p[id] ?? DEFAULTS[id]; return Array.isArray(v) ? v : [v, v]; };
export const fmtParam = (v: number | [number, number], lang = "it") => { const t = Array.isArray(v) ? `${v[0]} – ${v[1]}` : String(v); return lang === "en" ? t : t.replace(/\./g, ","); };
export const same = (a: number | [number, number], b: number | [number, number]) => JSON.stringify(a) === JSON.stringify(b);

/** Reads "1,1 – 1,3" or "800": a number or a range; null if it isn't one. */
export function parseParam(s: string, like: number | [number, number]): number | [number, number] | null {
  const n = s.replace(/,/g, ".").split(/[–-]/).map((x) => Number(x.trim())).filter((x) => x !== 0 || /0/.test(s));
  if (!n.length || n.some((x) => !isFinite(x))) return null;
  if (Array.isArray(like)) return n.length >= 2 ? [Math.min(n[0], n[1]), Math.max(n[0], n[1])] : [n[0], n[0]];
  return n[0];
}
