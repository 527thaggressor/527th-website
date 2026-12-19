// NATO symbols of the event Intel map (design with Tommy, 19/12/2026, previews mappa-eventi-v7):
// APP-6 / MIL-STD-2525D frames that depend on who looks at the map (friend, hostile, neutral),
// the icon inside in the same colour as the border, a see-through centre. Ground units: rectangle,
// diamond, square. Ships: circle, diamond, square with the type code and a short dashed line along
// the course; submarines in the "U" frame. Aircraft: the open "air" frame with the role letters of
// the 2525D (K tanker, AEW, F, A…) and the UAV icon. FARP: a circle with an H.
export type Aff = "f" | "h" | "n";
export type UnitCat = "sam" | "aaa" | "radar" | "armor" | "mech" | "recon" | "art" | "spa" | "mlrs" | "mortar" | "ssm" | "inf" | "log" | "tacp" | "sof" | "sf" | "seal" | "farp";
export type AirRole = "F" | "FB" | "A" | "B" | "SEAD" | "K" | "AEW" | "J" | "C" | "R" | "P" | "ASW" | "T" | "V" | "CSAR" | "UAV" | "HEL" | "HELA" | "HELC" | "HELU" | "CIVF" | "CIVR";
export type ShipCls = "CVN" | "CV" | "LHA" | "CG" | "DD" | "FF" | "FS" | "PB" | "PG" | "SS" | "LS" | "AOR" | "MER";

export const UNIT_CATS: UnitCat[] = ["sam", "aaa", "radar", "armor", "mech", "recon", "art", "spa", "mlrs", "mortar", "ssm", "inf", "log", "tacp", "sof", "sf", "seal", "farp"];
export const AIR_ROLES: AirRole[] = ["F", "FB", "A", "B", "SEAD", "K", "AEW", "J", "C", "R", "P", "ASW", "T", "V", "CSAR", "UAV", "HEL", "HELA", "HELC", "HELU", "CIVF", "CIVR"];
export const SHIP_CLS: ShipCls[] = ["CVN", "CV", "LHA", "CG", "DD", "FF", "FS", "PB", "PG", "SS", "LS", "AOR", "MER"];
/** Air defence categories: they carry a threat ring. */
export const RING_CATS: UnitCat[] = ["sam", "aaa"];

/** Box of a symbol (half size in symbol units), for labels and selection rings. */
export const SYM_R = 16;

export type Look = { co?: number; bo?: number; w?: number; hideB?: boolean; hideC?: boolean; dash?: boolean };
const sty = (c: string, k: Look, base = 1.6) =>
  `fill="${k.hideC ? "none" : c}" fill-opacity="${k.co ?? 0.28}" stroke="${k.hideB ? "none" : c}" stroke-opacity="${k.bo ?? 1}" stroke-width="${base * (k.w ?? 1)}" stroke-linejoin="round"${k.dash ? ' stroke-dasharray="3.2 2.2"' : ""}`;
const line = (c: string, k: Look, w = 1.5) => `fill="none" stroke="${c}" stroke-opacity="${k.bo ?? 1}" stroke-width="${w * (k.w ?? 1)}" stroke-linecap="round" stroke-linejoin="round"`;
const label = (t: string, c: string, k: Look, fs?: number, y?: number) => {
  const size = fs ?? (t.length <= 1 ? 12 : t.length === 2 ? 10 : t.length === 3 ? 8.2 : 6.6);
  return `<text y="${y ?? size * 0.36}" font-size="${size}" fill="${c}" fill-opacity="${k.bo ?? 1}" font-family="Arial,sans-serif" font-weight="700" text-anchor="middle">${t}</text>`;
};

