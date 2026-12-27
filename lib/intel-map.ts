// The Intel map of an event (design with Tommy, 8/12/2026, previews mappa-eventi v1-v6): a basic
// overview for the briefing, not a planner. The editor turns it on in Crea evento (step "Intel")
// and places targets, points, lines, areas, holdings, bullseye, notes, support assets and threat
// rings; pilots see it in the "Intel" tab of the event. In PvP every element belongs to one
// coalition (or to both) and the other side never receives it.
import type { Coal } from "./ops.ts";
import { AIR_ROLES, SHIP_CLS, UNIT_CATS, type Aff, type AirRole, type ShipCls, type UnitCat } from "./nato.ts";
export type { Aff, AirRole, ShipCls, UnitCat };
export { AIR_ROLES, SHIP_CLS, UNIT_CATS, RING_CATS } from "./nato.ts";

export type LL = [number, number];
/** Who sees an element: both coalitions or one. */
export type MVis = "all" | Coal;
export type LineStyle = "solid" | "dash" | "dot" | "dashdot" | "route" | "flot" | "feba" | "fscl" | "pl" | "bnd" | "corr" | "corrd" | "geo";
export type AreaShape = "poly" | "rect" | "circle" | "ellipse" | "track";
/** Ready-made areas (they set colour, border and fill; everything stays editable). */
export type Preset = "faor" | "cap" | "aar" | "aew" | "kill" | "roz" | "mez" | "csar" | "lz" | "train" | "atz" | "ctr" | "tma" | "zp" | "zr" | "zd" | "";
export type PointKind = "ip" | "cp" | "wp" | "fix" | "fixr" | "rnav" | "pt";
/** "air" and "ship" since 19/12 (role / class); "tanker", "awacs", "carrier" are the older kinds. */
export type AssetKind = "air" | "ship" | "tanker" | "awacs" | "carrier";
/** Whose unit it is (the frame depends on who looks: friend, hostile, neutral). */
export type Own = Coal | "neutral";
/** Where an element comes from (the editor's list is split by it, Tommy 19/12). */
export type Origin = "ed" | "miz" | "intel";
export type Hide = "b" | "c" | "t";
export type ThreatState = "active" | "unconfirmed" | "destroyed";

type Base = {
  id: string; vis: MVis; name?: string; color?: string;
  /** Colour the element had in the imported file: always offered among the colours (Tommy 19/12). */
  c0?: string;
  /** Line thickness 1-4 and opacity 0.2-1 of this element (Tommy 11:12). */
  w?: number; op?: number;
  /** Flight it belongs to ("Solo il mio volo"). */
  flight?: string;
  /** File it was imported from (.miz, .kmz, DKS): still editable (Tommy 14:06). */
  src?: string;
  /** 19/12: whose unit it is; border and centre opacity; parts hidden (border, centre, text); own size 0.5-2. */
  own?: Own; bo?: number; co?: number; hide?: Hide[]; sz?: number;
  /** Origin (editor, .miz groups, earlier days' Intel) and what it was imported from: group name of the .miz, Intel id. */
  from?: Origin; miz?: string; iref?: string;
  /** Hidden from the pilots with the eye of the editor's list (Tommy 19/12): the editor still sees it, faded. */
  hid?: boolean;
};
export type Target = Base & { t: "target"; at: LL; group: string; el: string; desc?: string; intel?: string };
export type MPoint = Base & { t: "point"; at: LL; kind: PointKind; alt?: string; /** State of the report it was imported from (21/12). */ state?: ThreatState };
export type MLine = Base & { t: "line"; pts: LL[]; style: LineStyle; arrows?: number };
export type Area = Base & { t: "area"; shape: AreaShape; pts: LL[]; r?: number; ry?: number; rot?: number; preset?: Preset; /** Style before a ready-made area was chosen, restored with "—" (Tommy 19/12). */ pv?: { color?: string; dash?: "solid" | "dash" | "dot"; fill?: "solid" | "hatch" | "none"; fo?: number }; dash?: "solid" | "dash" | "dot"; fill?: "solid" | "hatch" | "none"; fo?: number; alt?: string };
export type Hold = Base & { t: "hold"; at: LL; inbound: number; side: "R" | "L"; leg: string; alt?: string };
export type Bull = Base & { t: "bull"; at: LL; step: number; n: number };
export type Note = Base & { t: "note"; at: LL; text: string; off?: [number, number]; link?: string };
/** Support aircraft and ships (19/12): label name, callsign, type, frequency, tactical channel (e.g. Black 45),
 *  TACAN, altitude, heading; orbit on one side with its course; ships: course, speed, and for carriers ICLS, Link 4, BRC. */
