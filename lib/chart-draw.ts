// Draws the chart layers of the Intel map on a canvas (style chosen by Tommy 26-27/12/2026, like an enroute
// chart): airspaces with a full border and an inner band, light blue airways with only text on them, grey triangles for
// the waypoints, yellow for the terminal ones, green and orange for the SID and STAR of the airfield clicked. Labels take
// their place in order and never cover each other. How much is written depends on the scale:
// up to 170 NM everything, up to 330 the codes and the symbols, beyond only the lines.
import { clean, legAlt, ptOf, type Airspace, type Base, type Chart, type Hit, type Seg } from "./chart.ts";
import type { View } from "./map-tiles.ts";

const NM = 1852;
type Box = [number, number, number, number];
type XY = [number, number];
export const CHART_COL = { aw: "#7cc8ff", det: "#c3e4fb", wp: "#c2c6cd", tp: "#f0dc78", nav: "#9cc4ff", sid: "#3ddc84", star: "#ff9f43", as: { R: "#ff5a62", D: "#ffa23c", C: "#96a2ff" } } as const;
const DARK = "rgba(8,10,14,.9)";

/** Width of the view in NM; a narrow screen counts as 1000 px wide, or the writing would crowd. */
const reach = (v: View) => (Math.max(v.W, 1000) * v.m) / NM;
export const detail = (v: View): 0 | 1 | 2 => { const w = reach(v); return w <= 170 ? 2 : w <= 330 ? 1 : 0; };
export const showsTerminal = (v: View) => reach(v) <= 50;

export type ChartScene = {
  v: View; base: Base; chart: Chart | null; airspaces: Airspace[] | null; sel: Hit | null;
  /** Map edge on screen: nothing is drawn beyond it. */
  edge: Box;
  /** Space already taken on screen (buttons, airfields, the editor's elements and their names). */
  busy: Box[]; font: string;
};
export const screenX = (v: View, e: number) => (e - v.e) / v.m;
export const screenY = (v: View, n: number) => (v.n - n) / v.m;

const flip = (a: number) => (a > Math.PI / 2 ? a - Math.PI : a <= -Math.PI / 2 ? a + Math.PI : a);
/** The part of a segment inside a box, as fractions of its length. */
function inside(a: XY, b: XY, r: Box): [number, number] | null {
  let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - r[0]], [dx, r[2] - a[0]], [-dy, a[1] - r[1]], [dy, r[3] - a[1]]]) {
    if (!p) { if (q < 0) return null; continue; }
    const k = q / p; if (p < 0) t0 = Math.max(t0, k); else t1 = Math.min(t1, k);
    if (t0 > t1) return null;
  }
  return [t0, t1];
}
/** Small boxes along a slanted label. */
function along(x: number, y: number, an: number, w: number, h: number): Box[] {
  const n = Math.ceil(w / 12) + 1, o: Box[] = [];
  for (let i = 0; i < n; i++) { const t = (i / (n - 1) - 0.5) * (w - 8), X = x + Math.cos(an) * t, Y = y + Math.sin(an) * t; o.push([X - h / 2, Y - h / 2, X + h / 2, Y + h / 2]); }
  return o;
}
export const ringOf = (v: View, a: Airspace): XY[] => { const o: XY[] = []; for (let i = 0; i < a.p.length; i += 2) o.push([screenX(v, a.p[i] * 10), screenY(v, a.p[i + 1] * 10)]); return o; };

