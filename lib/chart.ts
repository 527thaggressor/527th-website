// Chart layers of the Intel map (Tommy 26-27/12/2026): airways, waypoints, terminal waypoints, SID/STAR of the
// airfields and airspaces of every DCS theatre, read from /api/zone/chart by who is signed in (lib/chart-data.ts). For simulation only.
// Here the data and what the cards say about it; lib/chart-draw.ts draws it.
import type { Theatre } from "./dcs-maps.ts";
import type { ChartLayer, LayerSet, MapBase, MapBg } from "./intel-map.ts";
import { hasDcsMap } from "./map-tiles.ts";

/** Waypoint: DCS east and north in metres, latitude, longitude; terminal ones also the airfields and what for. */
export type Pt = [number, number, number, number, string?, string?];
/** Airway leg: from, to, lower and upper limit (ft), country, distance, direction (1 = from → to, -1 = back, 0 = both,
 *  null = not known), magnetic track there and back, levels there and back (O odd, E even), track from the chart, navigation, closed today. */
export type Leg = [string, string, number | null, number | null, string, number, number | null, number | null, number | null, string | null, string | null, number?, (string | null)?, number?];
/** Navaid: type, frequency, channel, name, note. */
export type NavInfo = [string, string?, string?, string?, string?];
export type ChartFile = { pts: Record<string, Pt>; aw: Record<string, Leg[]>; tp: Record<string, Pt>; cp: string[]; nv: Record<string, NavInfo>; nav: Record<string, string>; ss: Record<string, Record<string, number>>; ap: Record<string, string> };
export type Airspace = { n: string; k: "R" | "D" | "C"; t: string; c: string; s?: string; lo: string; hi: string; p: number[] };
/** Airways that share the same leg are drawn once. dir / track / levels are seen from a to b. */
export type Seg = { a: string; b: string; nm: number; l: { n: string; leg: Leg; dir: number | null; there: number | null; back: number | null; pt: string | null; pb: string | null }[] };
export type Chart = ChartFile & { segs: Seg[]; must: Set<string> };

const PAST: Record<string, string> = { germania: "1985", normandia: "1944", manica: "1944" };
/** Year of the theatres set in the past: the selector "1985 / Today". */
export const pastOf = (T: Theatre) => PAST[T.id];
/** 1944 had no airways or waypoints: only the background and the airfields. */
export const noChart = (T: Theatre, b: MapBase | undefined) => pastOf(T) === "1944" && !b?.now;
const suffix = (T: Theatre, past: boolean) => (past && T.id === "germania" ? "-1985" : "");

/** The menu's choices with the defaults: relief, nothing over it, the Berlin corridors on Germany 1985. */
export type Base = { bg: MapBg; op: number; txt: number; now: boolean; det: boolean; hl: number; grid: boolean } & Record<ChartLayer, Required<LayerSet>>;
export function baseOf(T: Theatre, b: MapBase = {}): Base {
  const past = !!pastOf(T) && !b.now, none = noChart(T, b), bg = b.bg === "dcs" && !hasDcsMap(T) ? "rel" : b.bg ?? "rel";
  const lay = (k: ChartLayer, op: number, on = false): Required<LayerSet> => ({ on: (b[k]?.on ?? on) && !(none && k !== "city") && !(k === "city" && (bg === "dcs" || bg === "topo")), lab: b[k]?.lab ?? true, op: b[k]?.op ?? op });
  return { bg, op: b.op ?? 1, txt: b.txt ?? 1, now: !past, det: b.det ?? true, hl: b.hl ?? 1, grid: b.grid ?? true,
    city: lay("city", 1), as: lay("as", 0.9, past && T.id === "germania"), aw: lay("aw", 1), wp: lay("wp", 1), tp: lay("tp", 1) };
}