export type Asset = Base & { t: "asset"; at: LL; kind: AssetKind; callsign: string; type?: string; freq?: string; tacan?: string; alt?: string; info?: string; hdg?: number;
  role?: AirRole; cls?: ShipCls; chan?: string; spd?: string; icls?: string; link4?: string; brc?: number;
  orbit?: { side: "R" | "L"; crs: number; leg?: number }; fleet?: string; state?: ThreatState; approx?: boolean;
  /** DCS unit name of an imported ship (to realign it from an updated .miz). */
  dcs?: string };
/** A ground unit or group (19/12: any NATO category; SAM and AAA keep their DCS threat ring). One marker per group,
 *  what it holds in units; rings: the secondary rings shown (DCS types); the .miz group name shows only with showName. */
export type ThreatEl = Base & { t: "threat"; at: LL; unit: string; r?: number; acq?: boolean; state?: ThreatState; intel?: string;
  cat?: UnitCat; units?: { type: string; n: number }[]; rings?: string[]; approx?: boolean; showName?: boolean; dcs?: string };
export type Airway = Base & { t: "airway"; pts: LL[]; des: string; level: "H" | "L"; mea?: string };
export type MEl = Target | MPoint | MLine | Area | Hold | Bull | Note | Asset | ThreatEl | Airway;
export type ElType = MEl["t"];

/** How the map looks: the editor's choice is everyone's default, each pilot can change it only for himself.
 *  19/12: map style (light grey, sand, green) and how much darker; when fleets open into ships (0 = always
 *  single ships); colours: each element's own or the standard ones (hostile red, friend blue). */
export type MapStyle = "grey" | "sand" | "green";
export type MapView = { op: number; size: number; apNames: "icao" | "dcs" | "none"; labels: boolean; style?: MapStyle; dark?: number; fleet?: number; colors?: "own" | "std";
  /** 19/12: the boxes of support assets and fleets show all their details (off: only the name; the rest when the mouse is over it). */
  details?: boolean;
  /** 27/12: background and chart layers, the menu «Mappa». */
  base?: MapBase };
/** The menu «Mappa» (Tommy 26-27/12/2026): one background at a time, and the chart layers over it. What is missing has
 *  its default (baseOf). now: today's airspace on the theatres set in the past (Germany 1985, Normandy and the Channel 1944). */
export type MapBg = "rel" | "dcs" | "topo" | "sat";
export type ChartLayer = "city" | "as" | "aw" | "wp" | "tp";
export type LayerSet = { on?: boolean; lab?: boolean; op?: number };
export type MapBase = { bg?: MapBg; op?: number; txt?: number; now?: boolean; det?: boolean; hl?: number; grid?: boolean } & Partial<Record<ChartLayer, LayerSet>>;
export const MAP_BGS: MapBg[] = ["rel", "dcs", "topo", "sat"];
export const CHART_LAYERS: ChartLayer[] = ["city", "as", "aw", "wp", "tp"];
/** homes / alts (19/12): several departures and alternates, airfields by name or ships as "el:<id>". */
export type OpMap = { on: boolean; els: MEl[]; home?: string; alt?: string; homes?: string[]; alts?: string[]; view?: MapView; fleets?: { id: string; code?: string; name?: string }[];
  /** Sections of the editor's list hidden from the pilots (Tommy 19/12): imported from the .miz, earlier days' Intel. */
  off?: Origin[];
  /** Read without its elements (lib/db/event-maps.ts): "els" is empty, the elements stay in event_maps. */
  stored?: boolean;
  /** Ids of the visible elements, kept in the events row for "Assegna target". */
  ids?: string[];
  /** Ids of the elements when this map was copied from another Day («Ripeti» or import, Tommy 21/12): tells what the
   *  previous Day's editor added or removed afterwards. */
  base?: string[];
  /** Changes of the previous Day already answered in «Cambiamenti del Day N» (kept or dropped): not offered again. */
  seen?: string[] };

