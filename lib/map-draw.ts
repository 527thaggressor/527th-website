// Drawing of the event Intel map (SVG strings, map units = 100 m in the theatre's DCS projection).
// Symbols decided with Tommy on 8/12/2026 (previews mappa-eventi v2-v6): airfields style D
// (circle with ticks, runways oriented to 10°, real layout when zoomed in), line styles DCS +
// military, ready-made areas, holding with the triangle on the fix, Lido-like fixes, navaids and
// airways, notes anchored to a point, support assets and threat rings with DCS ranges.
import { BASE_COLORS, NM, PRESETS, brgDist, deg3, type Area, type LL, type MEl, type MapView } from "./intel-map.ts";
import { threatOf } from "./dcs-threats.ts";

export type PX = (lat: number, lon: number) => number[];
export type Ctx = { px: PX; s: number; view: MapView; sel?: string | null; edit?: boolean; coalColor?: (e: MEl) => string };
export type AirfieldData = Record<string, { icao: string; rw: number[][] }>;
/** [type, callsign, name, freq Hz, TACAN channel, lat, lon, course]. */
export type Navaid = [string, string, string, number, number, number, number, number];

const RED = "#ff2a3d", NAVC = "#9cc4ff", YEL = "#f3b223";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export const txt = (x: number, y: number, t: string, c: string, fs: number, anchor = "middle", w = 700) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${fs}" font-weight="${w}" fill="${c}" font-family="Chakra Petch,sans-serif" paint-order="stroke" stroke="#0b0c0e" stroke-width="${fs / 3.5}">${esc(t)}</text>`;
const P = (pts: number[][]) => pts.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join("L");
let uid = 0;

// ---------- airfields ----------
/** Airfield style D: circle with ticks, runways in the same colour oriented to 10°, parallels side by side;
 *  departure green, alternate light green and both a bit bigger, the others grey and smaller. */
export function airfield(c: Ctx, name: string, at: LL, data: AirfieldData[string] | undefined, role: "home" | "alt" | "", label: string) {
  const { px, s: s0, view } = c, s = s0 * view.size, col = role ? BASE_COLORS[role] : BASE_COLORS.other;
  const [cx, cy] = px(at[0], at[1]);
  const segs = (data?.rw ?? []).map((r) => { const a = px(r[0], r[1]), b = px(r[2], r[3]); return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]), w: r[5] || 150 }; });
  const maxLen = Math.max(1, ...segs.map((g) => g.len));
  let h = "";
  if (segs.length && maxLen / s0 > 46) {   // zoomed in: the real layout, simplified
    for (const g of segs) {
      const ang = Math.atan2(g.b[1] - g.a[1], g.b[0] - g.a[0]), wid = Math.max(3 * s0, g.w * 0.3048 / 100);
      const nx = -Math.sin(ang) * wid / 2, ny = Math.cos(ang) * wid / 2;
      h += `<path d="M${g.a[0] + nx} ${g.a[1] + ny}L${g.b[0] + nx} ${g.b[1] + ny}L${g.b[0] - nx} ${g.b[1] - ny}L${g.a[0] - nx} ${g.a[1] - ny}Z" fill="${col}" fill-opacity=".55" stroke="${col}" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`;
      const hd = (Math.atan2(g.b[0] - g.a[0], -(g.b[1] - g.a[1])) * 180 / Math.PI + 360) % 360, n1 = Math.round(hd / 10) % 36 || 36, n2 = (n1 + 18) % 36 || 36;
      const ox = Math.cos(ang) * 12 * s0, oy = Math.sin(ang) * 12 * s0;
      h += txt(g.a[0] - ox, g.a[1] - oy + 4 * s0, String(n1).padStart(2, "0"), col, 11 * s0) + txt(g.b[0] + ox, g.b[1] + oy + 4 * s0, String(n2).padStart(2, "0"), col, 11 * s0);
    }
    if (label) h += txt(cx, cy - (maxLen / 2 + 20 * s0), label, col, 12 * s0);
    return `<g data-ap="${esc(name)}"><title>${esc(name)}</title>${h}</g>`;
  }
  const Rr = role ? 10 : 7, Lmax = role ? 14 : 10, sw = role ? 2.2 : 1.6, tk = role ? 4 : 3;
  const offs = segs.map((g) => { const ang = Math.atan2(g.b[1] - g.a[1], g.b[0] - g.a[0]); const mx = (g.a[0] + g.b[0]) / 2 - cx, my = (g.a[1] + g.b[1]) / 2 - cy; return { ang, d: -Math.sin(ang) * mx + Math.cos(ang) * my }; });
  const md = Math.max(1e-9, ...offs.map((o) => Math.abs(o.d)));
  let bars = "", ticks = "";
  segs.forEach((g, i) => {
    const deg = Math.round((offs[i].ang * 180 / Math.PI) / 10) * 10, L = Lmax * g.len / maxLen, d = segs.length > 1 ? (offs[i].d / md) * (role ? 4 : 3) : 0;
    bars += `<path transform="rotate(${deg})" d="M${-L / 2} ${d}H${L / 2}" stroke="${col}" stroke-width="${role ? 2.6 : 2}"/>`;
  });
  if (!segs.length) bars = `<path d="M-3 0H3M0-3V3" stroke="${col}" stroke-width="1.4"/>`;
  for (let k = 0; k < 6; k++) ticks += `<path d="M0 ${-Rr}V${-Rr - tk}" stroke="${col}" stroke-width="${sw}" transform="rotate(${k * 60})"/>`;
  h = `<g transform="translate(${cx} ${cy}) scale(${s})" data-ap="${esc(name)}"><title>${esc(name)}</title><circle r="${Rr}" fill="#0b0c0e" fill-opacity=".62" stroke="${col}" stroke-width="${sw}"/>${ticks}${bars}${label ? txt(0, Rr + 15, label, col, role ? 11 : 10) : ""}</g>`;
  return h;
}