// ---------- ground ----------
const GROUND_FRAME: Record<Aff, { d: string; k: number }> = {
  f: { d: "M-15 -10H15V10H-15Z", k: 1 },
  h: { d: "M0 -15L15 0L0 15L-15 0Z", k: 0.62 },
  n: { d: "M-11.5 -11.5H11.5V11.5H-11.5Z", k: 0.76 },
};
/** The icon of a ground category in the friendly-frame box (30 × 20); clipped by the frame. */
function groundIcon(cat: UnitCat, c: string, k: Look): string {
  const L = line(c, k), L2 = line(c, k, 1.2);
  switch (cat) {
    case "sam": return `<path d="M-15 10C-13 0 -7 -3 0 -3S13 0 15 10" ${L}/><path d="M-2.2 9V-1.5A2.2 3.5 0 0 1 2.2 -1.5V9" ${L}/>`;
    case "aaa": return `<path d="M-15 10C-13 0 -7 -3 0 -3S13 0 15 10" ${L}/>`;
    case "radar": return `<path d="M-9 -5A10 10 0 0 0 3 7" ${L}/><path d="M-3 1L4 -6" ${L}/><path d="M4 -6L7 -6L5 -3L8 -3" ${L2}/>`;
    case "armor": return `<rect x="-8" y="-4" width="16" height="8" rx="4" ${L}/>`;
    case "mech": return `<path d="M-15 -10L15 10M-15 10L15 -10" ${L}/><rect x="-8" y="-4" width="16" height="8" rx="4" ${L}/>`;
    case "recon": return `<path d="M-15 10L15 -10" ${L}/>`;
    case "art": return `<circle r="3" fill="${c}" fill-opacity="${k.bo ?? 1}"/>`;
    case "spa": return `<circle cy="-2" r="2.8" fill="${c}" fill-opacity="${k.bo ?? 1}"/><rect x="-6" y="3" width="12" height="4.4" rx="2.2" ${L2}/>`;
    case "mlrs": return `<circle cy="3" r="2.8" fill="${c}" fill-opacity="${k.bo ?? 1}"/><path d="M-4 -2L0 -5L4 -2M-4 -5.5L0 -8.5L4 -5.5" ${L2}/>`;
    case "mortar": return `<path d="M0 6V-7M-2.5 -4L0 -7L2.5 -4" ${L}/><circle cy="6" r="1.6" ${L2}/>`;
    case "ssm": return `<path d="M-2.2 7V-3.5A2.2 3.5 0 0 1 2.2 -3.5V7" ${L}/>`;
    case "inf": return `<path d="M-15 -10L15 10M-15 10L15 -10" ${L}/>`;
    case "log": return `<path d="M-15 4H15" ${L}/>`;
    case "tacp": return label("TACP", c, k, 7.5, 2.7);
    case "sof": return label("SOF", c, k, 9, 3.2);
    case "sf": return label("SF", c, k, 9, 3.2);
    case "seal": return label("SEAL", c, k, 7.5, 2.7);
    default: return "";
  }
}
let clip = 0;
/** A ground unit: frame by affiliation, icon inside (FARP: circle with an H, the same for everybody). */
export function groundSym(cat: UnitCat, aff: Aff, c: string, k: Look = {}): string {
  if (cat === "farp") return `<circle r="13" ${sty(c, k)}/><path d="M-5 -7V7M5 -7V7M-5 0H5" ${line(c, k, 2.2)}/>`;
  const f = GROUND_FRAME[aff], id = `nc${(clip = (clip + 1) % 1e6)}`;
  const icon = groundIcon(cat, c, k), txt = cat === "tacp" || cat === "sof" || cat === "sf" || cat === "seal";
  return `<defs><clipPath id="${id}"><path d="${f.d}"/></clipPath></defs><path d="${f.d}" ${sty(c, k)}/>`
    + `<g clip-path="url(#${id})"><g transform="scale(${txt && aff !== "f" ? Math.min(1, f.k + 0.2) : f.k})">${icon}</g></g>`;
}

// ---------- sea ----------
const SEA_FRAME: Record<Aff, string> = {
  f: '<circle r="14" STY/>',
  h: '<path d="M0 -16L16 0L0 16L-16 0Z" STY/>',
  n: '<rect x="-13" y="-13" width="26" height="26" STY/>',
};
const SUB_FRAME: Record<Aff, string> = {
  f: "M-14 -6V0A14 13 0 0 0 14 0V-6",
  h: "M-15 -6V0L0 15L15 0V-6",
  n: "M-13 -8V13H13V-8",
};
/** Where the course line starts, by frame (distance from the centre along the course). */
const EDGE: Record<Aff, number> = { f: 14, h: 12, n: 13 };
/** A ship (or a group of ships when code is CSG, ARG…): code inside, dashed course line, white "+" for groups.
 *  crs: true course in degrees (screen rotation: north up), or undefined for no line. */
export function seaSym(cls: ShipCls | "" , aff: Aff, c: string, k: Look = {}, o: { crs?: number; code?: string; plus?: boolean } = {}): string {
  let h = "";
  if (o.crs != null) {
    const a = o.crs * Math.PI / 180, e = EDGE[aff], L = 21, sx = Math.sin(a), sy = -Math.cos(a);
    h += `<path d="M${(sx * e).toFixed(1)} ${(sy * e).toFixed(1)}L${(sx * (e + L)).toFixed(1)} ${(sy * (e + L)).toFixed(1)}" stroke="${c}" stroke-opacity="${k.bo ?? 1}" stroke-width="${1.4 * (k.w ?? 1)}" stroke-dasharray="3 2.4" stroke-linecap="round"/>`;
  }
  const civil = cls === "MER";
  if (cls === "SS") h += `<path d="${SUB_FRAME[aff]}Z" fill="${k.hideC ? "none" : c}" fill-opacity="${k.co ?? 0.28}" stroke="none"/><path d="${SUB_FRAME[aff]}" ${line(c, k, 1.6)}${k.dash ? ' stroke-dasharray="3.2 2.2"' : ""}/>`;
  else h += SEA_FRAME[civil ? "n" : aff].replace("STY", sty(c, k));
  const code = o.code ?? (civil ? "" : cls);
  if (civil && !o.code) h += `<path d="M-7 1H7L4.5 5.5H-4.5Z" ${line(c, k, 1.4)}/><path d="M0 1V-6.5L4.5 -2H0" ${line(c, k, 1.2)}/>`;
  else if (code) h += label(code, c, k, code.length >= 3 ? (o.plus ? 6.2 : 7) : 7.5, cls === "SS" ? 0 : code.length >= 3 ? 2.2 : 2.7);
  if (o.plus) h += plusMark(12, 12);
  return h;
}