export const DEFAULT_VIEW: MapView = { op: 0.9, size: 1, apNames: "icao", labels: true, style: "grey", dark: 0.25, fleet: 0.5, colors: "own" };
/** Departures and alternates of a map (the older single home / alt included). */
export const homesOf = (m: Pick<OpMap, "home" | "homes">) => m.homes ?? (m.home ? [m.home] : []);
export const altsOf = (m: Pick<OpMap, "alt" | "alts">) => m.alts ?? (m.alt ? [m.alt] : []);
/** A support asset in the newer terms: aircraft role or ship class. */
export const isShip = (a: Asset) => a.kind === "ship" || a.kind === "carrier";
export const roleOf = (a: Asset): AirRole => a.role ?? (a.kind === "awacs" ? "AEW" : "K");
export const clsOf = (a: Asset): ShipCls | "" => a.cls ?? (a.kind === "carrier" ? "CVN" : "");
/** Ground category of a unit element (older maps: from the DCS type, SAM by default). */
export const catOf = (e: ThreatEl, aaa?: (unit: string) => boolean): UnitCat => e.cat ?? (aaa?.(e.unit) ? "aaa" : "sam");
/** Frame of an element for one viewer: its own coalition = friend, the other = hostile; older elements:
 *  units and targets hostile, the rest friendly unless they belong to the other coalition only. */
export function affOf(e: MEl, viewer: Coal): Aff {
  const own = (e as Base).own;
  if (own === "neutral") return "n";
  if (own) return own === viewer ? "f" : "h";
  if (e.t === "threat" || e.t === "target") return "h";
  return e.vis !== "all" && e.vis !== viewer ? "h" : "f";
}
/** Standard colours (19/12): friend blue, hostile red, neutral green; civilians grey. */
export const STD_COLORS: Record<Aff, string> = { f: "#4d8dff", h: "#ff2a3d", n: "#3fbf6a" };
/** Categories of the "Filtri" menu (Tommy 19/12): drawings, ground units (with sub-categories), naval units,
 *  support aircraft, FARP / JTAC / troops, targets and points, earlier days' Intel. */
export type FCat = "draw" | "ground" | "naval" | "support" | "farp" | "target" | "intel";
export const FCATS: FCat[] = ["target", "ground", "farp", "naval", "support", "draw", "intel"];
export const FARP_CATS: UnitCat[] = ["farp", "tacp", "inf"];
export function fcatOf(e: MEl): FCat {
  if (e.from === "intel") return "intel";
  if (e.t === "target" || e.t === "point") return "target";
  if (e.t === "threat") return FARP_CATS.includes(catOf(e)) ? "farp" : "ground";
  if (e.t === "asset") return isShip(e) ? "naval" : "support";
  return "draw";
}
export const NM = 18.52;          // map units (100 m) in one nautical mile
export const MAX_ELS = 400;