// ---------- navaids (from the game's beacons.lua) ----------
export function navSym(kind: string, x: number, y: number, s: number, c = NAVC) {
  const g = (b: string) => `<g transform="translate(${x} ${y}) scale(${s})">${b}</g>`;
  const hex = (r: number) => { let p = ""; for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i; p += (i ? "L" : "M") + (Math.cos(a) * r).toFixed(1) + " " + (Math.sin(a) * r).toFixed(1); } return p + "Z"; };
  if (kind === "fix") return g(`<path d="M0-6L5.5 4H-5.5Z" fill="${c}"/>`);
  if (kind === "fixr") return g(`<path d="M0-6L5.5 4H-5.5Z" fill="#0b0c0e" stroke="${c}" stroke-width="1.6"/>`);
  if (kind === "rnav") return g(`<path d="M0-7L1.6-1.6L7 0L1.6 1.6L0 7L-1.6 1.6L-7 0L-1.6-1.6Z" fill="${c}"/>`);
  if (kind === "VOR") return g(`<path d="${hex(6)}" fill="#0b0c0e" stroke="${c}" stroke-width="1.6"/><circle r="1.3" fill="${c}"/>`);
  if (kind === "VOR_DME" || kind === "DME") return g(`<rect x="-8" y="-7" width="16" height="14" fill="#0b0c0e" stroke="${c}" stroke-width="1.6"/><path d="${hex(5.5)}" fill="none" stroke="${c}" stroke-width="1.4"/><circle r="1.2" fill="${c}"/>`);
  if (kind === "TACAN" || kind === "VORTAC" || kind === "RSBN") return g(`<path d="${hex(6.5)}" fill="#0b0c0e" stroke="${c}" stroke-width="1.6"/>${[0, 120, 240].map((r) => `<path d="M-3.2-5.6L3.2-5.6L4.6-9.2L-4.6-9.2Z" fill="${c}" transform="rotate(${r})"/>`).join("")}`);
  return g(`${Array.from({ length: 12 }, (_, i) => `<circle cx="${(Math.cos(i * Math.PI / 6) * 7).toFixed(1)}" cy="${(Math.sin(i * Math.PI / 6) * 7).toFixed(1)}" r=".9" fill="${c}"/>`).join("")}<circle r="1.8" fill="${c}"/>`);
}
const freq = (f: number) => (f >= 1e8 ? (f / 1e6).toFixed(f % 1e5 ? 2 : 1) : f ? String(Math.round(f / 1e3)) : "");
export function navaids(c: Ctx, list: Navaid[], vbw: number) {
  const { px, s } = c; let h = ""; const seen = new Set<string>();
  for (const [t, cs, , f, ch, lat, lon, dir] of list) {
    const [x, y] = px(lat, lon);
    if (t === "ILS_LOCALIZER" || t === "PRMG_LOCALIZER") {
      if (vbw > 2500) continue;
      const a = (dir + 180) * Math.PI / 180, L = 9 * NM, w = 0.06;
      const p1 = [x + Math.sin(a - w) * L, y - Math.cos(a - w) * L], p2 = [x + Math.sin(a + w) * L, y - Math.cos(a + w) * L], pm = [x + Math.sin(a) * L * 0.92, y - Math.cos(a) * L * 0.92];
      h += `<path d="M${x} ${y}L${P([p1, pm, p2])}Z" fill="${NAVC}" fill-opacity=".12" stroke="${NAVC}" stroke-opacity=".7" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
      h += txt((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2 + 12 * s, `${cs} ${freq(f)}`, NAVC, 9 * s, "middle", 600);
      continue;
    }
    const k = t === "HOMER" || t === "AIRPORT_HOMER" || t === "AIRPORT_HOMER_WITH_MARKER" ? "NDB" : t;
    if (seen.has(cs + k)) continue; seen.add(cs + k);
    h += navSym(k, x, y, s);
    if (vbw < 4000) h += txt(x + 11 * s, y - 6 * s, `${cs} ${freq(f)}${ch ? ` · ${ch}X` : ""}`, NAVC, 10 * s, "start", 600) + txt(x + 11 * s, y + 5 * s, k.replace("_", "/"), NAVC, 8.5 * s, "start", 500);
  }
  return h;
}

// ---------- lines ----------
function resample(pts: number[][], step: number) {
  const out: { x: number; y: number; a: number }[] = []; let carry = step / 2;
  for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0);
    let t = carry; while (t < L) { out.push({ x: x0 + (x1 - x0) * t / L, y: y0 + (y1 - y0) * t / L, a }); t += step; } carry = t - L; }
  return out;
}
const total = (pts: number[][]) => pts.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
function offset(pts: number[][], k: number) {
  return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], an = Math.atan2(b[1] - a[1], b[0] - a[0]); return [p[0] - Math.sin(an) * k, p[1] + Math.cos(an) * k]; });
}
/** A polyline in one of the styles; route and corridor arrows: 1-5, fewer when zoomed out. */
export function line(pts: number[][], st: string, col: string, s: number, w: number, label: string, arrows = 3, zoomW = 1000) {
  const d = "M" + P(pts);
  const base = (extra = "", k = 1) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${2.2 * w * k}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" ${extra}/>`;
  const ends = (t: string) => { const a = pts[0], b = pts[pts.length - 1]; return txt(a[0], a[1] - 8 * s, t, col, 11 * s) + txt(b[0], b[1] - 8 * s, t, col, 11 * s); };
  const L0 = total(pts), nA = Math.max(1, Math.round(arrows * (zoomW > 3000 ? 0.4 : zoomW > 1500 ? 0.7 : 1)));
  let h = "";
  switch (st) {
    case "dash": h = base('stroke-dasharray="12 7"'); break;
    case "dot": h = base('stroke-dasharray="0.1 7"', 1.4); break;
    case "dashdot": h = base('stroke-dasharray="14 5 0.1 5"'); break;
    case "flot": h = base(); for (const p of resample(pts, 22 * s)) h += `<path transform="translate(${p.x} ${p.y}) rotate(${p.a * 180 / Math.PI}) scale(${s})" d="M-7 0A7 7 0 0 0 7 0" fill="none" stroke="${col}" stroke-width="2.2"/>`; h += ends("FLOT"); break;
    case "feba": h = base('stroke-dasharray="16 6"'); for (const p of resample(pts, 60 * s)) h += `<g transform="translate(${p.x} ${p.y}) rotate(${p.a * 180 / Math.PI}) scale(${s})"><path d="M-9-5L-4 0L-9 5Z M9-5L4 0L9 5Z" fill="${col}"/></g>`; h += ends("FEBA"); break;
    case "fscl": h = base("", 1.2) + ends("FSCL" + (label ? " " + label : "")); label = ""; break;
    case "pl": h = base() + ends("PL " + (label || "")); label = ""; break;
    case "bnd": { h = base(); const q = resample(pts, Math.max(1, L0 / 2))[0]; if (q) h += `<g transform="translate(${q.x} ${q.y}) rotate(${q.a * 180 / Math.PI}) scale(${s})"><rect x="-13" y="-8" width="26" height="16" fill="#0b0c0e"/>${txt(0, 5, "XX", col, 13)}</g>`; break; }
    case "route": h = base(); for (const p of resample(pts, L0 / nA)) h += `<path transform="translate(${p.x} ${p.y}) rotate(${p.a * 180 / Math.PI}) scale(${s})" d="M-4-6L4 0L-4 6" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round"/>`; break;
    case "corr": case "corrd": { const da = st === "corrd" ? 'stroke-dasharray="9 6"' : ""; const side = (k: number) => `<path d="M${P(offset(pts, k * 8 * s))}" fill="none" stroke="${col}" stroke-width="${1.6 * w}" ${da} vector-effect="non-scaling-stroke"/>`; h = side(1) + side(-1); for (const p of resample(pts, L0 / nA)) h += `<path transform="translate(${p.x} ${p.y}) rotate(${p.a * 180 / Math.PI}) scale(${s})" d="M-3-4L2 0L-3 4" fill="none" stroke="${col}" stroke-opacity=".35" stroke-width="1.6"/>`; break; }
    case "geo": h = base('stroke-dasharray="8 3 1.5 3 1.5 3" stroke-opacity=".45"', 0.6); break;
    default: h = base();
  }
  if (label) { const b = pts[pts.length - 1]; h += txt(b[0] + 6 * s, b[1] + 16 * s, label, col, 11 * s, "start"); }
  return h;
}

// ---------- areas ----------
const ellD = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
/** The outline of an area in map units, plus where its label goes. */
export function areaPath(a: Area, px: PX): { d: string; lx: number; ly: number; ctl: number[][] } {
  const p = a.pts.map((q) => px(q[0], q[1]));
  if (a.shape === "circle") { const r = (a.r ?? 5) * NM; return { d: ellD(p[0][0], p[0][1], r, r), lx: p[0][0], ly: p[0][1], ctl: [p[0]] }; }
  if (a.shape === "ellipse") { const rx = (a.r ?? 8) * NM, ry = (a.ry ?? 4) * NM; return { d: `<g transform="rotate(${a.rot ?? 0} ${p[0][0]} ${p[0][1]})">${ellD(p[0][0], p[0][1], rx, ry)}</g>`, lx: p[0][0], ly: p[0][1], ctl: [p[0]] }; }
  if (a.shape === "track") {
    const [A, B] = p, ang = Math.atan2(B[1] - A[1], B[0] - A[0]), len = Math.hypot(B[0] - A[0], B[1] - A[1]), r = (a.r ?? 5) * NM;
    const d = `M0 ${-r}H${len}A${r} ${r} 0 0 1 ${len} ${r}H0A${r} ${r} 0 0 1 0 ${-r}Z`;
    return { d: `<g transform="translate(${A[0]} ${A[1]}) rotate(${ang * 180 / Math.PI})">${d}</g>`, lx: (A[0] + B[0]) / 2, ly: (A[1] + B[1]) / 2, ctl: p };
  }
  if (a.shape === "rect") { const [q0, q1] = a.pts, c4 = [q0, [q0[0], q1[1]], q1, [q1[0], q0[1]]].map((q) => px(q[0], q[1])); return { d: "M" + P(c4) + "Z", lx: (c4[0][0] + c4[2][0]) / 2, ly: (c4[0][1] + c4[2][1]) / 2, ctl: p }; }
  return { d: "M" + P(p) + "Z", lx: p.reduce((t, q) => t + q[0], 0) / p.length, ly: p.reduce((t, q) => t + q[1], 0) / p.length, ctl: p };
}
function area(a: Area, c: Ctx, col: string, w: number) {
  const { d, lx, ly } = areaPath(a, c.px), s = c.s;
  const pre = a.preset ? PRESETS[a.preset] : null;
  const dash = (a.dash ?? pre?.dash) === "dash" ? 'stroke-dasharray="10 5"' : (a.dash ?? pre?.dash) === "dot" ? 'stroke-dasharray="2 4"' : "";
  const fill = a.fill ?? pre?.fill ?? "solid", fo = a.fo ?? pre?.fo ?? 0.1;
  let defs = "", f = "none";
  if (fill === "hatch") { const id = `hz${uid++}`; defs = `<defs><pattern id="${id}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45) scale(${s})"><path d="M0 0V9" stroke="${col}" stroke-opacity=".5" stroke-width="2"/></pattern></defs>`; f = `url(#${id})`; }
  else if (fill === "solid") f = col;
  const isG = d.startsWith("<g"), sty = `fill="${f}" fill-opacity="${fill === "hatch" ? 1 : fo}" stroke="${col}" stroke-width="${2 * w}" ${dash} vector-effect="non-scaling-stroke"`;
  let shape = isG ? d.replace(/<g ([^>]*)>(M[^<]*)<\/g>/, `<g $1><path d="$2" ${sty}/></g>`) : `<path d="${d}" ${sty}/>`;
  // ICAO prohibited/restricted/danger zones: a band of short ticks inside the border
  if (a.preset === "zp" || a.preset === "zr" || a.preset === "zd") shape = `<path d="${d}" fill="none" stroke="${col}" stroke-width="7" stroke-opacity=".35" stroke-dasharray="2 3" vector-effect="non-scaling-stroke"/>` + shape;
  // kill box: diagonals
  if (a.preset === "kill" && a.shape === "rect") { const [q0, q1] = a.pts, c4 = [q0, [q0[0], q1[1]], q1, [q1[0], q0[1]]].map((q) => c.px(q[0], q[1])); shape += `<path d="M${P([c4[0], c4[2]])}M${P([c4[1], c4[3]])}" stroke="${col}" stroke-opacity=".45" stroke-width="1" vector-effect="non-scaling-stroke"/>`; }
  const name = [a.name || pre?.label || "", a.alt].filter(Boolean).join(" · ");
  return defs + shape + (c.view.labels && name ? txt(lx, ly + 4 * s, name, col, 12 * s) : "");
}

// ---------- point symbols ----------
export function targetSym(x: number, y: number, s: number, label: string, col: string, on: boolean) {
  return `<g transform="translate(${x} ${y}) scale(${s})">${on ? `<circle r="20" fill="none" stroke="${YEL}" stroke-width="2"/>` : ""}<circle r="11" fill="${col}" fill-opacity=".14" stroke="${col}" stroke-width="2.2"/><path d="M0-16V-6M0 6V16M-16 0H-6M6 0H16" stroke="${col}" stroke-width="2.2"/>${label ? txt(0, -20, label, col, 12) : ""}</g>`;
}
const pointSym: Record<string, (c: string) => string> = {
  ip: (c) => `<path d="M0-8L8 7H-8Z" fill="#141518" stroke="${c}" stroke-width="2"/><text y="5" text-anchor="middle" font-size="7" font-weight="700" fill="${c}" font-family="Chakra Petch">IP</text>`,
  cp: (c) => `<rect x="-6" y="-6" width="12" height="12" fill="#141518" stroke="${c}" stroke-width="2"/>`,
  wp: (c) => `<circle r="5.5" fill="#141518" stroke="${c}" stroke-width="2"/><circle r="1.6" fill="${c}"/>`,
  pt: (c) => `<circle r="4.5" fill="${c}" stroke="#0b0c0e" stroke-width="1.2"/>`,
};
function plane(c: string, hdg: number) { return `<g transform="rotate(${hdg})"><path d="M0-11L2-4L11 1L11 3L2 1L1.5 7L4.5 10L4.5 11.5L0 10.5L-4.5 11.5L-4.5 10L-1.5 7L-2 1L-11 3L-11 1L-2-4Z" fill="${c}" stroke="#0b0c0e" stroke-width=".8"/></g>`; }
function ship(c: string, hdg: number) { return `<g transform="rotate(${hdg})"><path d="M0-15L5-9L5 13L-5 13L-5-9Z" fill="${c}" fill-opacity=".3" stroke="${c}" stroke-width="2"/><path d="M-3 4L3-8" stroke="${c}" stroke-width="1.4"/></g>`; }
/** A small info box (first line in colour); x,y = top-left in map units. */
export function infoBox(x: number, y: number, s: number, lines: string[], col: string, extra = "") {
  const W = Math.max(...lines.map((l) => l.length)) * 6.3 + 16, H = lines.length * 14 + 8;
  return { w: W * s, h: H * s, svg: `<g transform="translate(${x} ${y}) scale(${s})" ${extra}><rect width="${W}" height="${H}" rx="2" fill="#0b0c0e" fill-opacity=".86" stroke="${col}" stroke-width="1.2"/>${lines.map((l, i) => `<text x="8" y="${16 + i * 14}" font-size="${i ? 11 : 12}" font-weight="${i ? 500 : 700}" fill="${i ? "#dfe3e8" : col}" font-family="Chakra Petch,sans-serif">${esc(l)}</text>`).join("")}</g>` };
}
function diamond(c: string, st: string, r = 7) {
  if (st === "destroyed") c = "#80858e";
  return `<rect x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" transform="rotate(45)" fill="${c}" fill-opacity=".3" stroke="${c}" stroke-width="2.2"${st === "unconfirmed" ? ' stroke-dasharray="3 2"' : ""}/>${st === "unconfirmed" ? '<text y="4" text-anchor="middle" font-size="10" font-weight="700" fill="#fff" font-family="Chakra Petch">?</text>' : ""}`;
}
/** Where an element "is" (for notes linked to it and the selection ring). */
export function anchorOf(e: MEl): LL {
  if ("at" in e) return e.at;
  if (e.t === "area" && (e.shape === "rect" || e.shape === "track")) return [(e.pts[0][0] + e.pts[1][0]) / 2, (e.pts[0][1] + e.pts[1][1]) / 2];
  if (e.t === "area" && e.shape === "poly") return [e.pts.reduce((t, p) => t + p[0], 0) / e.pts.length, e.pts.reduce((t, p) => t + p[1], 0) / e.pts.length];
  return e.pts[0];
}
/** The points the editor can drag: "at", vertices, the note box. */
export function handles(e: MEl): { key: string; at: LL }[] {
  if (e.t === "line" || e.t === "airway" || e.t === "area") return e.pts.map((p, i) => ({ key: String(i), at: p }));
  return [{ key: "at", at: e.at }];
}

/** Every element: the coalition/own colour, its opacity × the view's, labels if on. */
export function drawEls(els: MEl[], c: Ctx, vbw: number, linkAt?: (id: string) => LL | null): string {
  const { px, view } = c, s = c.s * view.size;
  let out = "";
  const order: MEl["t"][] = ["area", "bull", "threat", "airway", "line", "hold", "point", "asset", "target", "note"];
  for (const t of order) for (const e of els) {
    if (e.t !== t) continue;
    const col = e.color || c.coalColor?.(e) || "#eceef1", w = e.w ?? 1, on = c.sel === e.id;
    const op = Math.max(0.15, Math.min(1, view.op * (e.op ?? 1)));
    let h = "";
    switch (e.t) {
      case "target": { const [x, y] = px(e.at[0], e.at[1]); h = targetSym(x, y, s, `${e.group}${e.el}`, col, on); if (view.labels && e.name) h += txt(x, y + 30 * s, e.name, "#fff", 11 * s); break; }
      case "point": { const [x, y] = px(e.at[0], e.at[1]);
        h = e.kind === "fix" || e.kind === "fixr" || e.kind === "rnav" ? navSym(e.kind, x, y, s, e.color || NAVC) : `<g transform="translate(${x} ${y}) scale(${s})">${(pointSym[e.kind] ?? pointSym.pt)(col)}</g>`;
        if (view.labels && e.name) h += txt(x, y + 18 * s, [e.name, e.alt].filter(Boolean).join(" · "), e.kind.startsWith("fix") || e.kind === "rnav" ? (e.color || "#cfe0ff") : col, 10.5 * s);
        break; }
      case "line": h = line(e.pts.map((p) => px(p[0], p[1])), e.style, col, s, w, view.labels ? e.name ?? "" : "", e.arrows ?? 3, vbw); break;
      case "airway": { const pts = e.pts.map((p) => px(p[0], p[1])), ac = e.color || (e.level === "L" ? "#8fd3a8" : NAVC);
        h = `<path d="M${P(pts)}" fill="none" stroke="${ac}" stroke-opacity=".75" stroke-width="${1.3 * w}" vector-effect="non-scaling-stroke"/>`;
        for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; let ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; if (ang > 90 || ang < -90) ang += 180;
          const dist = Math.round(brgDist(e.pts[i], e.pts[i + 1]).nm);
          h += `<g transform="translate(${mx} ${my}) rotate(${ang}) scale(${s})"><rect x="-20" y="-17" width="40" height="13" rx="6" fill="#0b0c0e" stroke="${ac}" stroke-width="1"/>${txt(0, -7, e.des, ac, 9.5)}${txt(-14, 13, String(dist), ac, 9, "middle", 600)}${e.mea ? txt(14, 13, e.mea, ac, 9, "middle", 600) : ""}</g>`; }
        break; }
      case "area": h = area(e, { ...c, s }, col, w); break;
      case "hold": { const [x, y] = px(e.at[0], e.at[1]), L = (parseFloat(e.leg) || 1) * (/nm/i.test(e.leg) ? NM : 4 * NM), wd = 2.2 * NM, k = e.side === "R" ? 1 : -1, sw = e.side === "R" ? 1 : 0;
        const d = `M${-L} 0H0A${wd / 2} ${wd / 2} 0 0 ${sw} 0 ${k * wd}H${-L}A${wd / 2} ${wd / 2} 0 0 ${sw} ${-L} 0Z`;
        h = `<g transform="translate(${x} ${y}) rotate(${e.inbound - 90})"><path d="${d}" fill="none" stroke="${col}" stroke-width="${1.8 * w}" vector-effect="non-scaling-stroke"/><path transform="translate(${-L / 2} 0) scale(${s})" d="M-5-5L3 0L-5 5" fill="none" stroke="${col}" stroke-width="2"/></g>`
          + `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-8L7 5H-7Z" fill="#0b0c0e" stroke="${col}" stroke-width="2"/>${view.labels ? txt(0, -14, [e.name || "HOLD", e.alt].filter(Boolean).join(" · "), col, 11) : ""}</g>`;
        break; }
      case "bull": { const [x, y] = px(e.at[0], e.at[1]);
        for (let k = 1; k <= e.n; k++) { const r = k * e.step * NM; h += `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${col}" stroke-opacity=".4" stroke-width="1" stroke-dasharray="5 5" vector-effect="non-scaling-stroke"/>${txt(x + r * 0.707, y - r * 0.707, String(k * e.step), col, 10 * s, "middle", 600)}`; }
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, r = e.n * e.step * NM; h += `<path d="M${x} ${y}L${x + Math.sin(a) * r} ${y - Math.cos(a) * r}" stroke="${col}" stroke-opacity=".22" vector-effect="non-scaling-stroke"/>`; }
        h += `<g transform="translate(${x} ${y}) scale(${s})"><circle r="10" fill="none" stroke="${col}" stroke-width="2"/><circle r="5" fill="none" stroke="${col}" stroke-width="2"/><circle r="1.8" fill="${col}"/>${txt(0, 25, e.name && !/^bullseye$/i.test(e.name) ? `BULLSEYE «${e.name}»` : "BULLSEYE", col, 11)}</g>`;
        break; }
      case "threat": { const [x, y] = px(e.at[0], e.at[1]), th = threatOf(e.unit), st = e.state ?? "active";
        const rNm = e.r ?? (th ? th[2] / 1852 : 0), R = rNm * NM, rc = st === "destroyed" ? "#8a8f98" : col;
        if (R > 0) h += st === "destroyed" ? `<circle cx="${x}" cy="${y}" r="${R}" fill="none" stroke="${rc}" stroke-opacity=".5" stroke-width="1.2" stroke-dasharray="2 5" vector-effect="non-scaling-stroke"/>`
          : `<circle cx="${x}" cy="${y}" r="${R}" fill="${rc}" fill-opacity="${st === "active" ? 0.1 : 0.05}" stroke="${rc}" stroke-opacity="${st === "active" ? 0.9 : 0.6}" stroke-width="${(st === "active" ? 2 : 1.5) * w}" ${st === "unconfirmed" ? 'stroke-dasharray="9 6"' : ""} vector-effect="non-scaling-stroke"/>`;
        if (e.acq && th && th[3]) h += `<circle cx="${x}" cy="${y}" r="${th[3] / 1852 * NM}" fill="none" stroke="${rc}" stroke-opacity=".45" stroke-width="1" stroke-dasharray="3 6" vector-effect="non-scaling-stroke"/>`;
        const lab = e.name || th?.[0] || e.unit;
        if (view.labels && R > 3 * NM) h += txt(x, y - R - 5 * s, `${lab} · ${Math.round(rNm * 10) / 10} NM`, rc, 11 * s);
        h += `<g transform="translate(${x} ${y}) scale(${s})">${diamond(col, st)}${txt(0, -14, lab, st === "destroyed" ? "#80858e" : col, 11)}</g>`;
        break; }
      case "asset": { const [x, y] = px(e.at[0], e.at[1]);
        h = `<g transform="translate(${x} ${y}) scale(${s * 1.2})">${e.kind === "carrier" || e.kind === "ship" ? ship(col, e.hdg ?? 0) : plane(col, e.hdg ?? 90)}</g>`;
        if (view.labels) { const lines = [[e.callsign, e.type].filter(Boolean).join(" · "), [e.freq, e.tacan && `TACAN ${e.tacan}`].filter(Boolean).join(" · "), [e.alt, e.info].filter(Boolean).join(" · ")].filter(Boolean); h += infoBox(x + 16 * s, y + 8 * s, s, lines, col).svg; }
        break; }
      case "note": {
        const target = e.link && linkAt ? linkAt(e.link) : null, [x, y] = target ? px(target[0], target[1]) : px(e.at[0], e.at[1]);
        const off = e.off ?? [30, -50], lines = e.text.split("\n").slice(0, 6);
        const box = infoBox(x + off[0] * s, y + off[1] * s, s, lines, col, `data-h="${e.id}|off" style="cursor:${c.edit ? "move" : "pointer"}"`);
        const bx = x + off[0] * s, by = y + off[1] * s, inside = x >= bx && x <= bx + box.w && y >= by && y <= by + box.h;
        if (!inside) { const ex = Math.max(bx, Math.min(bx + box.w, x)), ey = Math.max(by, Math.min(by + box.h, y)); h += `<path d="M${x} ${y}L${ex} ${ey}" stroke="${col}" stroke-width="1.1" vector-effect="non-scaling-stroke"/>`; }
        h += `<circle cx="${x}" cy="${y}" r="${3 * s}" fill="${col}"/>` + box.svg;
        if (target) h += `<g transform="translate(${bx - 2 * s} ${by - 2 * s}) scale(${s})"><rect x="-9" y="-9" width="18" height="18" rx="2" fill="#0b0c0e" stroke="${col}"/><path d="M-4 1L-1-2M-5.5-1.5a2.5 2.5 0 0 1 3.5-3.5l1.5 1.5M5.5 1.5a2.5 2.5 0 0 1-3.5 3.5l-1.5-1.5" stroke="${col}" stroke-width="1.5" fill="none"/></g>`;
        break; }
    }
    let hs = "";
    if (on && c.edit) for (const hd of handles(e)) { if (e.t === "note" && hd.key === "at" && e.link) continue; const [x, y] = px(hd.at[0], hd.at[1]); hs += `<rect data-h="${e.id}|${hd.key}" x="${x - 4.5 * c.s}" y="${y - 4.5 * c.s}" width="${9 * c.s}" height="${9 * c.s}" fill="#fff" stroke="${YEL}" stroke-width="${1.3 * c.s}" style="cursor:move"/>`; }
    if (on && c.edit && (e.t === "line" || e.t === "airway" || (e.t === "area" && e.shape === "poly"))) {
      const pts = e.pts.map((p) => px(p[0], p[1])), n = e.t === "area" ? pts.length : pts.length - 1;
      for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; hs += `<circle data-h="${e.id}|m${i}" cx="${(a[0] + b[0]) / 2}" cy="${(a[1] + b[1]) / 2}" r="${3.5 * c.s}" fill="#0b0c0e" stroke="${YEL}" stroke-width="${1.2 * c.s}" style="cursor:copy"/>`; }
    }
    const ring = on && !c.edit && e.t !== "target" ? (() => { const [x, y] = px(...anchorOf(e)); return `<circle cx="${x}" cy="${y}" r="${18 * s}" fill="none" stroke="${YEL}" stroke-width="2" vector-effect="non-scaling-stroke"/>`; })() : "";
    out += `<g data-id="${esc(e.id)}" opacity="${op}" style="cursor:pointer">${h}</g>${ring}${hs}`;
  }
  return out;
}