function triangle(g: CanvasRenderingContext2D, X: number, Y: number, k: number, c: string, full = false) {
  g.beginPath(); g.moveTo(X, Y - 6.6 * k); g.lineTo(X + 6 * k, Y + 4.2 * k); g.lineTo(X - 6 * k, Y + 4.2 * k); g.closePath();
  g.lineJoin = "miter"; g.fillStyle = "rgba(20,24,30,.8)"; g.fill(); g.lineWidth = 3.4 * k; g.strokeStyle = "rgba(8,10,14,.8)"; g.stroke();
  g.lineWidth = 1.6 * k; g.strokeStyle = c; g.stroke(); if (full) { g.fillStyle = c; g.fill(); }
}
/** Navaid symbols: hexagon VOR, with a box VOR/DME, with three tabs VORTAC (full) and TACAN (empty), dots NDB, box DME. */
function navaid(g: CanvasRenderingContext2D, t: string, X: number, Y: number, k: number, c: string) {
  const dot = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, BK = "rgba(8,10,14,.85)";
  const hexagon = (r: number) => { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.cos((Math.PI / 3) * i) * r, Math.sin((Math.PI / 3) * i) * r); g.closePath(); };
  const outline = () => { g.lineWidth = 3.6; g.strokeStyle = BK; g.stroke(); g.fillStyle = "rgba(16,19,24,.85)"; g.fill(); g.lineWidth = 1.5; g.strokeStyle = c; g.stroke(); };
  const box = () => { g.beginPath(); g.rect(-8, -7, 16, 14); outline(); };
  g.save(); g.translate(X, Y); g.scale(k, k); g.lineJoin = "miter";
  if (t === "N") {
    g.fillStyle = "rgba(8,10,14,.6)"; dot(0, 0, 9); g.fillStyle = c;
    for (const [r, n] of [[4.5, 8], [7.3, 12]]) for (let i = 0; i < n; i++) dot(Math.cos((i * 2 * Math.PI) / n) * r, Math.sin((i * 2 * Math.PI) / n) * r, 0.75);
    dot(0, 0, 1.8);
  } else if (t === "D") box();
  else if (t === "X") { g.beginPath(); g.arc(0, 0, 6, 0, 7); outline(); }
  else {
    if (t === "VD") box();
    if (t === "VT" || t === "T") for (let i = 0; i < 3; i++) {
      g.save(); g.rotate((i * 2 * Math.PI) / 3); g.beginPath(); g.rect(-3.2, -9.2, 6.4, 4); g.lineWidth = 2.4; g.strokeStyle = BK; g.stroke();
      g.fillStyle = c; if (t === "VT") g.fill(); else { g.lineWidth = 1.3; g.strokeStyle = c; g.stroke(); } g.restore();
    }
    hexagon(t === "VD" ? 6.6 : 6.4); if (t === "VD") { g.lineWidth = 1.3; g.strokeStyle = c; g.stroke(); } else outline();
  }
  if (t !== "N") { g.fillStyle = c; dot(0, 0, 1.4); }
  g.restore();
}
function write(g: CanvasRenderingContext2D, t: string, x: number, y: number, c: string, w = 2.4) {
  g.lineJoin = "round"; g.lineWidth = w; g.strokeStyle = DARK; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y);
}
/** Name under a symbol: a navaid also has its frequency. */
const label = (d: Chart, n: string) => { const f = d.nv[n]?.[1]; return clean(n) + (f ? ` ${f}` : ""); };

type Line = { z: Seg; a: XY; b: XY; len: number; from: number; vis: number; gaps: [number, number][] };
type AwText = { x: number; y: number; an: number; on: boolean } & ({ track: string } | { track?: undefined; parts: (string | 1 | -1)[]; w: number; dist: string; alt: string });

