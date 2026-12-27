"use client";
// Intel map (design 6/12/2026, tried by Tommy in the admin lab, then moved into the campaign Intel): the whole DCS map of the
// theatre with its edge drawn, the game's airfields, points coloured by whoever adds them. Since 27/12: a canvas below
// with the background (relief, DCS, topographic, satellite: lib/map-tiles.ts) and the chart layers (airspaces, airways,
// waypoints: lib/chart-draw.ts), chosen in the menu «Mappa»; the SVG above has the elements.
// Filled-edge diamond = position from coordinates; dashed = approximate (clicked on the map);
// "?" = unconfirmed; grey = destroyed. Drawn in the theatre's own projection, like the F10 map.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { measure as drawMeasure } from "@/lib/map-draw";
import { DEFAULT_VIEW, type LL } from "@/lib/intel-map";
import { TileLayer, type Source, type View } from "@/lib/map-tiles";
import { baseOf, loadAirspaces, loadChart, noChart, pastOf, ptOf, type Airspace, type Base, type Chart, type Hit } from "@/lib/chart";
import { drawChart, findChart, screenX, screenY } from "@/lib/chart-draw";
import { BASE_TX, MapMenu, type Look } from "./MapMenu";
import { ChartCard } from "./ChartCard";
import type { Lang } from "@/lib/i18n";
import { formatCoord, toMgrs, type CoordFormat } from "@/lib/coords";
import { fromDcs, insideMap, toDcs, type Theatre } from "@/lib/dcs-maps";

const LOOK_KEY = "527th-map-look";
export type MapPoint = { id: string; lat: number; lon: number; label: string; color: string; approx?: boolean; state: "active" | "unconfirmed" | "destroyed" };
type Geo = { land: string; bd: string; ap: [string, number, number][] };
type VB = { x: number; y: number; w: number; h: number };

const TX = {
  it: { ap: "Aeroporti", st: { active: "Confermati", unconfirmed: "Non confermati", destroyed: "Distrutti" }, edge: "LIMITE MAPPA DCS", move: "Muovi il mouse sulla mappa", moveT: "Tocca la mappa per leggere le coordinate", helpT: "Due dita o + / − per lo zoom, trascina per spostarti", out: "fuori mappa", pick: "Clicca sulla mappa dove si trova, più o meno", home: "Tutta la mappa", zin: "Zoom avanti", zout: "Zoom indietro", lCoord: "Posizione da coordinate", lApprox: "Posizione approssimata", lUnc: "Non confermato", lDes: "Distrutto", lEdge: "Limite mappa DCS", help: "Rotellina o + / − per lo zoom, trascina per spostarti", map: "Mappa Intel", big: "Espandi", small: "Riduci", meas: "Misura", radius: "Raggio", mm: { ab: "A→B", drag: "Trascina", fixed: "Fisso" }, mh: { ab: "Clicca il primo punto e il secondo · Esc per togliere", drag: "Tieni premuto sul centro e trascina · Esc per togliere", fixed: "Scrivi il raggio e clicca il centro · Esc per togliere" } },
  en: { ap: "Airfields", st: { active: "Confirmed", unconfirmed: "Unconfirmed", destroyed: "Destroyed" }, edge: "DCS MAP EDGE", move: "Move the mouse over the map", moveT: "Tap the map to read the coordinates", helpT: "Two fingers or + / − to zoom, drag to move", out: "off the map", pick: "Click on the map where it roughly is", home: "Whole map", zin: "Zoom in", zout: "Zoom out", lCoord: "Position from coordinates", lApprox: "Approximate position", lUnc: "Unconfirmed", lDes: "Destroyed", lEdge: "DCS map edge", help: "Wheel or + / − to zoom, drag to move", map: "Intel map", big: "Expand", small: "Reduce", meas: "Measure", radius: "Radius", mm: { ab: "A→B", drag: "Drag", fixed: "Fixed" }, mh: { ab: "Click the first point and the second · Esc to clear", drag: "Hold on the centre and drag · Esc to clear", fixed: "Type the radius and click the centre · Esc to clear" } },
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const pad = (v: number, n: number) => String(v).padStart(n, "0");
const R = Math.PI / 180;

export function diamond(c: string, approx: boolean | undefined, st: MapPoint["state"], r = 6.5) {
  if (st === "destroyed") c = "#80858e";
  return `<rect x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" transform="rotate(45)" fill="${c}" fill-opacity="${st === "destroyed" ? 0.22 : 0.32}" stroke="${c}" stroke-width="2.2"${approx ? ' stroke-dasharray="3.2 2.2"' : ""}/>`
    + (st === "destroyed" ? `<path d="M-4-4L4 4M4-4L-4 4" stroke="#80858e" stroke-width="1.6"/>` : "")
    + (st === "unconfirmed" ? `<text y="4" text-anchor="middle" font-size="10" font-weight="700" fill="#fff" font-family="Chakra Petch,sans-serif">?</text>` : "");
}
export function Diamond({ color, approx, state, size = 16 }: { color: string; approx?: boolean; state: MapPoint["state"]; size?: number }) {
  return <svg width={size} height={size} viewBox="-9 -9 18 18" aria-hidden dangerouslySetInnerHTML={{ __html: diamond(color, approx, state, 5.5) }} />;
}

/** Extra layers drawn over the map (the event Intel): map units, units per pixel, view width. */
export type Overlay = (px: (lat: number, lon: number) => number[], s: number, vbw: number) => string;
type Meas = { mode: "" | "ab" | "drag" | "fixed"; a: LL | null; b: LL | null; r: number; done?: boolean };

/** "Espandi" of a whole section (Tommy 19/12): open with the event "527th-intel-expand" or a button, close with Esc; the page stops scrolling. */
export function useBig(): [boolean, (b: boolean) => void] {
  const [big, setBig] = useState(false);
  useEffect(() => {
    const open = () => setBig(true), key = (e: KeyboardEvent) => { if (e.key === "Escape") setBig(false); };
    window.addEventListener("527th-intel-expand", open); window.addEventListener("keydown", key);
    return () => { window.removeEventListener("527th-intel-expand", open); window.removeEventListener("keydown", key); };
  }, []);
  useEffect(() => { if (!big) return; const o = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = o; }; }, [big]);
  return [big, setBig];
}

