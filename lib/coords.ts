// Coordinates as DCS shows them (F10 map and cockpits): MGRS, DMS, DMS precise,
// DDM (F/A-18 precise), decimal degrees. Parse any of them, write all of them.
// WGS84 / UTM, as DCS uses for MGRS.

export type LatLon = { lat: number; lon: number };
export type CoordFormat = "mgrs" | "dms" | "dmsp" | "ddm" | "dd";
export const COORD_FORMATS: { id: CoordFormat; it: string; en: string }[] = [
  { id: "mgrs", it: "MGRS", en: "MGRS" }, { id: "dms", it: "Gradi min sec", en: "Deg min sec" }, { id: "dmsp", it: "Gradi min sec precisi", en: "Deg min sec precise" },
  { id: "ddm", it: "Gradi min decimali", en: "Deg decimal min" }, { id: "dd", it: "Gradi decimali", en: "Decimal degrees" },
];

const A = 6378137, F = 1 / 298.257223563, K0 = 0.9996, E2 = F * (2 - F), EP2 = E2 / (1 - E2);
const rad = (d: number) => (d * Math.PI) / 180, deg = (r: number) => (r * 180) / Math.PI;
const BANDS = "CDEFGHJKLMNPQRSTUVWX";
const SET_COL = ["ABCDEFGH", "JKLMNPQR", "STUVWXYZ"];
const SET_ROW = ["ABCDEFGHJKLMNPQRSTUV", "FGHJKLMNPQRSTUVABCDE"];

function zoneOf(lat: number, lon: number) {
  let z = Math.floor((lon + 180) / 6) + 1;
  if (lat >= 56 && lat < 64 && lon >= 3 && lon < 12) z = 32;
  if (lat >= 72 && lat < 84) { if (lon >= 0 && lon < 9) z = 31; else if (lon >= 9 && lon < 21) z = 33; else if (lon >= 21 && lon < 33) z = 35; else if (lon >= 33 && lon < 42) z = 37; }
  return z;
}
function mArc(phi: number) {
  return A * ((1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256) * phi - ((3 * E2) / 8 + (3 * E2 ** 2) / 32 + (45 * E2 ** 3) / 1024) * Math.sin(2 * phi)
    + ((15 * E2 ** 2) / 256 + (45 * E2 ** 3) / 1024) * Math.sin(4 * phi) - ((35 * E2 ** 3) / 3072) * Math.sin(6 * phi));
}
export function toUtm({ lat, lon }: LatLon) {
  const zone = zoneOf(lat, lon), lon0 = rad((zone - 1) * 6 - 180 + 3);
  const phi = rad(lat), n = A / Math.sqrt(1 - E2 * Math.sin(phi) ** 2), t = Math.tan(phi) ** 2, c = EP2 * Math.cos(phi) ** 2, a = Math.cos(phi) * (rad(lon) - lon0);
  const e = K0 * n * (a + ((1 - t + c) * a ** 3) / 6 + ((5 - 18 * t + t ** 2 + 72 * c - 58 * EP2) * a ** 5) / 120) + 500000;
  let no = K0 * (mArc(phi) + n * Math.tan(phi) * (a ** 2 / 2 + ((5 - t + 9 * c + 4 * c ** 2) * a ** 4) / 24 + ((61 - 58 * t + t ** 2 + 600 * c - 330 * EP2) * a ** 6) / 720));
  if (lat < 0) no += 10000000;
  return { zone, e, n: no, band: BANDS[Math.min(19, Math.max(0, Math.floor((lat + 80) / 8)))] };
}
export function fromUtm(zone: number, e: number, n: number, south: boolean): LatLon {
  const x = e - 500000, y = south ? n - 10000000 : n;
  const m = y / K0, mu = m / (A * (1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256));
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const p = mu + ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) + ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) + ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) + ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
  const n1 = A / Math.sqrt(1 - E2 * Math.sin(p) ** 2), t1 = Math.tan(p) ** 2, c1 = EP2 * Math.cos(p) ** 2, r1 = (A * (1 - E2)) / (1 - E2 * Math.sin(p) ** 2) ** 1.5, d = x / (n1 * K0);
  const lat = p - ((n1 * Math.tan(p)) / r1) * (d ** 2 / 2 - ((5 + 3 * t1 + 10 * c1 - 4 * c1 ** 2 - 9 * EP2) * d ** 4) / 24 + ((61 + 90 * t1 + 298 * c1 + 45 * t1 ** 2 - 252 * EP2 - 3 * c1 ** 2) * d ** 6) / 720);
  const lon = rad((zone - 1) * 6 - 180 + 3) + (d - ((1 + 2 * t1 + c1) * d ** 3) / 6 + ((5 - 2 * c1 + 28 * t1 - 3 * c1 ** 2 + 8 * EP2 + 24 * t1 ** 2) * d ** 5) / 120) / Math.cos(p);
  return { lat: deg(lat), lon: deg(lon) };
}