export const PRESETS: Record<Exclude<Preset, "">, { color: string; dash: "solid" | "dash" | "dot"; fill: "solid" | "hatch" | "none"; fo: number; shape: AreaShape; label: string }> = {
  faor: { color: "#49a8f5", dash: "solid", fill: "solid", fo: 0.07, shape: "poly", label: "FAOR" },
  cap: { color: "#4d8dff", dash: "dash", fill: "solid", fo: 0.1, shape: "track", label: "CAP" },
  aar: { color: "#2ec4d6", dash: "dash", fill: "solid", fo: 0.08, shape: "track", label: "AAR" },
  aew: { color: "#eceef1", dash: "dot", fill: "none", fo: 0, shape: "track", label: "AEW" },
  kill: { color: "#49a8f5", dash: "solid", fill: "hatch", fo: 0.12, shape: "rect", label: "KB" },
  roz: { color: "#ff2a3d", dash: "dash", fill: "hatch", fo: 0.12, shape: "poly", label: "ROZ" },
  mez: { color: "#ff2a3d", dash: "dash", fill: "solid", fo: 0.08, shape: "circle", label: "MEZ" },
  csar: { color: "#7fd36b", dash: "dash", fill: "solid", fo: 0.1, shape: "ellipse", label: "SAFE AREA" },
  lz: { color: "#f3b223", dash: "solid", fill: "none", fo: 0, shape: "rect", label: "LZ" },
  train: { color: "#9a9ea6", dash: "dash", fill: "solid", fo: 0.06, shape: "rect", label: "TRAINING AREA" },
  atz: { color: "#9cc4ff", dash: "dash", fill: "none", fo: 0, shape: "circle", label: "ATZ" },
  ctr: { color: "#9cc4ff", dash: "solid", fill: "solid", fo: 0.05, shape: "poly", label: "CTR" },
  tma: { color: "#9cc4ff", dash: "solid", fill: "none", fo: 0, shape: "poly", label: "TMA" },
  zp: { color: "#ff2a3d", dash: "solid", fill: "hatch", fo: 0.1, shape: "poly", label: "P" },
  zr: { color: "#f28a1c", dash: "solid", fill: "hatch", fo: 0.1, shape: "poly", label: "R" },
  zd: { color: "#f3b223", dash: "solid", fill: "hatch", fo: 0.08, shape: "poly", label: "D" },
};
export const BULL_STEPS = [10, 20, 25, 30, 50];
export const BASE_COLORS = { home: "#2bbf9a", alt: "#a8ebc9", other: "#9aa0a8" } as const;

// ---------- who sees what ----------
/** The elements one viewer may receive: all of them for who sees both sides (editor, "Vede tutto",
 *  everybody once the mission is over); otherwise the shared ones plus those of his coalition. */
export function visibleEls(els: MEl[], coal: Coal | null, all: boolean): MEl[] {
  if (all) return els;
  return els.filter((e) => e.vis === "all" || (coal && e.vis === coal));
}
/** The map as one viewer receives it. */
export const mapFor = (m: OpMap | undefined, coal: Coal | null, all: boolean): OpMap | undefined =>
  m?.on ? { ...m, els: visibleEls(m.els, coal, all).filter((e) => !e.hid && !m.off?.includes(e.from ?? "ed")) } : undefined;
/** "Solo il mio volo": what belongs to my flight plus what belongs to no flight. */
export const forFlight = (els: MEl[], flight: string | null) => (flight ? els.filter((e) => !e.flight || e.flight === flight) : els);

/** Saving from a wizard that doesn't see the other side: its elements stay as they were. */
export function keepSide(after: OpMap | undefined, before: OpMap | undefined, coalOk: (v: MVis) => boolean): OpMap | undefined {
  if (!before) return after;
  const hidden = before.els.filter((e) => !coalOk(e.vis));
  if (!after) return hidden.length ? { ...before, els: hidden } : undefined;
  return { ...after, els: [...after.els.filter((e) => coalOk(e.vis)), ...hidden] };
}

// ---------- names ----------
/** Next target name of a group: T1 → T1A, T1B… (Tommy: T number + element letter). */
export function nextTarget(els: MEl[], group: string): string {
  const used = new Set(els.filter((e): e is Target => e.t === "target" && e.group === group).map((e) => e.el));
  for (let i = 0; i < 26; i++) { const l = String.fromCharCode(65 + i); if (!used.has(l)) return l; }
  return String(used.size + 1);
}
/** Next free group number (T1, T2…). */
export function nextGroup(els: MEl[]): string {
  const n = els.filter((e): e is Target => e.t === "target").map((e) => +e.group.replace(/\D/g, "") || 0);
  return `T${(n.length ? Math.max(...n) : 0) + 1}`;
}

