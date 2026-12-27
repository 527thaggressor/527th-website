// Backgrounds of the Intel map (Tommy 26-27/12/2026): relief, DCS map, topographic map, satellite, and the layer
// "cities and borders". The browser reads the public tiles straight from who serves them (nothing goes through
// Vercel) and draws each one on a canvas in the theatre's own projection, like the F10 map.
import { THEATRES, fromDcs, toDcs, type Theatre } from "./dcs-maps.ts";
import { palette, type MapLook } from "./map-style.ts";

export type Tile = { z: number; x: number; y: number };
export type Source = "rel" | "dcs" | "topo" | "sat" | "city";
type Def = { url: (t: Tile, T: Theatre) => string; alt?: (t: Tile) => string; min: number; max: number; size: number; dpr: number };

/** Theatres with the F10 map served by DCS Olympus, with the deepest zoom that covers them. */
const DCS_MAPS: Record<string, [string, number]> = {
  pg: ["persiangulf", 16], caucaso: ["caucasus", 16], siria: ["syria", 16], nevada: ["nevada", 16],
  marianne: ["marianasislands", 16], germania: ["GermanyCW", 15], normandia: ["Normandy", 16],
};
export const hasDcsMap = (T: Theatre) => !!DCS_MAPS[T.id];

const eox = (layer: string, ext: string) => (t: Tile) => `https://tiles.maps.eox.at/wmts/1.0.0/${layer}_3857/default/g/${t.z}/${t.y}/${t.x}.${ext}`;
/** size: pixels of a tile; dpr: how much of the screen's density to use (1 = all; 0 keeps the writing on the tiles readable). */
const DEF: Record<Source, Def> = {
  rel: { url: (t) => `https://tiles.mapterhorn.com/${t.z}/${t.x}/${t.y}.webp`, alt: (t) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${t.z}/${t.x}/${t.y}.png`, min: 3, max: 12, size: 512, dpr: 1 },
  dcs: { url: (t, T) => `https://maps.dcsolympus.com/maps/alt-${DCS_MAPS[T.id]?.[0]}/${t.z}/${t.x}/${t.y}.png`, min: 3, max: 16, size: 256, dpr: 0.5 },
  topo: { url: (t) => `https://tile.opentopomap.org/${t.z}/${t.x}/${t.y}.png`, min: 3, max: 15, size: 256, dpr: 0.3 },
  sat: { url: eox("s2cloudless-2025", "jpg"), min: 3, max: 15, size: 256, dpr: 1 },
  city: { url: eox("overlay_bright", "png"), min: 3, max: 15, size: 256, dpr: 0.3 },
};

const R = Math.PI / 180;
export const tileLon = (x: number, z: number) => (x / 2 ** z) * 360 - 180;
export const tileLat = (y: number, z: number) => Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) / R;
const lonX = (lon: number, z: number) => ((lon + 180) / 360) * 2 ** z;
const latY = (lat: number, z: number) => ((1 - Math.asinh(Math.tan(lat * R)) / Math.PI) / 2) * 2 ** z;

/** The view on screen, in DCS metres: west / north corner, metres per CSS pixel, size in CSS pixels. */
export type View = { e: number; n: number; m: number; W: number; H: number };

/** Zoom whose tiles are at least as sharp as the screen. */
export function zoomFor(src: Source, T: Theatre, v: View, dpr: number): number {
  const d = DEF[src], [lat] = fromDcs(T, v.n - (v.H / 2) * v.m, v.e + (v.W / 2) * v.m);
  const mpp = v.m / (1 + (dpr - 1) * d.dpr), z = Math.log2((156543.03 * Math.cos(lat * R) * (256 / d.size)) / mpp);
  const max = src === "dcs" ? DCS_MAPS[T.id]?.[1] ?? d.max : d.max;
  return Math.max(d.min, Math.min(max, Math.ceil(z - 0.35)));
}
/** Tiles that cover the view at a zoom, the ones in the middle first. */
export function tilesFor(T: Theatre, v: View, z: number): Tile[] {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  const b = T.bounds, w = Math.max(v.e, b.w), e = Math.min(v.e + v.W * v.m, b.e), n = Math.min(v.n, b.n), s = Math.max(v.n - v.H * v.m, b.s);
  if (w >= e || s >= n) return [];
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
    if (i % 8 && j % 8) continue;
    const [la, lo] = fromDcs(T, s + ((n - s) * j) / 8, w + ((e - w) * i) / 8), x = lonX(lo, z), y = latY(la, z);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const out: Tile[] = [], cx = (x0 + x1) / 2 - 0.5, cy = (y0 + y1) / 2 - 0.5;
  for (let y = Math.floor(y0); y <= Math.floor(y1); y++) for (let x = Math.floor(x0); x <= Math.floor(x1); x++) out.push({ z, x, y });
  return out.sort((p, q) => Math.hypot(p.x - cx, p.y - cy) - Math.hypot(q.x - cx, q.y - cy));
}