export function IntelMap({ theatre: T, points, selected, onSelect, onPick, pickAt, fmt, lang, overlay, start, chips, under, noLeg, hideState, noAp, onDrag, crosshair, measure = false, tall, onContext, onHit, look, onLook, expand, big: bigOut, onBig, onHover }: {
  theatre: Theatre; points: MapPoint[]; selected?: string | null; onSelect?: (id: string | null) => void;
  onPick?: (lat: number, lon: number) => void; pickAt?: [number, number] | null; fmt: CoordFormat; lang: Lang;
  /** Event Intel (8/12): extra layers, first view, more chips, things over the map, no legend / state chips / built-in airfields. */
  overlay?: Overlay; start?: { lat: number; lon: number; w: number } | null; chips?: ReactNode; under?: ReactNode; noLeg?: boolean; hideState?: boolean; noAp?: boolean;
  /** Dragging what carries data-h="id|key" (the editor's handles): position and screen offset from the start. */
  onDrag?: (h: string, lat: number, lon: number, d: { dx: number; dy: number; end: boolean; s: number }) => void;
  /** Mouse position over the map (null when it leaves): the editor pastes there (Tommy 20/12). */
  onHover?: (at: [number, number] | null) => void;
  /** Right click (editor): position, where on screen, what was under it (data-id / data-ap). */
  onContext?: (lat: number, lon: number, x: number, y: number, hit: { id?: string; ap?: string }) => void;
  /** Click with the element or airfield under it (editor tools). */
  onHit?: (lat: number, lon: number, hit: { id?: string; ap?: string }) => boolean;
  /** Clicks place things (editor tools): crosshair cursor and no selection. */
  crosshair?: boolean;
  /** The measuring tool (Tommy 8/12: point to point, radius by dragging, fixed radius). */
  measure?: boolean; tall?: boolean;
  /** Background and chart layers. With onLook the parent keeps them and shows the menu «Mappa» (event Intel, editor);
   *  without, the map has its own menu and remembers the choice in this browser. */
  look?: Look; onLook?: (l: Look | null) => void;
  /** The "Espandi" button (19/12): the map almost full screen, closed with "Riduci" or Esc; full screen on a phone. */
  expand?: boolean;
  /** The section around the map expands instead of the map alone (event Intel, editor): its state and setter. */
  big?: boolean; onBig?: (b: boolean) => void;
}) {
  const L = TX[lang];
  const svg = useRef<SVGSVGElement>(null), ro = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const cv = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null);
  const [lay, setLay] = useState({ a: true });
  const [mine, setMine] = useState<Look>({ style: DEFAULT_VIEW.style, dark: DEFAULT_VIEW.dark });
  const [menu, setMenu] = useState(false);
  useEffect(() => { if (onLook) return; try { const v = localStorage.getItem(LOOK_KEY); if (v) setMine(JSON.parse(v)); } catch {} }, [onLook]);
  const lk: Look = onLook ? look ?? {} : mine;
  const putLook = (l: Look | null) => {
    if (onLook) { onLook(l); return; }
    setMine(l ?? { style: DEFAULT_VIEW.style, dark: DEFAULT_VIEW.dark }); try { if (l) localStorage.setItem(LOOK_KEY, JSON.stringify(l)); else localStorage.removeItem(LOOK_KEY); } catch {}
  };
  const base = useMemo(() => baseOf(T, lk.base), [T, lk.base]);
  // Chart layers: the files are read only when a layer is on (or an airfield is clicked).
  const [chart, setChart] = useState<Chart | null>(null), [air, setAir] = useState<Airspace[] | null>(null), [failed, setFailed] = useState(false);
  const [hit, setHit] = useState<Hit | null>(null), [hits, setHits] = useState<Hit[]>([]);
  const needChart = base.aw.on || base.wp.on || base.tp.on || !!hit;
  useEffect(() => { setChart(null); setAir(null); setHit(null); setHits([]); setFailed(false); }, [T.id, base.now]);
  useEffect(() => {
    if (!needChart || noChart(T, { now: base.now })) return;
    let live = true; loadChart(T, base.now).then((d) => { if (live) { setChart(d); setFailed(false); } }).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [T, base.now, needChart]);
  useEffect(() => {
    if (!base.as.on) return;
    let live = true; loadAirspaces(T, base.now).then((d) => { if (live) { setAir(d); setFailed(false); } }).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [T, base.now, base.as.on]);
  // A layer turned off takes its card away; so does an element of the map selected.
  useEffect(() => { if (hit && hit.t !== "ap" && !base[hit.t].on) setHit(null); }, [hit, base]);
  useEffect(() => { if (selected) setHit(null); }, [selected]);
  const [hide, setHide] = useState<Record<string, boolean>>({});
  const FULL: VB = { x: T.bounds.w / 100, y: -T.bounds.n / 100, w: (T.bounds.e - T.bounds.w) / 100, h: (T.bounds.n - T.bounds.s) / 100 };
  const home = (): VB => ({ x: FULL.x - FULL.w * 0.03, y: FULL.y - FULL.h * 0.09, w: FULL.w * 1.06, h: FULL.h * 1.17 });
  const first = (): VB => { if (!start) return home(); const d = toDcs(T, start.lat, start.lon); return { x: d.y / 100 - start.w / 2, y: -d.x / 100 - start.w * 0.3, w: start.w, h: start.w * 0.6 }; };
  const [ms, setMs] = useState<Meas>({ mode: "", a: null, b: null, r: 20 });
  const [bigIn, setBigIn] = useState(false);
  // A touch screen (no mouse hovering): the hints speak of fingers (21/12/2026).
  const [touch, setTouch] = useState(false);
  useEffect(() => { setTouch(window.matchMedia("(hover: none) and (pointer: coarse)").matches); }, []);
  const outer = !!onBig, big = outer ? !!bigOut : bigIn, setBig = (b: boolean) => (outer ? onBig!(b) : setBigIn(b));
  useEffect(() => {
    if (!expand || outer) return;
    const open = () => setBigIn(true), key = (e: KeyboardEvent) => { if (e.key === "Escape") setBigIn(false); };
    window.addEventListener("527th-intel-expand", open); window.addEventListener("keydown", key);
    return () => { window.removeEventListener("527th-intel-expand", open); window.removeEventListener("keydown", key); };
  }, [expand, outer]);
  useEffect(() => { if (!bigIn) return; const o = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = o; }; }, [big]);
  const st = useRef({ vb: first(), theatre: T.id, tiles: new Map<Source, TileLayer>(), coast: undefined as Path2D | undefined, busy: [] as [number, number, number, number][], raf: 0 });
  const props = useRef({ points, selected, lay, hide, pickAt, fmt, onSelect, onPick, overlay, onDrag, ms, crosshair, onContext, onHit, onHover, lk, base, chart, air, hit, clickChart });
  props.current = { points, selected, lay, hide, pickAt, fmt, onSelect, onPick, overlay, onDrag, ms, crosshair, onContext, onHit, onHover, lk, base, chart, air, hit, clickChart };

  useEffect(() => { fetch(`/maps/${T.id}/geo.json`).then((r) => r.json()).then(setGeo).catch(() => {}); }, [T.id]);
  useEffect(() => {
    if (!geo) return;
    st.current.coast = new Path2D(geo.land.split(";").map((r) => `M${r.replace(/ /g, "L")}Z`).join(""));
    return () => { for (const l of st.current.tiles.values()) l.stop(); st.current.tiles.clear(); };
  }, [geo]);

  const px = (lat: number, lon: number) => { const d = toDcs(T, lat, lon); return [d.y / 100, -d.x / 100]; };
  const ll = (X: number, Y: number) => fromDcs(T, -Y * 100, X * 100);

  // ---------- drawing ----------
  function draw() {
    const el = svg.current; if (!el || !geo) return;
    const W = el.clientWidth, H = el.clientHeight; if (!W) return;
    const S = st.current, P = props.current; let vb = S.vb;
    const asp = W / H;
    if (vb.w / vb.h > asp) { const nh = vb.w / asp; vb = { ...vb, y: vb.y - (nh - vb.h) / 2, h: nh }; } else { const nw = vb.h * asp; vb = { ...vb, x: vb.x - (nw - vb.w) / 2, w: nw }; }
    S.vb = vb; el.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    const s = vb.w / W, light = P.base.bg === "topo" || P.base.bg === "dcs" || (P.base.bg === "rel" && (P.lk.dark ?? 0) < 0.5);
    let h = `<defs><pattern id="hat" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45) scale(${s})"><path d="M0 0V14" stroke="#000" stroke-opacity=".35" stroke-width="6"/></pattern></defs>`;
    if (P.base.grid) h += grid(vb, s, light);
    const out = `M${vb.x - 1e4} ${vb.y - 1e4}h${vb.w + 2e4}v${vb.h + 2e4}h${-(vb.w + 2e4)}Z M${FULL.x} ${FULL.y}v${FULL.h}h${FULL.w}v${-FULL.h}Z`;
    h += `<path d="${out}" fill="#07080a" fill-opacity=".72" fill-rule="evenodd"/><path d="${out}" fill="url(#hat)" fill-rule="evenodd"/>`;
    h += `<rect x="${FULL.x}" y="${FULL.y}" width="${FULL.w}" height="${FULL.h}" fill="none" stroke="#f3b223" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
    h += `<text x="${FULL.x + FULL.w / 2}" y="${FULL.y + FULL.h + 16 * s}" text-anchor="middle" font-size="${11 * s}" font-weight="700" fill="#f3b223" font-family="Chakra Petch,sans-serif" letter-spacing=".08em">${L.edge}</text>`;
    if (P.lay.a && !noAp) for (const [n, x, y] of geo.ap) h += `<g data-ap="${esc(n)}" transform="translate(${y / 100} ${-x / 100}) scale(${s})"><title>${esc(n)}</title><circle r="5" fill="#141518" stroke="#c9ced6" stroke-width="1.5"/><path d="M-3 0H3M0-3V3" stroke="#c9ced6" stroke-width="1.2"/>${vb.w < 3200 ? `<text x="8" y="4" font-size="11" fill="#c9ced6" font-family="Saira,sans-serif" paint-order="stroke" stroke="#13243a" stroke-width="3">${esc(n)}</text>` : ""}</g>`;
    for (const p of P.points) {
      if (P.hide[p.state]) continue;
      const [x, y] = px(p.lat, p.lon), on = P.selected === p.id;
      h += `<g transform="translate(${x} ${y}) scale(${s})" data-id="${esc(p.id)}" style="cursor:pointer"><circle r="14" fill="transparent"/>${on ? '<circle r="16" fill="none" stroke="#f3b223" stroke-width="2"/>' : ""}${diamond(p.color, p.approx, p.state)}<text y="22" text-anchor="middle" font-size="11.5" font-weight="700" fill="#fff" font-family="Chakra Petch,sans-serif" paint-order="stroke" stroke="#000" stroke-width="3">${esc(p.label)}</text></g>`;
    }
    if (P.overlay) h += P.overlay(px, s, vb.w);
    if (P.ms.mode) h += drawMeasure({ px, s, view: { op: 1, size: 1, apNames: "icao", labels: true } }, { mode: P.ms.mode, a: P.ms.a, b: P.ms.b, r: P.ms.r });
    if (P.pickAt) { const [x, y] = px(P.pickAt[0], P.pickAt[1]); h += `<g transform="translate(${x} ${y}) scale(${s})" pointer-events="none"><circle r="20" fill="none" stroke="#fff" stroke-opacity=".5" stroke-dasharray="2 3"/>${diamond("#f3b223", true, "active")}</g>`; }
    const nm = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100].find((v) => v * 18.52 / s > 70) ?? 100, Lb = nm * 18.52, x0 = vb.x + vb.w - Lb - 58 * s, y0 = vb.y + vb.h - 14 * s;
    h += `<g><rect x="${x0 - 6 * s}" y="${y0 - 16 * s}" width="${Lb + 12 * s}" height="${24 * s}" fill="#0a0b0d" fill-opacity=".85"/><path d="M${x0} ${y0 - 4 * s}V${y0}H${x0 + Lb}V${y0 - 4 * s}" fill="none" stroke="#eceef1" stroke-width="1.5" vector-effect="non-scaling-stroke"/><text x="${x0 + Lb / 2}" y="${y0 - 6 * s}" text-anchor="middle" font-size="${10.5 * s}" fill="#eceef1" font-family="Chakra Petch,sans-serif">${nm} NM</text></g>`;
    el.innerHTML = h;
    S.busy = taken(el); paint();
  }
  const view = (): View => { const vb = st.current.vb, W = svg.current!.clientWidth; return { e: vb.x * 100, n: -vb.y * 100, m: (vb.w / W) * 100, W, H: svg.current!.clientHeight }; };
  const edgeOf = (v: View): [number, number, number, number] => [Math.max(0, screenX(v, T.bounds.w)), Math.max(0, screenY(v, T.bounds.n)), Math.min(v.W, screenX(v, T.bounds.e)), Math.min(v.H, screenY(v, T.bounds.s))];
  /** Space on screen taken by the buttons, the airfields and the elements: the chart's labels stay clear of it. */
  function taken(el: SVGSVGElement) {
    const o = el.getBoundingClientRect(), list: [number, number, number, number][] = [];
    const add = (x: Element, big = false) => { const r = x.getBoundingClientRect(); if (r.width && (big || (r.width < 190 && r.height < 90)) && r.right > o.left && r.left < o.right && r.bottom > o.top && r.top < o.bottom) { list.push([r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top]); return true; } return false; };
    for (const g of el.querySelectorAll("[data-ap],[data-id]")) if (!add(g)) for (const t of g.querySelectorAll("text")) add(t);
    for (const b of box.current?.querySelectorAll(".imaplay > *, .imapctl, .imapro, .imapscale") ?? []) add(b, true);
    return list;
  }
  /** The canvas: background and chart layers. */
  function paint() {
    const c = cv.current, el = svg.current; if (!c || !el || !el.clientWidth) return;
    const S = st.current, P = props.current, B: Base = P.base, v = view(), dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.round(v.W * dpr), hh = Math.round(v.H * dpr); if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh; }
    if (S.theatre !== T.id) { for (const l of S.tiles.values()) l.stop(); S.tiles.clear(); S.theatre = T.id; }
    const g = c.getContext("2d")!, edge = edgeOf(v);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.fillStyle = "#121417"; g.fillRect(0, 0, v.W, v.H);
    const layer = (k: Source) => { let l = S.tiles.get(k); if (!l) S.tiles.set(k, (l = new TileLayer(k, T, () => { cancelAnimationFrame(S.raf); S.raf = requestAnimationFrame(paint); }, S.coast))); return l; };
    if (edge[2] > edge[0] && edge[3] > edge[1]) {
      g.save(); g.beginPath(); g.rect(edge[0], edge[1], edge[2] - edge[0], edge[3] - edge[1]); g.clip();
      layer(B.bg).draw(g, v, dpr, B.op, P.lk); if (B.city.on) layer("city").draw(g, v, dpr, B.city.op);
      g.restore();
    }
    const a = P.hit?.t === "ap" ? geo?.ap.find((x) => x[0] === (P.hit as { dcs: string }).dcs) : null;
    if (a) { g.beginPath(); g.arc(screenX(v, a[2]), screenY(v, a[1]), 14, 0, 7); g.lineWidth = 2.5; g.strokeStyle = "#fff"; g.stroke(); }
    drawChart(g, { v, base: B, chart: P.chart, airspaces: P.air, sel: P.hit, edge, busy: S.busy, font: getComputedStyle(el).fontFamily });
  }
  /** A click on the chart layers or on an airfield. True if something was there. */
  function clickChart(X: number, Y: number, ap: string | undefined, touch: boolean, look = false): boolean {
    const P = props.current; if (P.onPick || P.crosshair) return false;
    const found = findChart({ v: view(), base: P.base, chart: P.chart, airspaces: P.air, sel: P.hit, edge: edgeOf(view()) }, X, Y, touch ? 1.7 : 1);
    if (look) return found.some((h) => h.t !== "as");
    if (ap && !noChart(T, { now: P.base.now })) loadChart(T, P.base.now).then((d) => { const h: Hit = { t: "ap", n: d.ap[ap] || ap, dcs: ap }; setHits([h, ...found]); setHit(h); }).catch(() => setFailed(true));
    else { setHits(found); setHit(found[0] ?? null); }
    return !!ap || found.length > 0;
  }
  /** From the card to another point or airway: its layer is turned on, the map moves if it is out of sight. */
  function goTo(h: Hit, keep?: boolean) {
    const P = props.current, p = (h.t === "wp" || h.t === "tp") && P.chart ? ptOf(P.chart, h.n) : null;
    if (h.t !== "ap" && !P.base[h.t].on) putLook({ ...P.lk, base: { ...P.lk.base, [h.t]: { ...P.lk.base?.[h.t], on: true } } });
    if (p) { const v = view(), X = screenX(v, p[0]), Y = screenY(v, p[1]), vb = st.current.vb; if (X < 20 || Y < 20 || X > v.W - 20 || Y > v.H - 20) st.current.vb = { ...vb, x: p[0] / 100 - vb.w / 2, y: -p[1] / 100 - vb.h / 2 }; }
    if (!keep) setHits([]); setHit(h);
  }
  function grid(vb: VB, s: number, light = false) {
    const gl = light ? 'stroke="#000" stroke-opacity=".1"' : 'stroke="#fff" stroke-opacity=".07"', gt = light ? "#4b5059" : "#7f8590";
    const stp = vb.w > 3000 ? 1 : vb.w > 900 ? 0.5 : vb.w > 300 ? 1 / 6 : vb.w > 60 ? 1 / 12 : 1 / 60;
    const lab = (v0: number, isLat: boolean) => { const v = Math.abs(v0); let d = Math.floor(v + 1e-9), m = Math.round((v - d) * 60); if (m === 60) { d++; m = 0; } return `${isLat ? (v0 < 0 ? "S" : "N") : (v0 < 0 ? "W" : "E")}${pad(d, isLat ? 2 : 3)}°${m ? pad(m, 2) + "'" : ""}`; };
    const [la0, lo0] = ll(vb.x, vb.y + vb.h), [la1, lo1] = ll(vb.x + vb.w, vb.y);
    const A0 = Math.max(T.dem.lat[0], Math.min(la0, la1) - 1), A1 = Math.min(T.dem.lat[1], Math.max(la0, la1) + 1), O0 = Math.max(T.dem.lon[0], Math.min(lo0, lo1) - 1), O1 = Math.min(T.dem.lon[1], Math.max(lo0, lo1) + 1);
    const ds = Math.max(stp / 4, 0.02); let g = "";
    for (let lo = Math.ceil(O0 / stp) * stp; lo <= O1; lo += stp) { let d = ""; for (let la = A0; la <= A1 + 1e-9; la += ds) { const [x, y] = px(la, lo); d += (d ? "L" : "M") + x.toFixed(1) + "," + y.toFixed(1); }
      const [tx] = px(ll(vb.x, vb.y + vb.h)[0], lo); g += `<path d="${d}" fill="none" ${gl} vector-effect="non-scaling-stroke"/><text x="${tx + 3 * s}" y="${vb.y + vb.h - 24 * s}" font-size="${10 * s}" fill="${gt}" font-family="Chakra Petch,sans-serif">${lab(lo, false)}</text>`; }
    for (let la = Math.ceil(A0 / stp) * stp; la <= A1; la += stp) { let d = ""; for (let lo = O0; lo <= O1 + 1e-9; lo += ds) { const [x, y] = px(la, lo); d += (d ? "L" : "M") + x.toFixed(1) + "," + y.toFixed(1); }
      const [, ty] = px(la, ll(vb.x, vb.y)[1]); g += `<path d="${d}" fill="none" ${gl} vector-effect="non-scaling-stroke"/><text x="${vb.x + 6 * s}" y="${ty - 3 * s}" font-size="${10 * s}" fill="${gt}" font-family="Chakra Petch,sans-serif">${lab(la, true)}</text>`; }
    return g;
  }

  // ---------- interaction ----------
  useEffect(() => { draw(); });   // every render (points, selection, layers)
  useEffect(() => {
    const el = svg.current; if (!el) return;
    const obs = new ResizeObserver(() => draw()); obs.observe(el);
    const toSvg = (e: { clientX: number; clientY: number }) => { const r = el.getBoundingClientRect(), v = st.current.vb, s = v.w / el.clientWidth; return [v.x + (e.clientX - r.left) * s, v.y + (e.clientY - r.top) * s]; };
    const wheel = (e: WheelEvent) => { e.preventDefault(); const [x, y] = toSvg(e); zoom(e.deltaY > 0 ? 1.25 : 0.8, x, y); };
    let dr: null | { x: number; y: number; vx: number; vy: number; mv: boolean; t: Element; h: string | null; m: boolean } = null;
    // Touch (21/12/2026, mobile review): two fingers pinch-zoom around their midpoint; a long press
    // (550 ms without moving) opens the editor's menu, as the right click does with a mouse.
    const pts = new Map<number, { x: number; y: number }>();
    let pinch: null | { d: number } = null;
    let hold: ReturnType<typeof setTimeout> | undefined;
    const spread = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const readout = (la: number, lo: number) => { const P = props.current;
      if (ro.current) ro.current.innerHTML = `${esc(formatCoord({ lat: la, lon: lo }, P.fmt === "mgrs" ? "dms" : P.fmt))}<br><span>MGRS</span> ${esc(toMgrs({ lat: la, lon: lo }))}${insideMap(T, la, lo) ? "" : ` <span style="color:#f3b223">· ${L.out}</span>`}`; };
    const down = (e: PointerEvent) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (e.pointerType === "touch") { const [x, y] = toSvg(e); readout(...ll(x, y)); }
      clearTimeout(hold);
      if (pts.size === 2) { pinch = { d: spread().d }; dr = null; return; }
      if (pts.size > 2) return;
      if (e.pointerType === "touch" && props.current.onContext) {
        const sx = e.clientX, sy = e.clientY, t0 = e.target as Element;
        hold = setTimeout(() => { if (!dr || dr.mv || pts.size !== 1) return; dr = null; const P = props.current; const [x, y] = toSvg({ clientX: sx, clientY: sy }), [la, lo] = ll(x, y), r = el.getBoundingClientRect();
          P.onContext?.(la, lo, sx - r.left, sy - r.top, { id: t0.closest?.("[data-id]")?.getAttribute("data-id") ?? undefined, ap: t0.closest?.("[data-ap]")?.getAttribute("data-ap") ?? undefined }); }, 550);
      }
      if (e.button !== 0) return;   // right click = the editor's menu (contextmenu), not a click
      const t = e.target as Element, P = props.current, h = P.onDrag ? t.closest?.("[data-h]")?.getAttribute("data-h") ?? null : null;
      // measuring by dragging: the centre where the button goes down
      const m = P.ms.mode === "drag" && !h;
      if (m) { const [x, y] = toSvg(e), p = ll(x, y); setMs((q) => ({ ...q, a: p, b: p })); }
      dr = { x: e.clientX, y: e.clientY, vx: st.current.vb.x, vy: st.current.vb.y, mv: false, t, h, m }; el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size === 2) { const q = spread(); if (q.d > 10) { const [x, y] = toSvg({ clientX: q.x, clientY: q.y }); zoom(pinch.d / q.d, x, y); pinch.d = q.d; } return; }
      const [x, y] = toSvg(e), [la, lo] = ll(x, y), P = props.current;
      P.onHover?.([la, lo]);
      readout(la, lo);
      if (!dr && e.pointerType === "mouse") { const q = el.getBoundingClientRect(); el.style.cursor = !P.ms.mode && P.clickChart(e.clientX - q.left, e.clientY - q.top, undefined, false, true) ? "pointer" : ""; }
      if (!dr) { if (P.ms.mode === "ab" && P.ms.a && !P.ms.done) setMs((q) => ({ ...q, b: [la, lo] })); return; }
      const dx = e.clientX - dr.x, dy = e.clientY - dr.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) dr.mv = true;
      if (dr.m) { setMs((q) => ({ ...q, b: [la, lo] })); return; }
      if (dr.h && P.onDrag) { if (dr.mv) P.onDrag(dr.h, la, lo, { dx, dy, end: false, s: st.current.vb.w / el.clientWidth }); return; }
      if (dr.mv) { const s = st.current.vb.w / el.clientWidth; st.current.vb = { ...st.current.vb, x: dr.vx - dx * s, y: dr.vy - dy * s }; draw(); }
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId); clearTimeout(hold);
      if (pinch) { if (!pts.size) pinch = null; dr = null; return; }
      const P = props.current;
      if (dr?.h && dr.mv && P.onDrag) { const [x, y] = toSvg(e), [la, lo] = ll(x, y); P.onDrag(dr.h, la, lo, { dx: e.clientX - dr.x, dy: e.clientY - dr.y, end: true, s: st.current.vb.w / el.clientWidth }); dr = null; return; }
      if (dr && !dr.mv && P.ms.mode && !dr.h) {
        const [x, y] = toSvg(e), p = ll(x, y);
        if (P.ms.mode === "fixed") setMs((q) => ({ ...q, a: p, b: null }));
        else if (P.ms.mode === "ab") setMs((q) => (!q.a || q.done ? { ...q, a: p, b: null, done: false } : { ...q, b: p, done: true }));
        dr = null; return;
      }
      if (dr && !dr.mv && !dr.m && P.onHit) { const [x, y] = toSvg(e), [la, lo] = ll(x, y), t = dr.t;
        if (P.onHit(la, lo, { id: t.closest?.("[data-id]")?.getAttribute("data-id") ?? undefined, ap: t.closest?.("[data-ap]")?.getAttribute("data-ap") ?? undefined })) { dr = null; return; } }
      if (dr && !dr.mv && !dr.m) { const g = dr.t.closest?.("[data-id]");
        const q = el.getBoundingClientRect();
        if (g && P.onSelect && !P.crosshair) { setHit(null); P.onSelect(g.getAttribute("data-id")); }
        else if (P.clickChart(e.clientX - q.left, e.clientY - q.top, dr.t.closest?.("[data-ap]")?.getAttribute("data-ap") ?? undefined, e.pointerType === "touch")) P.onSelect?.(null);
        else if (P.onPick) { const [x, y] = toSvg(e), [la, lo] = ll(x, y); if (insideMap(T, la, lo)) P.onPick(la, lo); }
        else P.onSelect?.(null); }
      dr = null;
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && props.current.hit) { e.stopImmediatePropagation(); setHit(null); return; } if (e.key === "Escape") setMs((q) => ({ ...q, a: null, b: null, done: false })); };
    window.addEventListener("keydown", key, true);
    const ctx = (e: MouseEvent) => { const P = props.current; if (!P.onContext) return; e.preventDefault(); const [x, y] = toSvg(e), [la, lo] = ll(x, y), t = e.target as Element, r = el.getBoundingClientRect();
      P.onContext(la, lo, e.clientX - r.left, e.clientY - r.top, { id: t.closest?.("[data-id]")?.getAttribute("data-id") ?? undefined, ap: t.closest?.("[data-ap]")?.getAttribute("data-ap") ?? undefined }); };
    el.addEventListener("contextmenu", ctx);
    const leave = () => props.current.onHover?.(null);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("wheel", wheel, { passive: false }); el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    return () => { el.removeEventListener("pointercancel", up); clearTimeout(hold); el.removeEventListener("contextmenu", ctx); window.removeEventListener("keydown", key, true); obs.disconnect(); el.removeEventListener("wheel", wheel); el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointerleave", leave); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo]);
  function zoom(f: number, cx?: number, cy?: number) {
    const v = st.current.vb; if (cx === undefined || cy === undefined) { cx = v.x + v.w / 2; cy = v.y + v.h / 2; }
    const nw = Math.min(FULL.w * 1.6, Math.max(3, v.w * f)), k = nw / v.w;
    st.current.vb = { x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k, w: v.w * k, h: v.h * k }; draw();
  }
  // Centre on the selected point when it changes from outside (a card clicked).
  const lastSel = useRef<string | null | undefined>(null);
  useEffect(() => {
    if (!selected || selected === lastSel.current) { lastSel.current = selected; return; }
    lastSel.current = selected;
    const p = points.find((q) => q.id === selected); if (!p) return;
    const [x, y] = px(p.lat, p.lon), v = st.current.vb;
    if (x < v.x || x > v.x + v.w || y < v.y || y > v.y + v.h) { const w = Math.min(v.w, 900), h = v.h * w / v.w; st.current.vb = { x: x - w / 2, y: y - h / 2, w, h }; draw(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  const chip = (on: boolean) => `chip${on ? " on" : ""}`;
  return (
    <div className={`imap${big && !outer ? " big" : ""}`}>
      {big && !outer && <div className="imapveil" onClick={() => setBig(false)} />}
      <div ref={box} className={`imapbox${onPick || crosshair || ms.mode ? " pick" : ""}${tall ? " tall" : ""}`}>
        <canvas ref={cv} aria-hidden />
        <svg ref={svg} role="img" aria-label={L.map} />
        <div className="imaplay">
          {!onLook && <button type="button" className={chip(menu)} aria-expanded={menu} onClick={() => setMenu(!menu)} data-guide="intel-map/base">{BASE_TX[lang].map} ▾</button>}
          {!noAp && <button type="button" className={chip(lay.a)} onClick={() => setLay({ a: !lay.a })}>✈ {L.ap}</button>}
          {chips}
          {measure && <span className="seg imeas" data-guide="intel-map/measure"><button type="button" className={chip(!!ms.mode)} onClick={() => setMs((q) => ({ ...q, mode: q.mode ? "" : "ab", a: null, b: null }))} title={L.meas}>📏 {L.meas}</button>
            {ms.mode && <>{(["ab", "drag", "fixed"] as const).map((k) => <button type="button" key={k} className={chip(ms.mode === k)} onClick={() => setMs((q) => ({ ...q, mode: k, a: null, b: null, done: false }))}>{L.mm[k]}</button>)}
              {ms.mode === "fixed" && <label className="imr"><input type="number" min={1} max={300} value={ms.r} onChange={(e) => setMs((q) => ({ ...q, r: Math.max(1, Math.min(300, +e.target.value || 1)) }))} aria-label={L.radius} /> NM</label>}</>}</span>}
          {!onPick && !hideState && (["active", "unconfirmed", "destroyed"] as const).map((k) => <button type="button" key={k} className={chip(!hide[k])} onClick={() => setHide({ ...hide, [k]: !hide[k] })}>{{ active: "◆", unconfirmed: "?", destroyed: "✕" }[k]} {L.st[k]}</button>)}
        </div>
        <div className="imapctl">
          <button type="button" aria-label={L.zin} onClick={() => zoom(0.6)}>+</button>
          <button type="button" aria-label={L.zout} onClick={() => zoom(1.6)}>−</button>
          <button type="button" aria-label={L.home} title={L.home} onClick={() => { st.current.vb = home(); draw(); }}>⌂</button>
          {expand && <button type="button" aria-label={big ? L.small : L.big} title={big ? L.small : L.big} onClick={() => setBig(!big)}>{big ? "✕" : "⛶"}</button>}
        </div>
        {big && !outer && <button type="button" className="btn s o imapsmall" onClick={() => setBig(false)}>{L.small}</button>}
        {!onLook && menu && <MapMenu T={T} lang={lang} look={lk} onLook={putLook} />}
        {hit && (hit.t === "as" || chart) && <ChartCard chart={chart} hit={hit} hits={hits} go={goTo} close={() => { setHit(null); setHits([]); }} lang={lang} hl={base.hl} setHl={(v) => putLook({ ...lk, base: { ...lk.base, hl: v } })} />}
        {under}{onPick && <div className="imappick">{L.pick}</div>}
        {ms.mode && <div className="imappick">{L.mh[ms.mode]}</div>}
        <div className="imapro" ref={ro}>{touch ? L.moveT : L.move}</div>
      </div>
      <p className="imapft">{BASE_TX[lang].foot[base.bg]}{pastOf(T) && !base.now ? ` · ${pastOf(T)}` : ""}. {BASE_TX[lang].sim}{failed && <span className="warn" role="status"> {BASE_TX[lang].err}</span>}</p>
      {!noLeg && <div className="imapleg">
        <span><Diamond color="#e5202e" state="active" />{L.lCoord}</span>
        <span><Diamond color="#e5202e" approx state="active" />{L.lApprox}</span>
        <span><Diamond color="#e5202e" state="unconfirmed" />{L.lUnc}</span>
        <span><Diamond color="#e5202e" state="destroyed" />{L.lDes}</span>
        <span><svg width="26" height="10" aria-hidden><path d="M1 5H25" stroke="#f3b223" strokeWidth="2" /></svg>{L.lEdge}</span>
        <span className="meta">{touch ? L.helpT : L.help}</span>
      </div>}
    </div>
  );
}