// ---------- measure (temporary, for everybody) ----------
export function measure(c: Ctx, m: { mode: "ab" | "drag" | "fixed"; a?: LL | null; b?: LL | null; r?: number }) {
  const { px, s } = c; if (!m.a) return "";
  const [ax, ay] = px(m.a[0], m.a[1]), dot = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="${3 * s}" fill="#0b0c0e" stroke="${YEL}" stroke-width="${1.2 * s}"/>`;
  if (m.mode === "fixed") { const R = (m.r ?? 10) * NM; return `<circle cx="${ax}" cy="${ay}" r="${R}" fill="none" stroke="${YEL}" stroke-width="1" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>` + dot(ax, ay) + txt(ax, ay - R - 6 * s, `${m.r} NM`, YEL, 12 * s); }
  if (!m.b) return dot(ax, ay);
  const [bx, by] = px(m.b[0], m.b[1]), r = brgDist(m.a, m.b);
  let h = `<path d="M${ax} ${ay}L${bx} ${by}" stroke="${YEL}" stroke-width="1.1" stroke-opacity=".85" ${m.mode === "ab" ? 'stroke-dasharray="5 4"' : ""} vector-effect="non-scaling-stroke"/>` + dot(ax, ay) + dot(bx, by);
  if (m.mode === "drag") h = `<circle cx="${ax}" cy="${ay}" r="${Math.hypot(bx - ax, by - ay)}" fill="${YEL}" fill-opacity=".03" stroke="${YEL}" stroke-width="1" stroke-opacity=".8" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>` + h;
  const lines = m.mode === "ab" ? [`${deg3(r.brg)}° · ${r.nm.toFixed(1)} NM`, `${(r.nm * 1.852).toFixed(0)} km · ${deg3(r.brg + 180)}°`] : [`R ${r.nm.toFixed(1)} NM`, `${(r.nm * 1.852).toFixed(0)} km · ${deg3(r.brg)}°`];
  return h + infoBox(m.mode === "ab" ? (ax + bx) / 2 + 12 * s : bx + 14 * s, m.mode === "ab" ? (ay + by) / 2 - 10 * s : by + 10 * s, s, lines, YEL).svg;
}
export { RED };