export function drawChart(g: CanvasRenderingContext2D, S: ChartScene) {
  const { v, base: B, chart: D, sel, edge } = S, L = detail(v), fs = 10 * B.txt;
  const used: Box[] = [...S.busy], out = (x: number, y: number, k: number) => x < edge[0] - k || y < edge[1] - k || x > edge[2] + k || y > edge[3] + k;
  const free = (b: Box) => !used.some((u) => b[0] < u[2] + 2 && b[2] > u[0] - 2 && b[1] < u[3] + 2 && b[3] > u[1] - 2);
  const font = (k: number, w = 600) => `${w} ${fs * k}px ${S.font}`, width = (t: string, k: number, w?: number) => { g.font = font(k, w); return g.measureText(t).width; };
  const at = (n: string): XY => { const p = ptOf(D!, n)!; return [screenX(v, p[0]), screenY(v, p[1])]; };
  const isSel = (t: Hit["t"], n: string) => sel?.t === t && sel.n === n;
  const cut = () => { g.save(); g.beginPath(); g.rect(edge[0], edge[1], edge[2] - edge[0], edge[3] - edge[1]); g.clip(); };
  /** First free place for a label around a symbol: [dx, dy] of its left end. */
  const place = (X: number, Y: number, w: number, h: number, tries: XY[], push = 0): XY | null => {
    for (const [dx, dy] of tries) { const x = X + dx + (push ? Math.sign(dx + w / 2) * (dx === -w / 2 ? 0 : push) : 0), y = Y + dy, b: Box = [x, y - h / 2, x + w, y + h / 2]; if (b[0] < 0 || b[2] > v.W || !free(b)) continue; used.push(b); return [x, y]; }
    return null;
  };
  g.textBaseline = "middle"; g.lineCap = "butt";

  // airspaces
  const rings: [Airspace, XY[]][] = [];
  if (B.as.on && S.airspaces) {
    cut(); g.globalAlpha = B.as.op;
    for (const a of S.airspaces) {
      const q = ringOf(v, a); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y] of q) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (x1 < edge[0] || x0 > edge[2] || y1 < edge[1] || y0 > edge[3]) continue;
      rings.push([a, q]);
      const on = sel?.t === "as" && sel.o === a, c = CHART_COL.as[a.k];
      g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
      if (on) { g.fillStyle = `${c}2e`; g.fill(); }
      g.lineJoin = "round"; g.save(); g.clip(); g.lineWidth = on ? 16 : 11; g.strokeStyle = `${c}4d`; g.stroke(); g.restore();
      g.lineWidth = on ? 4.6 : 3.2; g.strokeStyle = "rgba(8,10,14,.4)"; g.stroke(); g.lineWidth = on ? 2.6 : 1.5; g.strokeStyle = c; g.stroke();
    }
    g.restore();
  }

  const names: { t: "wp" | "tp" | "hl"; n: string; x: number; y: number; bit?: number }[] = [];
  if (D) {
    const hl = sel?.t === "ap" ? D.ss[sel.n] : undefined, HL: [string, number, number, number][] = [], WP: [string, number, number][] = [], TP: [string, number, number][] = [], lines: Line[] = [], texts: AwText[] = [];
    // 1. room for the symbols
    if (hl) for (const n in hl) { if (!ptOf(D, n)) continue; const [X, Y] = at(n); if (out(X, Y, 0)) continue; HL.push([n, X, Y, hl[n]]); used.push([X - 7, Y - 7, X + 7, Y + 7]); }
    if (B.wp.on && L) for (const n in D.pts) { if (hl?.[n]) continue; const [X, Y] = at(n); if (out(X, Y, 0)) continue; WP.push([n, X, Y]); used.push(D.nv[n] ? [X - 9, Y - 9, X + 9, Y + 9] : [X - 7, Y - 8, X + 7, Y + 6]); }
    if (B.tp.on && showsTerminal(v) && !hl) for (const n in D.tp) { const [X, Y] = at(n); if (out(X, Y, 0)) continue; TP.push([n, X, Y]); used.push([X - 5, Y - 6, X + 5, Y + 4]); }
    if (B.aw.on) for (const z of D.segs) {
      const a = at(z.a), b = at(z.b), q = inside(a, b, [Math.max(edge[0], 0), Math.max(edge[1], 0), Math.min(edge[2], v.W), Math.min(edge[3], v.H)]);
      if (q) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); lines.push({ z, a, b, len, from: q[0] * len, vis: (q[1] - q[0]) * len, gaps: [] }); }
    }
    // 2. names of the waypoints, away from the lines when there is room
    if (L === 2) for (const [n, X, Y, bit] of HL) { const w = width(label(D, n), 1), p = place(X, Y, w, fs * 0.9, [[10, 0], [-10 - w, 0], [-w / 2, -15], [-w / 2, 15]]); if (p) names.push({ t: "hl", n, x: p[0], y: p[1], bit }); }
    if (B.wp.lab && L === 2) for (const [n, X, Y] of WP) {
      const w = width(label(D, n), 1), h = fs * 0.9, near = lines.filter((o) => inside(o.a, o.b, [X - w - 14, Y - 24, X + w + 14, Y + 24]));
      const tries = ([[10, 0], [-10 - w, 0], [-w / 2, -16], [-w / 2, 15], [9, -10], [9, 10], [-9 - w, -10], [-9 - w, 10]] as XY[])
        .map(([dx, dy], i): [number, XY] => [near.filter((o) => inside(o.a, o.b, [X + dx, Y + dy - h / 2, X + dx + w, Y + dy + h / 2])).length * 10 + i, [dx, dy]]).sort((p, q) => p[0] - q[0]).map((x) => x[1]);
      const p = place(X, Y, w, h, tries, D.nv[n] ? 3 : 0); if (p) names.push({ t: "wp", n, x: p[0], y: p[1] });
    }
    // 3. airways: distance above, arrow and code on the line, minimum altitude below; tracks at the ends
    if (B.aw.lab && L) {
      const done = new Set<string>(), mine = (o: Line) => sel?.t === "aw" && o.z.l.some((e) => e.n === sel.n);
      lines.sort((p, q) => Number(mine(q)) - Number(mine(p)) || q.vis - p.vis);
      for (const o of lines) {
        const es = L === 1 ? o.z.l.filter((e) => !done.has(e.n)) : o.z.l; if (!es.length) continue;
        const ux = (o.b[0] - o.a[0]) / o.len, uy = (o.b[1] - o.a[1]) / o.len, raw = Math.atan2(uy, ux), an = flip(raw), sg = Math.abs(raw - an) > 1 ? -1 : 1;
        const dirs = es.map((e) => (e.dir ?? 0) * sg), same = dirs.every((d) => d === dirs[0]), parts: (string | 1 | -1)[] = [], AR = fs * 0.8;
        if (same && dirs[0] < 0) parts.push(-1);
        es.slice(0, 3).forEach((e, i) => { if (i) parts.push("/"); if (!same && dirs[i] < 0) parts.push(-1); parts.push(e.n); if (!same && dirs[i] > 0) parts.push(1); });
        if (es.length > 3) parts.push("…"); if (same && dirs[0] > 0) parts.push(1);
        const cw = parts.reduce<number>((k, t) => k + (typeof t === "number" ? AR : width(t, 1.05, 700)), 0), det = B.det && L === 2;
        const alt = [...new Set(es.map(legAlt).filter(Boolean))].slice(0, 2).join("/"), dist = String(Math.round(o.z.nm));
        const put = (full: boolean) => {
          const w = Math.max(cw, full ? width(alt, 0.92, 500) : 0) + 4, h = full ? fs * 3.05 : fs * 1.25; if (o.vis < w + (L === 2 ? 22 : 6)) return false;
          const mx = (o.vis - w) / 2 - (L === 2 ? 9 : 2);
          for (let k = 0; k <= mx; k += 7) for (const e of k ? [k, -k] : [0]) {
            const t = o.from + o.vis / 2 + e, x = o.a[0] + ux * t, y = o.a[1] + uy * t;
            if (x < edge[0] + w / 2 || x > edge[2] - w / 2 || y < edge[1] + 14 || y > edge[3] - 14) continue;
            const all = along(x, y, an, w, full ? fs * 1.2 : h);
            if (full) for (const s of [-1, 1]) all.push(...along(x - Math.sin(an) * s * fs, y + Math.cos(an) * s * fs, an, width(s < 0 ? dist : alt, 0.92, 500) + 4, fs * 0.8));
            if (!all.every(free)) continue;
            used.push(...all); o.gaps.push([t - cw / 2 - 3, t + cw / 2 + 3]); texts.push({ x, y, an, on: mine(o), parts, w: cw, dist: full ? dist : "", alt: full ? alt : "" }); es.forEach((q) => done.add(q.n)); return true;
          }
          return false;
        };
        if (!(det && put(true))) put(false);
        if (!det) continue;
        const track = (deg: number | null, end: boolean) => {
          if (deg == null) return;
          const t = `${String(deg).padStart(3, "0")}°`, w = width(t, 0.92, 500), d = end ? o.len - 15 - w / 2 : 15 + w / 2;
          if (d - w / 2 < o.from || d + w / 2 > o.from + o.vis || o.len < w + 34 || o.gaps.some((q) => d + w / 2 > q[0] - 3 && d - w / 2 < q[1] + 3)) return;
          const x = o.a[0] + ux * d, y = o.a[1] + uy * d, bs = along(x, y, an, w, fs * 0.95); if (!bs.every(free)) return;
          used.push(...bs); o.gaps.push([d - w / 2 - 2, d + w / 2 + 2]); texts.push({ x, y, an, on: false, track: t });
        };
        const e = o.z.l[0]; if (e.dir !== -1) track(e.there, false); if (e.dir !== 1) track(e.back, true);
      }
    }
    if (B.tp.lab) for (const [n, X, Y] of TP) { const w = width(label(D, n), 0.92), p = place(X, Y, w, fs * 0.84, [[8, 0], [-8 - w, 0], [-w / 2, -13], [-w / 2, 13]]); if (p) names.push({ t: "tp", n, x: p[0], y: p[1] }); }

    // 4. the lines, open where there is writing
    if (B.aw.on) {
      cut(); g.globalAlpha = B.aw.op;
      const trace = (o: Line) => {
        const u = [(o.b[0] - o.a[0]) / o.len, (o.b[1] - o.a[1]) / o.len]; let t = 0;
        for (const [p, q] of [...o.gaps].sort((p, q) => p[0] - q[0]).concat([[o.len, o.len]])) { if (p > t) { g.moveTo(o.a[0] + u[0] * t, o.a[1] + u[1] * t); g.lineTo(o.a[0] + u[0] * p, o.a[1] + u[1] * p); } t = Math.max(t, q); }
      };
      for (const [w, c] of [[2.8, "rgba(8,10,14,.28)"], [1.3, CHART_COL.aw]] as const) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); lines.forEach(trace); g.stroke(); }
      if (sel?.t === "aw") for (const o of lines) if (o.z.l.some((e) => e.n === sel.n)) { const cur = o.z.l.some((e) => e.leg === sel.leg); g.beginPath(); trace(o); g.lineWidth = cur ? 4 : 2.4; g.strokeStyle = cur ? "#fff" : CHART_COL.aw; g.stroke(); }
      g.restore();
    }
    // 5. the symbols
    const symbol = (n: string, X: number, Y: number, c: string, on: boolean) => { const nv = D.nv[n]; if (nv) navaid(g, nv[0], X, Y, on ? 1.3 : L === 2 ? 1 : 0.78, c); else triangle(g, X, Y, on ? 1.5 : L === 2 ? 0.92 : 0.75, c, !!D.pts[n] && D.must.has(n)); };
    const colour = (t: "wp" | "tp", n: string) => (isSel(t, n) ? "#fff" : D.nv[n] ? CHART_COL.nav : t === "wp" ? CHART_COL.wp : CHART_COL.tp);
    g.globalAlpha = B.tp.op; for (const [n, X, Y] of TP) symbol(n, X, Y, colour("tp", n), isSel("tp", n));
    g.globalAlpha = B.wp.op; for (const [n, X, Y] of WP) symbol(n, X, Y, colour("wp", n), isSel("wp", n));
    g.globalAlpha = B.hl;
    for (const [n, X, Y, bit] of HL) {
      symbol(n, X, Y, bit === 2 ? CHART_COL.star : CHART_COL.sid, false);
      if (bit === 3) { g.save(); g.beginPath(); g.rect(X, Y - 16, 16, 32); g.clip(); symbol(n, X, Y, CHART_COL.star, false); g.restore(); }
    }
    g.textAlign = "left";
    for (const q of names) {
      g.globalAlpha = Math.max(0.35, q.t === "hl" ? B.hl : B[q.t].op); g.font = q.t === "tp" ? font(0.92, 500) : font(1);
      write(g, label(D, q.n), q.x, q.y, q.t === "hl" ? (q.bit === 3 ? "#fff" : q.bit === 2 ? CHART_COL.star : CHART_COL.sid) : colour(q.t, q.n), 2.2);
    }
    // 6. the writing of the airways
    g.globalAlpha = Math.max(0.35, B.aw.op);
    for (const o of texts) {
      g.save(); g.translate(o.x, o.y); g.rotate(o.an);
      if (o.track !== undefined) { g.textAlign = "center"; g.font = font(0.92, 500); write(g, o.track, 0, 0, CHART_COL.det); g.restore(); continue; }
      const c = o.on ? "#fff" : CHART_COL.aw, a = fs * 0.8, h = fs * 0.36; let x = -o.w / 2;
      g.textAlign = "left"; g.font = font(1.05, 700);
      for (const t of o.parts) {
        if (typeof t === "string") { write(g, t, x, 0, c); x += g.measureText(t).width; continue; }
        g.beginPath(); if (t > 0) { g.moveTo(x + a, 0); g.lineTo(x + a * 0.2, -h); g.lineTo(x + a * 0.2, h); } else { g.moveTo(x, 0); g.lineTo(x + a * 0.8, -h); g.lineTo(x + a * 0.8, h); }
        g.closePath(); g.lineWidth = 2.4; g.strokeStyle = DARK; g.stroke(); g.fillStyle = c; g.fill(); x += a;
      }
      g.textAlign = "center"; g.font = font(0.92, 500);
      if (o.dist) write(g, o.dist, 0, -fs * 1.08, CHART_COL.det); if (o.alt) write(g, o.alt, 0, fs * 1.1, CHART_COL.det);
      g.restore();
    }
  }
  // limits of the airspaces along their border
  if (rings.length && B.as.lab && L === 2) {
    g.globalAlpha = Math.max(0.35, B.as.op); g.font = font(0.92); g.textAlign = "center";
    for (const [a, q] of rings) {
      const t = `${/^(Zona|Corridoio)/.test(a.t) ? a.n : a.t} ${a.lo} - ${a.hi}`, w = g.measureText(t).width, cu = [0];
      for (let i = 1; i < q.length; i++) cu.push(cu[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
      const l = cu[cu.length - 1]; if (l < w * 2.2) continue;
      const on = (d: number): XY => { let i = 1; while (i < cu.length - 1 && cu[i] < d) i++; const k = (d - cu[i - 1]) / (cu[i] - cu[i - 1] || 1); return [q[i - 1][0] + (q[i][0] - q[i - 1][0]) * k, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * k]; };
      for (let d = w / 2; d < l - w / 2; d += Math.max(14, l / 90)) {
        const A = on(d - w / 2), C = on(d + w / 2), ch = Math.hypot(C[0] - A[0], C[1] - A[1]); if (ch < w * 0.95) continue;
        const x = (A[0] + C[0]) / 2, y = (A[1] + C[1]) / 2; if (out(x, y, -ch / 2)) continue;
        const an = flip(Math.atan2(C[1] - A[1], C[0] - A[0])), bs = along(x, y, an, w, fs); if (!bs.every(free)) continue;
        used.push(...bs); g.save(); g.translate(x, y); g.rotate(an); write(g, t, 0, 0, CHART_COL.as[a.k], 3); g.restore(); break;
      }
    }
  }
  g.globalAlpha = 1;
}

/** What is under a click: waypoints first, then airways, then airspaces from the smallest. r: 1 mouse, more for a finger. */
export function findChart(S: Pick<ChartScene, "v" | "base" | "chart" | "airspaces" | "sel" | "edge">, X: number, Y: number, r = 1): Hit[] {
  const { v, base: B, chart: D, edge } = S, o: Hit[] = [];
  if (X < edge[0] || Y < edge[1] || X > edge[2] || Y > edge[3]) return o;
  const dist = (n: string) => { const p = ptOf(D!, n)!; return Math.hypot(screenX(v, p[0]) - X, screenY(v, p[1]) - Y); };
  if (D) {
    const pts: { d: number; h: Hit }[] = [], add = (t: "wp" | "tp", n: string, max: number) => { const d = dist(n); if (d < max * r && !pts.some((q) => q.h.n === n)) pts.push({ d, h: { t, n } }); };
    if (S.sel?.t === "ap") for (const n in D.ss[S.sel.n] ?? {}) if (ptOf(D, n)) add(D.pts[n] ? "wp" : "tp", n, 11);
    if (B.wp.on && detail(v)) for (const n in D.pts) add("wp", n, 12);
    if (B.tp.on && showsTerminal(v)) for (const n in D.tp) add("tp", n, 10);
    o.push(...pts.sort((a, b) => a.d - b.d).map((q) => q.h));
    if (B.aw.on) {
      const a: { d: number; h: Hit }[] = [];
      for (const [n, legs] of Object.entries(D.aw)) {
        let best: { d: number; h: Hit } | null = null;
        for (const leg of legs) {
          const p = D.pts[leg[0]], q = D.pts[leg[1]], ax = screenX(v, p[0]), ay = screenY(v, p[1]), dx = screenX(v, q[0]) - ax, dy = screenY(v, q[1]) - ay;
          const k = Math.max(0, Math.min(1, ((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(ax + dx * k - X, ay + dy * k - Y);
          if (d < 7 * r && (!best || d < best.d)) best = { d, h: { t: "aw", n, leg } };
        }
        if (best) a.push(best);
      }
      o.push(...a.sort((p, q) => p.d - q.d).map((q) => q.h));
    }
  }
  if (B.as.on && S.airspaces) {
    const a: { ar: number; h: Hit }[] = [];
    for (const z of S.airspaces) {
      const q = ringOf(v, z); let ins = false, ar = 0;
      for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
        ar += q[j][0] * q[i][1] - q[i][0] * q[j][1];
        if (q[i][1] > Y !== q[j][1] > Y && X < ((q[j][0] - q[i][0]) * (Y - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) ins = !ins;
      }
      if (ins) a.push({ ar: Math.abs(ar), h: { t: "as", n: z.n, o: z } });
    }
    o.push(...a.sort((p, q) => p.ar - q.ar).map((q) => q.h));
  }
  return o;
}