// ---------- measures ----------
const R = Math.PI / 180;
/** Great-circle distance in NM and true bearing from a to b. */
export function brgDist(a: LL, b: LL): { brg: number; nm: number } {
  const [p1, p2, dl] = [a[0] * R, b[0] * R, (b[1] - a[1]) * R];
  const y = Math.sin(dl) * Math.cos(p2), x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  const brg = (Math.atan2(y, x) / R + 360) % 360;
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2));
  return { brg, nm: d * 6371008.8 / 1852 };
}
/** Point at a distance (NM) and true bearing from a. */
export function dest(a: LL, brg: number, nm: number): LL {
  const d = nm * 1852 / 6371008.8, t = brg * R, p1 = a[0] * R, l1 = a[1] * R;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(t));
  const l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [p2 / R, l2 / R];
}
export const deg3 = (v: number) => String(Math.round(v) % 360).padStart(3, "0");
/** "BRG 245° · 38.4 NM" seen from the bullseye (BE in the coordinates of a point). */
export const beText = (be: LL, p: LL) => { const r = brgDist(be, p); return `${deg3(r.brg)}° / ${Math.round(r.nm)}`; };

// ---------- checks (the API stores only well-formed maps) ----------
const isLL = (v: unknown): v is LL => Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === "number" && Number.isFinite(x)) && Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 180;
const str = (v: unknown, n = 80) => (typeof v === "string" ? v.replace(/[\x00-\x1f]/g, " ").slice(0, n) : undefined);
const num = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined);
const COLOR = /^#[0-9a-f]{6}$/i;
const TYPES: ElType[] = ["target", "point", "line", "area", "hold", "bull", "note", "asset", "threat", "airway"];