// ---------- relief: elevations -> colours ----------
/** Water below sea level: the lake's box (west, south, east, north) and its level in metres. */
const LOW_LAKES: [number, number, number, number, number][] = [
  [35.2, 30.9, 35.7, 31.9, -427],    // Dead Sea
  [35.48, 32.68, 35.68, 32.92, -209], // Sea of Galilee
  [46, 36, 55.5, 48, -26.5],          // Caspian Sea
];
/** Theatres whose coast has land below sea level (the Low Countries): there the coastline tells sea from land. */
const LOW_COAST = new Set(["germania", "normandia", "manica"]);

/** Colours of a tile of elevations (Terrarium): the palette by height, shaded from the north-west. land: alpha of the
 *  coastline mask, where land below sea level exists. depths: the AWS tiles, used where Mapterhorn has none (the open
 *  ocean), hold the depth of the sea, so there everything below zero is water. Returns RGBA. */
export function shadeTile(px: Uint8ClampedArray, S: number, t: Tile, look: MapLook, land?: Uint8ClampedArray, depths = false): Uint8ClampedArray<ArrayBuffer> {
  const E = new Float32Array(S * S), sea = new Uint8Array(S * S), out = new Uint8ClampedArray(S * S * 4);
  const la0 = tileLat(t.y, t.z), la1 = tileLat(t.y + 1, t.z), lo0 = tileLon(t.x, t.z), lo1 = tileLon(t.x + 1, t.z);
  const lakes = LOW_LAKES.filter((l) => lo1 > l[0] && lo0 < l[2] && la0 > l[1] && la1 < l[3]);
  for (let i = 0; i < S * S; i++) {
    const e = px[i * 4] * 256 + px[i * 4 + 1] + px[i * 4 + 2] / 256 - 32768; E[i] = e;
    if (e > 0.5) continue;
    if (land && land[i * 4 + 3] > 127) continue;
    if (depths) { sea[i] = 1; continue; }
    if (lakes.length) {
      const lo = lo0 + ((lo1 - lo0) * (i % S)) / S, la = la0 + ((la1 - la0) * Math.floor(i / S)) / S;
      const l = lakes.find((q) => lo > q[0] && lo < q[2] && la > q[1] && la < q[3]);
      if (l) { if (e <= l[4]) sea[i] = 1; continue; }
    }
    if (land || e > -2) sea[i] = 1;
  }
  const { lo, hi, sea: sc, k } = palette(look);
  const mpp = (156543.03 * Math.cos(((la0 + la1) / 2) * R) * 256) / S / 2 ** t.z, ex = Math.max(1.1, Math.min(2.4, mpp / 45));
  const alt = 40 * R, sa = Math.sin(alt), ca = Math.cos(alt), az = 315 * R, rel = 0.6 + 0.9 * k, L4 = Math.log1p(4000);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, o = i * 4; out[o + 3] = 255;
    if (sea[i]) { out[o] = sc[0]; out[o + 1] = sc[1]; out[o + 2] = sc[2]; continue; }
    const x0 = Math.max(0, x - 1), x1 = Math.min(S - 1, x + 1), y0 = Math.max(0, y - 1), y1 = Math.min(S - 1, y + 1);
    const gx = (E[y * S + x1] - E[y * S + x0]) / ((x1 - x0) * mpp), gy = (E[y0 * S + x] - E[y1 * S + x]) / ((y1 - y0) * mpp), g = ex * Math.hypot(gx, gy);
    const c = 1 / Math.sqrt(1 + g * g), hs = Math.max(0, Math.min(1, sa * c + ca * g * c * Math.cos(az - Math.atan2(-gx, gy))));
    const h = Math.min(1, Math.log1p(Math.max(0, E[i])) / L4), f = 1 + (hs - sa) * rel;
    for (let j = 0; j < 3; j++) out[o + j] = (lo[j] + (hi[j] - lo[j]) * h) * f;
  }
  return out;
}

