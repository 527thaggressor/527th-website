// DCS theatres drawn on the site (Intel map). Each theatre: its Transverse Mercator projection
// (from pydcs, dcs/terrain/<theatre>/projection.py) and the corners of the whole DCS map
// (south-west / north-east, from DCS Olympus mapBounds: they match pydcs where pydcs is up to date).
// Drawing data per theatre in public/maps/<id>/: geo.json (coast, borders, airfields from the game
// files), rilievo.webp (relief 500 m/px) and ril/ (relief blocks 125 m/px). Closer than that the
// relief is computed live from public elevation tiles (/api/map/dem). Design: Tommy, 6/12/2026.

export type Theatre = {
  id: string; names: string[];
  tm: { cm: number; fe: number; fn: number };
  bounds: { s: number; n: number; w: number; e: number };   // DCS x (north) and y (east), metres
  relief: { lo: { x: number; y: number; w: number; h: number }; hi: { res: number; ch: number; x0: number; y1: number; tiles: number[][] } };
  dem: { lon: [number, number]; lat: [number, number] };     // area served by /api/map/dem
};

export const THEATRES: Theatre[] = [{
  id: "pg", names: ["golfo persico", "persian gulf", "persiangulf", "golfo"],
  tm: { cm: 57, fe: 75755.99999999645, fn: -2894933.0000000377 },
  bounds: { s: -462078, n: 797666, w: -902401, e: 797799 },
  relief: { lo: { x: -1052401, y: 947666, w: 2000000, h: 1559500 }, hi: {"res": 125, "ch": 2048, "x0": -1052401, "y1": 947666, "tiles": [[0, 0, 2048, 2048], [0, 1, 2048, 2048], [0, 2, 2048, 2048], [0, 3, 2048, 2048], [0, 4, 2048, 2048], [0, 5, 2048, 2048], [0, 6, 2048, 2048], [0, 7, 1666, 2048], [1, 0, 2048, 2048], [1, 1, 2048, 2048], [1, 2, 2048, 2048], [1, 3, 2048, 2048], [1, 4, 2048, 2048], [1, 5, 2048, 2048], [1, 6, 2048, 2048], [1, 7, 1666, 2048], [2, 0, 2048, 2048], [2, 1, 2048, 2048], [2, 2, 2048, 2048], [2, 3, 2048, 2048], [2, 4, 2048, 2048], [2, 5, 2048, 2048], [2, 6, 2048, 2048], [2, 7, 1666, 2048], [3, 0, 2048, 2048], [3, 1, 2048, 2048], [3, 2, 2048, 2048], [3, 3, 2048, 2048], [3, 4, 2048, 2048], [3, 5, 2048, 2048], [3, 6, 2048, 2048], [3, 7, 1666, 2048], [4, 0, 2048, 2048], [4, 1, 2048, 2048], [4, 2, 2048, 2048], [4, 3, 2048, 2048], [4, 4, 2048, 2048], [4, 5, 2048, 2048], [4, 6, 2048, 2048], [4, 7, 1666, 2048], [5, 0, 2048, 2048], [5, 1, 2048, 2048], [5, 2, 2048, 2048], [5, 3, 2048, 2048], [5, 4, 2048, 2048], [5, 5, 2048, 2048], [5, 6, 2048, 2048], [5, 7, 1666, 2048], [6, 0, 2048, 190], [6, 1, 2048, 190], [6, 2, 2048, 190], [6, 3, 2048, 190], [6, 4, 2048, 190], [6, 5, 2048, 190], [6, 6, 2048, 190], [6, 7, 1666, 190]]} },
  dem: { lon: [44, 68], lat: [18, 36] },
}];

export const theatreOf = (name?: string | null) => {
  const n = (name ?? "").trim().toLowerCase();
  return n ? THEATRES.find((t) => t.names.some((x) => n === x || n.startsWith(x))) ?? null : null;
};

// --- Transverse Mercator on WGS84 (the DCS projections), metres <-> degrees ---
const A = 6378137, F = 1 / 298.257223563, E2 = F * (2 - F), EP2 = E2 / (1 - E2), K0 = 0.9996, R = Math.PI / 180;
const e4 = E2 * E2, e6 = e4 * E2;
/** lat/lon -> DCS x (north) / y (east) in metres. */
export function toDcs(t: Theatre, lat: number, lon: number) {
  const l0 = t.tm.cm * R, p = lat * R, l = lon * R;
  const N = A / Math.sqrt(1 - E2 * Math.sin(p) ** 2), T = Math.tan(p) ** 2, C = EP2 * Math.cos(p) ** 2, Aa = Math.cos(p) * (l - l0);
  const M = A * ((1 - E2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * p - (3 * E2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * p) + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * p) - (35 * e6 / 3072) * Math.sin(6 * p));
  const y = K0 * N * (Aa + (1 - T + C) * Aa ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * EP2) * Aa ** 5 / 120) + t.tm.fe;
  const x = K0 * (M + N * Math.tan(p) * (Aa * Aa / 2 + (5 - T + 9 * C + 4 * C * C) * Aa ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * EP2) * Aa ** 6 / 720)) + t.tm.fn;
  return { x, y };
}
/** DCS x (north) / y (east) in metres -> [lat, lon]. */
export function fromDcs(t: Theatre, x: number, y: number): [number, number] {
  const l0 = t.tm.cm * R, M = (x - t.tm.fn) / K0, mu = M / (A * (1 - E2 / 4 - 3 * e4 / 64 - 5 * e6 / 256)), e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
  const N1 = A / Math.sqrt(1 - E2 * Math.sin(p1) ** 2), T1 = Math.tan(p1) ** 2, C1 = EP2 * Math.cos(p1) ** 2, R1 = A * (1 - E2) / (1 - E2 * Math.sin(p1) ** 2) ** 1.5, D = (y - t.tm.fe) / (N1 * K0);
  const lat = p1 - (N1 * Math.tan(p1) / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * EP2) * D ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * EP2 - 3 * C1 * C1) * D ** 6 / 720);
  const lon = l0 + (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * EP2 + 24 * T1 * T1) * D ** 5 / 120) / Math.cos(p1);
  return [lat / R, lon / R];
}
export const insideMap = (t: Theatre, lat: number, lon: number) => { const d = toDcs(t, lat, lon); return d.x >= t.bounds.s && d.x <= t.bounds.n && d.y >= t.bounds.w && d.y <= t.bounds.e; };

// Intel colours (Tommy 6/12): enemy red by default, friendly blue; five shades each, or any colour.
export const INTEL_PALETTE = {
  e: [["#e5202e", "Rosso", "Red"], ["#f2552c", "Rosso arancio", "Red orange"], ["#9e1424", "Rosso scuro", "Dark red"], ["#d6246e", "Cremisi", "Crimson"], ["#8e3cc8", "Viola", "Purple"]],
  a: [["#2f6fe0", "Blu", "Blue"], ["#49a8f5", "Azzurro", "Light blue"], ["#2ec4d6", "Ciano", "Cyan"], ["#2bbf9a", "Verde acqua", "Teal"], ["#7fd36b", "Verde chiaro", "Light green"]],
} as const;
export const intelColor = (x: { side?: "e" | "a"; color?: string }) => x.color || INTEL_PALETTE[x.side ?? "e"][0][0];
