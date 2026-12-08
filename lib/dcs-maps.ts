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
  relief: { lo: { x: number; y: number; w: number; h: number }; hi?: { res: number; ch: number; x0: number; y1: number; tiles: number[][] } };
  dem: { lon: [number, number]; lat: [number, number] };     // area served by /api/map/dem
};

export const THEATRES: Theatre[] = [{
  id: "pg", names: ["golfo persico", "persian gulf", "persiangulf", "golfo"],
  tm: { cm: 57, fe: 75755.99999999645, fn: -2894933.0000000377 },
  bounds: { s: -462078, n: 797666, w: -902401, e: 797799 },
  relief: { lo: { x: -1052401, y: 947666, w: 2000000, h: 1559500 }, hi: {"res": 125, "ch": 2048, "x0": -1052401, "y1": 947666, "tiles": [[0, 0, 2048, 2048], [0, 1, 2048, 2048], [0, 2, 2048, 2048], [0, 3, 2048, 2048], [0, 4, 2048, 2048], [0, 5, 2048, 2048], [0, 6, 2048, 2048], [0, 7, 1666, 2048], [1, 0, 2048, 2048], [1, 1, 2048, 2048], [1, 2, 2048, 2048], [1, 3, 2048, 2048], [1, 4, 2048, 2048], [1, 5, 2048, 2048], [1, 6, 2048, 2048], [1, 7, 1666, 2048], [2, 0, 2048, 2048], [2, 1, 2048, 2048], [2, 2, 2048, 2048], [2, 3, 2048, 2048], [2, 4, 2048, 2048], [2, 5, 2048, 2048], [2, 6, 2048, 2048], [2, 7, 1666, 2048], [3, 0, 2048, 2048], [3, 1, 2048, 2048], [3, 2, 2048, 2048], [3, 3, 2048, 2048], [3, 4, 2048, 2048], [3, 5, 2048, 2048], [3, 6, 2048, 2048], [3, 7, 1666, 2048], [4, 0, 2048, 2048], [4, 1, 2048, 2048], [4, 2, 2048, 2048], [4, 3, 2048, 2048], [4, 4, 2048, 2048], [4, 5, 2048, 2048], [4, 6, 2048, 2048], [4, 7, 1666, 2048], [5, 0, 2048, 2048], [5, 1, 2048, 2048], [5, 2, 2048, 2048], [5, 3, 2048, 2048], [5, 4, 2048, 2048], [5, 5, 2048, 2048], [5, 6, 2048, 2048], [5, 7, 1666, 2048], [6, 0, 2048, 190], [6, 1, 2048, 190], [6, 2, 2048, 190], [6, 3, 2048, 190], [6, 4, 2048, 190], [6, 5, 2048, 190], [6, 6, 2048, 190], [6, 7, 1666, 190]]} },
  dem: { lon: [44, 68], lat: [18, 36] },
},
// The other theatres (Tommy 8/12/2026): made by scripts/maps/build_theatre.py, relief image only (500 m/px),
// closer than that the live relief. Edges from Olympus widened to the game's airfields: check in F10.
{
  id: "caucaso", names: ["caucaso", "caucasus"],
  tm: {cm: 33, fe: -99516.9999999732, fn: -4998114.999999984},
  bounds: {s: -599089, n: 380956, w: -560152, e: 1129829},
  relief: { lo: {x: -710152, y: 530956, w: 1990000, h: 1280000} },
  dem: {lon: [23, 53], lat: [36, 51]},
},
{
  id: "siria", names: ["siria", "syria"],
  tm: {cm: 39, fe: 282801.00000003993, fn: -3879865.9999999935},
  bounds: {s: -450311, n: 373087, w: -580015, e: 579999},
  relief: { lo: {x: -730015, y: 523087, w: 1460000, h: 1123500} },
  dem: {lon: [26, 46], lat: [28, 41]},
},
{
  id: "marianne", names: ["marianne", "isole marianne", "mariana", "marianas", "mariana islands", "marianaislands"],
  tm: {cm: 147, fe: 238417.99999989968, fn: -1491840.000000048},
  bounds: {s: -300005, n: 999969, w: -1000027, e: 499993},
  relief: { lo: {x: -1150027, y: 1149969, w: 1800000, h: 1600000} },
  dem: {lon: [132, 153], lat: [8, 25]},
},
{
  id: "nevada", names: ["nevada", "nttr"],
  tm: {cm: -117, fe: -193996.80999964548, fn: -4410028.063999966},
  bounds: {s: -599602, n: 0, w: -449601, e: 224837},
  relief: { lo: {x: -599601, y: 150000, w: 974500, h: 899500} },
  dem: {lon: [-123, -109], lat: [31, 43]},
},
{
  id: "falkland", names: ["falkland", "falklands", "south atlantic", "atlantico del sud", "atlantico meridionale"],
  tm: {cm: -57, fe: 147639.99999997593, fn: 5815417.000000032},
  bounds: {s: -571720, n: 359967, w: -1481973, e: 978431},
  relief: { lo: {x: -1631973, y: 509967, w: 2760500, h: 1231500} },
  dem: {lon: [-87, -39], lat: [-60, -44]},
},
{
  id: "normandia", names: ["normandia", "normandy"],
  tm: {cm: -3, fe: -195526.00000000204, fn: -5484812.999999951},
  bounds: {s: -148842, n: 259644, w: -216119, e: 302979},
  relief: { lo: {x: -366119, y: 409644, w: 819000, h: 708500} },
  dem: {lon: [-7, 8], lat: [45, 55]},
},
{
  id: "manica", names: ["manica", "the channel", "thechannel", "channel", "canale della manica"],
  tm: {cm: 3, fe: 99376.00000000288, fn: -5636889.00000001},
  bounds: {s: -141655, n: 118522, w: -167464, e: 133777},
  relief: { lo: {x: -317464, y: 268522, w: 601000, h: 560000} },
  dem: {lon: [-5, 7], lat: [47, 55]},
},
{
  id: "sinai", names: ["sinai", "sinaimap"],
  tm: {cm: 33, fe: 169221.9999999585, fn: -3325312.9999999693},
  bounds: {s: -449688, n: 480547, w: -242824, e: 559665},
  relief: { lo: {x: -392824, y: 630547, w: 1102500, h: 1230000} },
  dem: {lon: [25, 40], lat: [23, 37]},
},
{
  id: "afghanistan", names: ["afghanistan"],
  tm: {cm: 63, fe: -300150.0, fn: -3759657.0},
  bounds: {s: -528490, n: 532000, w: -534000, e: 757000},
  relief: { lo: {x: -684000, y: 682000, w: 1591000, h: 1360500} },
  dem: {lon: [57, 78], lat: [26, 42]},
},
{
  id: "iraq", names: ["iraq"],
  tm: {cm: 45, fe: 72290.00000004497, fn: -3680057.0},
  bounds: {s: -355188, n: 393090, w: -427129, e: 866254},
  relief: { lo: {x: -577129, y: 543090, w: 1593500, h: 1048500} },
  dem: {lon: [36, 57], lat: [27, 40]},
},
{
  id: "germania", names: ["germania", "germany", "germany cw", "germanycw", "germania guerra fredda", "cold war germany"],
  tm: {cm: 21, fe: 35427.619999985734, fn: -6061633.128000011},
  bounds: {s: -649876, n: 182897, w: -1028351, e: -281021},
  relief: { lo: {x: -1178351, y: 332897, w: 1047500, h: 1133000} },
  dem: {lon: [0, 20], lat: [45, 59]},
},
{
  id: "kola", names: ["kola", "penisola di kola"],
  tm: {cm: 21, fe: -62702.00000000087, fn: -7543624.999999979},
  bounds: {s: -308453, n: 584055, w: -387664, e: 996710},
  relief: { lo: {x: -537664, y: 734055, w: 1684500, h: 1192500} },
  dem: {lon: [4, 59], lat: [60, 76]},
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
  // The series loses metres far from the central meridian (Falklands, Germany, Kola): a few corrections with
  // the forward formula, which is exact, bring it back under a centimetre.
  let la = lat / R, lo = lon / R;
  for (let i = 0; i < 8; i++) { const b = toDcs(t, la, lo); la -= (b.x - x) / 111320; lo -= (b.y - y) / (111320 * Math.cos(la * R)); }
  return [la, lo];
}
export const insideMap = (t: Theatre, lat: number, lon: number) => { const d = toDcs(t, lat, lon); return d.x >= t.bounds.s && d.x <= t.bounds.n && d.y >= t.bounds.w && d.y <= t.bounds.e; };

// Intel colours (Tommy 6/12): enemy red by default, friendly blue; five shades each, or any colour.
export const INTEL_PALETTE = {
  e: [["#e5202e", "Rosso", "Red"], ["#f2552c", "Rosso arancio", "Red orange"], ["#9e1424", "Rosso scuro", "Dark red"], ["#d6246e", "Cremisi", "Crimson"], ["#8e3cc8", "Viola", "Purple"]],
  a: [["#2f6fe0", "Blu", "Blue"], ["#49a8f5", "Azzurro", "Light blue"], ["#2ec4d6", "Ciano", "Cyan"], ["#2bbf9a", "Verde acqua", "Teal"], ["#7fd36b", "Verde chiaro", "Light green"]],
} as const;
export const intelColor = (x: { side?: "e" | "a"; color?: string }) => x.color || INTEL_PALETTE[x.side ?? "e"][0][0];