// ---------- tiles in the browser ----------
type Entry = { t: Tile; img?: CanvasImageSource; raw?: HTMLImageElement; size: number; look?: string; state: "wait" | "ok" | "no"; quad: number[]; n: number; used: number };
/** Corners of the tile's cells in DCS metres: the tile is drawn in n × n pieces, each with its own straight transform. */
function cells(T: Theatre, t: Tile) {
  const n = t.z <= 5 ? 16 : t.z <= 7 ? 8 : t.z <= 9 ? 4 : t.z <= 11 ? 2 : 1, quad: number[] = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const d = toDcs(T, tileLat(t.y + j / n, t.z), tileLon(t.x + i / n, t.z)); quad.push(d.y, d.x); }
  return { n, quad };
}

/** One background of a theatre: loads the tiles of the view and draws them. */
export class TileLayer {
  private tiles = new Map<string, Entry>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private tick = 0;
  private bad = 0;
  private buf: HTMLCanvasElement | null = null;
  private src: Source; private T: Theatre; private ready: () => void; private coast?: Path2D;
  /** coast: the theatre's land outline (geo.json, hundreds of metres), only used where land lies below sea level. */
  constructor(src: Source, T: Theatre, ready: () => void, coast?: Path2D) { this.src = src; this.T = T; this.ready = ready; this.coast = LOW_COAST.has(T.id) ? coast : undefined; }
  stop() { clearTimeout(this.timer); this.ready = () => {}; this.tiles.clear(); }

  private load(t: Tile) {
    const d = DEF[this.src], k = `${t.z}/${t.x}/${t.y}`;
    if (this.tiles.has(k)) return;
    const e: Entry = { t, size: d.size, state: "wait", used: this.tick, ...cells(this.T, t) }; this.tiles.set(k, e);
    const get = (url: string, next?: string) => {
      const im = new Image(); im.crossOrigin = "anonymous"; im.decoding = "async";
      im.onload = () => { if (next) this.bad = 0; e.raw = im; e.img = im; e.size = im.naturalWidth; e.state = "ok"; this.ready(); };
      im.onerror = () => { if (next) { this.bad++; get(next); } else { e.state = "no"; this.ready(); } };
      im.src = url;
    };
    // after a few failures in a row the relief goes straight to the second source
    if (d.alt && this.bad > 5) get(d.alt(t)); else get(d.url(t, this.T), d.alt?.(t));
  }
  private paintRelief(e: Entry, look: MapLook) {
    const S = e.size, c = document.createElement("canvas"); c.width = c.height = S;
    const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(e.raw!, 0, 0);
    const px = g.getImageData(0, 0, S, S).data; let land: Uint8ClampedArray | undefined;
    if (this.coast) {
      // the coastline in the tile's pixels; near the shore (1.5 km) the elevations decide
      const [ax, ay] = e.quad, i = e.n, j = e.n * (e.n + 1), ux = e.quad[i * 2] - ax, uy = e.quad[i * 2 + 1] - ay, vx = e.quad[j * 2] - ax, vy = e.quad[j * 2 + 1] - ay;
      const D = (ux * vy - uy * vx) / S;
      g.clearRect(0, 0, S, S); g.save();
      // geo.json: x = east / 100, y = -north / 100
      g.transform((100 * vy) / D, (-100 * uy) / D, (100 * vx) / D, (-100 * ux) / D, (-ax * vy + ay * vx) / D, (ax * uy - ay * ux) / D);
      g.fill(this.coast); g.globalCompositeOperation = "destination-out"; g.lineWidth = 30; g.stroke(this.coast); g.restore();
      land = g.getImageData(0, 0, S, S).data;
    }
    g.putImageData(new ImageData(shadeTile(px, S, e.t, look, land, S === 256), S, S), 0, 0);
    e.img = c;
  }