/** Cleans what the wizard sends: unknown fields and broken elements are dropped. */
export function cleanMap(v: unknown): OpMap | undefined {
  if (!v || typeof v !== "object") return undefined;
  const m = v as Record<string, unknown>;
  const els: MEl[] = [];
  for (const raw of Array.isArray(m.els) ? m.els.slice(0, MAX_ELS) : []) {
    const e = cleanEl(raw); if (e) els.push(e);
  }
  const vw = (m.view ?? {}) as Record<string, unknown>;
  const view = cleanView(vw);
  const list = (v: unknown) => (Array.isArray(v) ? [...new Set(v.flatMap((x) => (str(x, 80) ? [str(x, 80)!] : [])))].slice(0, 20) : undefined);
  const fleets = Array.isArray(m.fleets) ? (m.fleets as unknown[]).flatMap((f) => { const x = f as Record<string, unknown>; const id = str(x?.id, 24); return id ? [{ id, code: str(x.code, 8), name: str(x.name, 30) }] : []; }).slice(0, 40) : undefined;
  const off = Array.isArray(m.off) ? [...new Set((m.off as unknown[]).filter((x): x is Origin => x === "ed" || x === "miz" || x === "intel"))] : undefined;
  const ids = (v: unknown, max: number, len: number) => (Array.isArray(v) ? [...new Set(v.flatMap((x) => (str(x, len) ? [str(x, len)!] : [])))].slice(0, max) : undefined);
  const base = ids(m.base, MAX_ELS, 24), seen = ids(m.seen, 2000, 80);
  return { on: m.on === true, els, off, ...(base ? { base } : {}), ...(seen ? { seen } : {}), homes: list(m.homes) ?? (str(m.home) ? [str(m.home)!] : []), alts: list(m.alts) ?? (str(m.alt) ? [str(m.alt)!] : []), view, fleets };
}
/** A display setting from the wizard or from a pilot's browser. */
export function cleanView(vw: Record<string, unknown>): MapView {
  return { op: num(vw.op, 0.2, 1) ?? DEFAULT_VIEW.op, size: num(vw.size, 0.5, 2) ?? DEFAULT_VIEW.size, apNames: vw.apNames === "dcs" || vw.apNames === "none" ? vw.apNames : "icao", labels: vw.labels !== false,
    style: vw.style === "sand" || vw.style === "green" ? vw.style : "grey", dark: num(vw.dark, 0, 1) ?? DEFAULT_VIEW.dark, fleet: num(vw.fleet, 0, 3) ?? DEFAULT_VIEW.fleet, colors: vw.colors === "std" ? "std" : "own", details: vw.details !== false, base: cleanBase(vw.base) };
}
export function cleanBase(v: unknown): MapBase | undefined {
  if (!v || typeof v !== "object") return undefined;
  const b = v as Record<string, unknown>, bool = (x: unknown) => (typeof x === "boolean" ? x : undefined), o: MapBase = {};
  const put = <K extends keyof MapBase>(k: K, x: MapBase[K] | undefined) => { if (x !== undefined) o[k] = x; };
  put("bg", MAP_BGS.find((k) => k === b.bg)); put("op", num(b.op, 0.2, 1)); put("txt", num(b.txt, 0.7, 2)); put("hl", num(b.hl, 0.1, 1));
  put("now", bool(b.now)); put("det", bool(b.det)); put("grid", bool(b.grid));
  for (const k of CHART_LAYERS) {
    const l = b[k] as Record<string, unknown> | undefined; if (!l || typeof l !== "object") continue;
    const q: LayerSet = {}, op = num(l.op, 0.1, 1);
    if (bool(l.on) !== undefined) q.on = bool(l.on); if (bool(l.lab) !== undefined) q.lab = bool(l.lab); if (op !== undefined) q.op = op;
    if (Object.keys(q).length) o[k] = q;
  }
  return Object.keys(o).length ? o : undefined;
}
function cleanPv(v: unknown): Area["pv"] {
  if (!v || typeof v !== "object") return undefined;
  const p = v as Record<string, unknown>;
  return { color: typeof p.color === "string" && COLOR.test(p.color) ? p.color : undefined, dash: p.dash === "solid" || p.dash === "dash" || p.dash === "dot" ? p.dash : undefined,
    fill: p.fill === "solid" || p.fill === "hatch" || p.fill === "none" ? p.fill : undefined, fo: num(p.fo, 0, 0.6) };
}
function cleanEl(v: unknown): MEl | null {
  if (!v || typeof v !== "object") return null;
  const e = v as Record<string, unknown>;
  const t = e.t as ElType; if (!TYPES.includes(t)) return null;
  const base = {
    id: str(e.id, 24) || Math.random().toString(36).slice(2, 10), vis: (e.vis === "blue" || e.vis === "red" ? e.vis : "all") as MVis,
    name: str(e.name), color: typeof e.color === "string" && COLOR.test(e.color) ? e.color : undefined,
    c0: typeof e.c0 === "string" && COLOR.test(e.c0) ? e.c0 : undefined,
    w: num(e.w, 0.5, 4), op: num(e.op, 0.2, 1), flight: str(e.flight, 24), src: str(e.src, 120),
    own: (e.own === "blue" || e.own === "red" || e.own === "neutral" ? e.own : undefined) as Own | undefined,
    bo: num(e.bo, 0, 1), co: num(e.co, 0, 1), sz: num(e.sz, 0.5, 2),
    hide: Array.isArray(e.hide) ? [...new Set((e.hide as unknown[]).filter((h): h is Hide => h === "b" || h === "c" || h === "t"))] : undefined,
    from: (e.from === "miz" || e.from === "intel" ? e.from : undefined) as Origin | undefined, miz: str(e.miz, 80), iref: str(e.iref, 40),
    hid: e.hid === true ? true : undefined,
  };
  const pts = Array.isArray(e.pts) ? (e.pts as unknown[]).filter(isLL).slice(0, 200) : [];
  const at = isLL(e.at) ? e.at : null;
  switch (t) {
    case "target": return at ? { ...base, t, at, group: str(e.group, 8) || "T1", el: str(e.el, 4) || "A", desc: str(e.desc, 300), intel: str(e.intel, 40) } : null;
    case "point": return at ? { ...base, t, at, kind: (["ip", "cp", "wp", "fix", "fixr", "rnav", "pt"].includes(e.kind as string) ? e.kind : "pt") as PointKind, alt: str(e.alt, 20),
      state: (["active", "unconfirmed", "destroyed"].includes(e.state as string) ? e.state : undefined) as ThreatState | undefined } : null;
    case "line": return pts.length >= 2 ? { ...base, t, pts, style: (["solid", "dash", "dot", "dashdot", "route", "flot", "feba", "fscl", "pl", "bnd", "corr", "corrd", "geo"].includes(e.style as string) ? e.style : "solid") as LineStyle, arrows: num(e.arrows, 0, 5) } : null;
    case "area": {
      const shape = (["poly", "rect", "circle", "ellipse", "track"].includes(e.shape as string) ? e.shape : "poly") as AreaShape;
      const need = shape === "poly" ? 3 : shape === "rect" || shape === "track" ? 2 : 1;
      if (pts.length < need) return null;
      return { ...base, t, shape, pts, r: num(e.r, 0.05, 500), ry: num(e.ry, 0.05, 500), rot: num(e.rot, -360, 360), preset: (typeof e.preset === "string" && e.preset in PRESETS ? e.preset : "") as Preset,
        dash: e.dash === "dash" || e.dash === "dot" ? e.dash : "solid", fill: e.fill === "hatch" || e.fill === "none" ? e.fill : "solid", fo: num(e.fo, 0, 0.6), alt: str(e.alt, 30), pv: cleanPv(e.pv) };
    }
    case "hold": return at ? { ...base, t, at, inbound: num(e.inbound, 0, 360) ?? 0, side: e.side === "L" ? "L" : "R", leg: str(e.leg, 12) || "1 min", alt: str(e.alt, 20) } : null;
    case "bull": return at ? { ...base, t, at, step: BULL_STEPS.includes(e.step as number) ? (e.step as number) : 20, n: Math.round(num(e.n, 1, 10) ?? 3) } : null;
    case "note": return at && str(e.text, 300) ? { ...base, t, at, text: str(e.text, 300)!, off: Array.isArray(e.off) && e.off.length === 2 && e.off.every((x) => typeof x === "number") ? [num(e.off[0], -600, 600)!, num(e.off[1], -600, 600)!] : undefined, link: str(e.link, 60) } : null;
    case "asset": {
      if (!at) return null;
      const o = e.orbit as Record<string, unknown> | undefined;
      return { ...base, t, at, kind: (["air", "ship", "tanker", "awacs", "carrier"].includes(e.kind as string) ? e.kind : "air") as AssetKind, callsign: str(e.callsign, 40) ?? "", type: str(e.type, 40), freq: str(e.freq, 20), tacan: str(e.tacan, 12), alt: str(e.alt, 20), info: str(e.info, 120), hdg: num(e.hdg, 0, 360),
        role: AIR_ROLES.includes(e.role as AirRole) ? (e.role as AirRole) : undefined, cls: SHIP_CLS.includes(e.cls as ShipCls) ? (e.cls as ShipCls) : undefined,
        chan: str(e.chan, 24), spd: str(e.spd, 12), icls: str(e.icls, 12), link4: str(e.link4, 20), brc: num(e.brc, 0, 360), fleet: str(e.fleet, 24), dcs: str(e.dcs, 80),
        orbit: o && typeof o === "object" ? { side: o.side === "L" ? "L" : "R", crs: num(o.crs, 0, 360) ?? 0, leg: num(o.leg, 2, 80) } : undefined,
        state: (["unconfirmed", "destroyed"].includes(e.state as string) ? e.state : undefined) as ThreatState | undefined, approx: e.approx === true || undefined };
    }
    case "threat": return at && str(e.unit, 60) !== undefined ? { ...base, t, at, unit: str(e.unit, 60) ?? "", r: num(e.r, 0.1, 300), acq: e.acq === true, state: (["unconfirmed", "destroyed"].includes(e.state as string) ? e.state : "active") as ThreatState, intel: str(e.intel, 40),
      cat: UNIT_CATS.includes(e.cat as UnitCat) ? (e.cat as UnitCat) : undefined, approx: e.approx === true || undefined, showName: e.showName === true || undefined, dcs: str(e.dcs, 80),
      units: Array.isArray(e.units) ? (e.units as unknown[]).flatMap((u) => { const x = u as Record<string, unknown>; const ty = str(x?.type, 60), n = num(x?.n, 1, 999); return ty && n ? [{ type: ty, n: Math.round(n) }] : []; }).slice(0, 40) : undefined,
      rings: Array.isArray(e.rings) ? (e.rings as unknown[]).flatMap((r) => (str(r, 60) ? [str(r, 60)!] : [])).slice(0, 20) : undefined } : null;
    case "airway": return pts.length >= 2 ? { ...base, t, pts, des: str(e.des, 10) || "—", level: e.level === "L" ? "L" : "H", mea: str(e.mea, 10) } : null;
  }
  return null;
}