const files = new Map<string, Promise<unknown>>();
function file<X>(url: string): Promise<X> {
  let p = files.get(url) as Promise<X> | undefined;
  if (!p) { p = fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return new Response(r.body!.pipeThrough(new DecompressionStream("gzip"))).json(); }); p.catch(() => files.delete(url)); files.set(url, p); }
  return p;
}
export function prepare(d: ChartFile): Chart {
  const by = new Map<string, Seg>();
  for (const [n, legs] of Object.entries(d.aw)) for (const g of legs) {
    const k = [g[0], g[1]].sort().join();
    let z = by.get(k); if (!z) by.set(k, (z = { a: g[0], b: g[1], nm: g[5], l: [] }));
    const f = g[0] === z.a;
    z.l.push({ n, leg: g, dir: g[6] == null ? null : f ? g[6] : -g[6] || 0, there: f ? g[7] : g[8], back: f ? g[8] : g[7], pt: f ? g[9] : g[10], pb: f ? g[10] : g[9] });
  }
  return { ...d, segs: [...by.values()], must: new Set(d.cp) };
}
const ready = new Map<string, Promise<Chart>>();
export function loadChart(T: Theatre, now: boolean): Promise<Chart> {
  const url = `/api/zone/chart?f=${T.id}/chart${suffix(T, !now)}`;
  let p = ready.get(url); if (!p) { p = file<ChartFile>(url).then(prepare); p.catch(() => ready.delete(url)); ready.set(url, p); }
  return p;
}
export const loadAirspaces = (T: Theatre, now: boolean) => file<Airspace[]>(`/api/zone/chart?f=${T.id}/airspaces${suffix(T, !now)}`);

// ---------- altitudes ----------
/** Countries with the minimum altitude already in the leg (the others give the lower limit). */
const MIN_ALT = /^(CX|JO|LB|EG|PL|SX|AX|OX|NL|BE|LU|CZ|AZ|BG|RO|MD|FI|W8|W9|UA|GB)/;
export const minAlt = (c: string) => MIN_ALT.test(c);
/** First odd or even level above the published lower limit. */
export function firstLevel(lo: number | null, parity: string | null): number | null {
  if (lo == null || !parity) return lo;
  const k = Math.ceil(lo / 1000); return ((k % 2 === 1) === (parity === "O") ? k : k + 1) * 1000;
}
/** Is an altitude a flight level, with the transition altitude of the country? */
export function isLevel(c: string, v: number | null): boolean {
  if (v == null) return false;
  if (/^(IR|E8|AZ|RO|MD|FI)$/.test(c)) return true;
  if (c === "RU" || c === "GB" || c === "FR") return v >= 5000;
  if (c === "UA") return v >= 11000;
  if (/^(SE|DK|NO)+$/.test(c)) return v >= (/NO/.test(c) ? 10000 : 6500);
  if (/^(NL|BE|LU)$/.test(c)) return v >= 6000;
  return c === "CZ" && v >= 8000;
}
export const fl = (v: number) => `FL${String(Math.round(v / 100)).padStart(3, "0")}`;
const short = (v: number) => (v >= 13000 ? fl(v) : String(v));
/** Minimum altitude written under the airway's name on the map. */
export function legAlt(e: Seg["l"][number]): string {
  const [, , lo, , c] = e.leg;
  if (e.dir == null) return "";
  if (c === "W8") return lo == null ? "" : lo >= 20000 ? fl(lo) : String(lo);
  if (c === "US") return lo == null ? "" : lo >= 18000 ? fl(lo) : String(lo);
  if (minAlt(c)) return lo == null ? "" : /^(EG|PL)$/.test(c) || isLevel(c, lo) ? fl(lo) : short(lo);
  const a = [e.dir !== -1 ? firstLevel(lo, e.pt) : null, e.dir !== 1 ? firstLevel(lo, e.pb) : null].filter((x): x is number => !!x);
  if (!a.length) return "";
  const v = Math.min(...a); return isLevel(c, v) ? fl(v) : short(v);
}
/** Names repeated in the data (two waypoints with the same name) end with an invisible sign. */
export const clean = (n: string) => n.replace(/\u200b/g, "");
export const ptOf = (d: Chart, n: string): Pt | undefined => d.pts[n] ?? d.tp[n];

/** What was clicked on the chart. */
export type Hit = { t: "wp" | "tp"; n: string } | { t: "aw"; n: string; leg: Leg } | { t: "as"; n: string; o: Airspace } | { t: "ap"; n: string; dcs: string };
export const sameHit = (a: Hit, b: Hit) => a.t === b.t && a.n === b.n;