  /** Draws the layer over the whole canvas (dpr = device pixels per CSS pixel) with an opacity. */
  draw(g: CanvasRenderingContext2D, v: View, dpr: number, opacity: number, look: MapLook = {}) {
    if (opacity <= 0) return;
    this.tick++;
    const z = zoomFor(this.src, this.T, v, dpr), d = DEF[this.src], z0 = Math.max(d.min, z - 3);
    const want = tilesFor(this.T, v, z), at = (t: Tile) => this.tiles.get(`${t.z}/${t.x}/${t.y}`);
    const base = z0 < z ? tilesFor(this.T, v, z0) : [];
    const list: Entry[] = [], full = want.every((t) => at(t)?.state === "ok");
    if (!full) for (let q = z0; q < z; q++) for (const t of q === z0 ? base : tilesFor(this.T, v, q)) { const e = at(t); if (e?.state === "ok") list.push(e); }
    for (const t of want) { const e = at(t); if (e?.state === "ok") list.push(e); }
    // a transparent layer shows one level at a time, or its lines would be doubled
    const show = this.src === "city" ? list.filter((e) => e.t.z === (list.some((q) => q.t.z === z) ? z : z0)) : list;
    const lk = `${look.style ?? "grey"}:${(look.dark ?? 0).toFixed(2)}`;
    if (this.src === "rel") {
      const t0 = performance.now(); let late = false;
      for (const e of show) if (e.look !== lk) { if (performance.now() - t0 > 60) { late = true; continue; } this.paintRelief(e, look); e.look = lk; }
      if (late) setTimeout(() => this.ready(), 0);
    }
    const c = g.canvas, buf = (this.buf ??= document.createElement("canvas"));
    if (buf.width !== c.width || buf.height !== c.height) { buf.width = c.width; buf.height = c.height; }
    const b = buf.getContext("2d")!; b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, buf.width, buf.height); b.imageSmoothingQuality = "high";
    const K = dpr / v.m;
    for (const e of show) {
      e.used = this.tick;
      if (this.src === "rel" && !e.look) continue;
      const n = e.n, w = e.size / n, q = e.quad, X = (i: number) => (q[i * 2] - v.e) * K, Y = (i: number) => (v.n - q[i * 2 + 1]) * K;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i, x0 = X(a), y0 = Y(a), x1 = X(a + 1), y1 = Y(a + 1), x2 = X(a + n + 1), y2 = Y(a + n + 1);
        const xs = [x0, x1, x2, X(a + n + 2)], ys = [y0, y1, y2, Y(a + n + 2)];
        if (Math.max(...xs) < 0 || Math.min(...xs) > buf.width || Math.max(...ys) < 0 || Math.min(...ys) > buf.height) continue;
        // half a pixel more on the far sides hides the joints
        const lx = Math.hypot(x1 - x0, y1 - y0) || 1, ly = Math.hypot(x2 - x0, y2 - y0) || 1, ox = this.src === "city" ? 0 : (0.7 * w) / lx, oy = this.src === "city" ? 0 : (0.7 * w) / ly;
        b.setTransform((x1 - x0) / w, (y1 - y0) / w, (x2 - x0) / w, (y2 - y0) / w, x0, y0);
        b.drawImage(e.img!, i * w, j * w, w, w, 0, 0, w + ox, w + oy);
      }
    }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = opacity; g.drawImage(buf, 0, 0); g.restore();
    // what is missing is asked for when the map stops for a moment: first the coarse level, then the sharp one
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      for (const t of base) this.load(t);
      for (const t of want) { this.load(t); if (at(t)?.state === "no" && t.z > d.min) this.load({ z: t.z - 1, x: t.x >> 1, y: t.y >> 1 }); }
      if (this.tiles.size > 110) for (const [k, e] of [...this.tiles].sort((p, q) => p[1].used - q[1].used).slice(0, this.tiles.size - 90)) if (e.used < this.tick && e.state !== "wait") this.tiles.delete(k);
    }, 90);
  }
}
/** Every theatre id the DCS map list names exists (checked by the tests). */
export const DCS_MAP_IDS = Object.keys(DCS_MAPS).filter((id) => THEATRES.some((t) => t.id === id));