export function toMgrs(p: LatLon, digits = 5) {
  const u = toUtm(p);
  const set = (u.zone - 1) % 3;
  const col = SET_COL[set][Math.floor(u.e / 100000) - 1];
  const row = SET_ROW[(u.zone - 1) % 2][Math.floor(u.n / 100000) % 20];
  const k = 10 ** (5 - digits);
  const pad = (v: number) => String(Math.floor((v % 100000) / k)).padStart(digits, "0");
  return `${u.zone}${u.band} ${col}${row} ${pad(u.e)} ${pad(u.n)}`;
}
export function fromMgrs(s: string): LatLon | null {
  const m = /^\s*(\d{1,2})\s*([C-HJ-NP-X])\s*([A-HJ-NP-Z])([A-HJ-NP-V])\s*(\d+)\s*(\d*)\s*$/i.exec(s);
  if (!m) return null;
  const zone = +m[1], band = m[2].toUpperCase();
  const digits = m[5] + m[6];
  if (digits.length % 2) return null;
  const h = digits.length / 2, k = 10 ** (5 - h);
  const e = (SET_COL[(zone - 1) % 3].indexOf(m[3].toUpperCase()) + 1) * 100000 + Number(digits.slice(0, h) || 0) * k + k / 2 * (h < 5 ? 1 : 0);
  let n = SET_ROW[(zone - 1) % 2].indexOf(m[4].toUpperCase()) * 100000 + Number(digits.slice(h) || 0) * k + k / 2 * (h < 5 ? 1 : 0);
  if (e < 100000 || n < 0) return null;
  // Northing repeats every 2000 km: pick the cycle that falls in the latitude band.
  const south = band < "N";
  const bandLat = (BANDS.indexOf(band) * 8 - 80) + 4;
  const target = toUtm({ lat: bandLat, lon: (zone - 1) * 6 - 180 + 3 }).n;
  while (n < target - 1000000) n += 2000000;
  return fromUtm(zone, e, n, south);
}

const hemi = (v: number, pos: string, neg: string) => (v < 0 ? neg : pos);
function dms(v: number, secDec: number) {
  const a = Math.abs(v); let d = Math.floor(a), m = Math.floor((a - d) * 60);
  let s = +((((a - d) * 60 - m) * 60).toFixed(secDec));
  if (s >= 60) { s = 0; m++; } if (m >= 60) { m = 0; d++; }
  return { d, m, s };
}
export function formatCoord(p: LatLon, f: CoordFormat): string {
  if (f === "mgrs") return toMgrs(p);
  if (f === "dd") return `${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}`;
  const one = (v: number, isLat: boolean) => {
    const h = isLat ? hemi(v, "N", "S") : hemi(v, "E", "W"), w = isLat ? 2 : 3;
    if (f === "ddm") { const a = Math.abs(v), d = Math.floor(a), m = (a - d) * 60; return `${h} ${String(d).padStart(w, "0")}°${m.toFixed(4).padStart(7, "0")}'`; }
    const x = dms(v, f === "dmsp" ? 2 : 0);
    return `${h} ${String(x.d).padStart(w, "0")}°${String(x.m).padStart(2, "0")}'${f === "dmsp" ? x.s.toFixed(2).padStart(5, "0") : String(x.s).padStart(2, "0")}"`;
  };
  return `${one(p.lat, true)} ${one(p.lon, false)}`;
}

/** Reads MGRS, DMS (with or without decimals), DDM or decimal degrees; hemisphere before or after. */
export function parseCoord(input: string): LatLon | null {
  const s = input.trim().replace(/,/g, " ").replace(/\s+/g, " ");
  if (!s) return null;
  const mg = fromMgrs(s);
  if (mg && /[a-z]/i.test(s.slice(0, 4))) return mg;
  const toks = s.toUpperCase().replace(/[°'"′″]/g, " ").replace(/([NSEW])/g, " $1 ").trim().split(/\s+/);
  const parts: { h?: string; nums: number[] }[] = [];
  let cur: { h?: string; nums: number[] } = { nums: [] };
  for (const t of toks) {
    if (/^[NSEW]$/.test(t)) {
      if (cur.nums.length) { cur.h ??= t; parts.push(cur); cur = { nums: [] }; }
      else cur.h = t;
    } else if (/^-?\d+(\.\d+)?$/.test(t)) cur.nums.push(+t);
    else return null;
  }
  if (cur.nums.length) parts.push(cur);
  let pair = parts;
  if (parts.length === 1 && !parts[0].h && parts[0].nums.length % 2 === 0) {
    const n = parts[0].nums, h = n.length / 2;
    pair = [{ nums: n.slice(0, h) }, { nums: n.slice(h) }];
  }
  if (pair.length !== 2) return null;
  const val = (p: { h?: string; nums: number[] }) => {
    const [d, m = 0, sec = 0] = p.nums;
    if (p.nums.length > 3 || m >= 60 || sec >= 60) return NaN;
    const v = Math.abs(d) + m / 60 + sec / 3600;
    return (p.h === "S" || p.h === "W" || d < 0) ? -v : v;
  };
  let [a, b] = pair;
  if (a.h === "E" || a.h === "W" || b.h === "N" || b.h === "S") [a, b] = [b, a];
  const lat = val(a), lon = val(b);
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}