// ---------- air ----------
const AIR_FRAME: Record<Aff, string> = {
  f: "M-15 11V0A15 15 0 0 1 15 0V11",
  h: "M-14 11V-3L0 -17L14 -3V11",
  n: "M-13 11V-15H13V11",
};
const ROT = "M-8 -3l8 3 8 -3 0 6 -8 -3 -8 3z";
const UAV = "M-8 -3.2L0 0.8L8 -3.2V-1.6L0 3.4L-8 -1.6Z";
const CIV_FW = "m-5 -2h3.9v-1.3h2.1v1.3h3.9v1.9h-3.9v3.2h1.3v0.6h-4.7v-0.6h1.3v-3.2h-3.9z";
const ROLE_TXT: Partial<Record<AirRole, string>> = { F: "F", FB: "F/B", A: "A", B: "B", SEAD: "SEAD", K: "K", AEW: "AEW", J: "J", C: "C", R: "R", P: "P", ASW: "ASW", T: "T", V: "V", CSAR: "CSAR" };
/** An aircraft in flight: open air frame, the 2525D role letters or icon. */
export function airSym(role: AirRole, aff: Aff, c: string, k: Look = {}): string {
  const fr = AIR_FRAME[aff], dy = aff === "h" ? 1 : 0;
  let h = `<path d="${fr}Z" fill="${k.hideC ? "none" : c}" fill-opacity="${k.co ?? 0.28}" stroke="none"/><path d="${fr}" ${k.hideB ? 'fill="none" stroke="none"' : line(c, k, 1.6)}${k.dash ? ' stroke-dasharray="3.2 2.2"' : ""}/>`;
  const fillI = `fill="${c}" fill-opacity="${k.bo ?? 1}"`;
  if (role === "UAV") h += `<path transform="translate(0 ${1 + dy}) scale(1.1)" d="${UAV}" ${fillI}/>`;
  else if (role === "HEL") h += `<path transform="translate(0 ${2 + dy})" d="${ROT}" ${fillI}/>`;
  else if (role === "HELA" || role === "HELC" || role === "HELU") h += `<path transform="translate(0 ${4 + dy})" d="${ROT}" ${fillI}/>` + label(role.slice(3), c, k, 7.5, -4 + dy);
  else if (role === "CIVF") h += `<path transform="translate(0 ${1 + dy}) scale(1.3)" d="${CIV_FW}" ${line(c, k, 0.8)}/>`;
  else if (role === "CIVR") h += `<path transform="translate(0 ${2 + dy})" d="${ROT}" ${line(c, k, 1)}/>`;
  else { const t = ROLE_TXT[role] ?? role; h += label(t, c, k, t.length <= 1 ? 13 : t.length <= 3 ? 9 : 7.2, (t.length <= 1 ? 5 : 3.5) + dy); }
  return h;
}

/** The white "+" with a light black outline: a group made of more units (bottom right). */
export const plusMark = (x: number, y: number) =>
  `<g transform="translate(${x},${y})"><path d="M-1.4 -4.2H1.4V-1.4H4.2V1.4H1.4V4.2H-1.4V1.4H-4.2V-1.4H-1.4Z" fill="#fff" stroke="#000" stroke-width=".6" stroke-opacity=".7"/></g>`;

/** Orbit of a tanker / AWACS: a small racetrack from the first point, along the course, on one side. */
export function orbitPath(crs: number, side: "R" | "L", leg: number, width: number): string {
  const k = side === "R" ? 1 : -1, r = width / 2, sw = side === "R" ? 1 : 0;
  return `<g transform="rotate(${crs - 90})"><path d="M0 0H${leg}A${r} ${r} 0 0 ${sw} ${leg} ${k * width}H0A${r} ${r} 0 0 ${sw} 0 0Z" fill="none"/></g>`;
}

// ---------- automatic codes ----------
/** Code of a group of ships from what it holds (Tommy 19/12): carrier → CSG, amphibious → ARG,
 *  combatants only → SAG, civilian → CONV, submarines only → SUB. */
export function fleetCode(cls: (ShipCls | undefined)[]): string {
  const has = (...k: ShipCls[]) => cls.some((c) => c && k.includes(c));
  if (has("CVN", "CV")) return "CSG";
  if (has("LHA", "LS")) return "ARG";
  if (cls.length && cls.every((c) => c === "MER")) return "CONV";
  if (cls.length && cls.every((c) => c === "SS")) return "SUB";
  return "SAG";
}
