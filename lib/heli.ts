// Landing Board · Elicotteri (Tommy 11/12/2026, previews elicotteri-v1 1–5): helicopter
// landings have their own reading and their own grade, from the US Army Aircrew Training
// Manual (TC 3-04.42: hover ±2 ft, drift 3 ft, heading ±10°), the FAA Helicopter Flying
// Handbook (approach angles: shallow ~5°, normal 8–12°, steep ~15°; running landing) and
// 14 CFR 27.725 (landing gear limit drop: about 500 ft/min).
//
// What is graded: the approach (the angle kept constant, the speed that keeps going down),
// the hover before the contact (height, drift, heading), and at the contact the sink rate,
// the slide (average of the last second: sideways, backwards, forwards), the heading against
// the track on a landing without hover, roll and pitch, G and the big bounce. Not graded:
// touchdown point, centreline, ILS dots and circuit. In the board: a hexagon, with the
// slide's direction as an arrow in the bottom-left corner when it is out of its window.
import { idxAt, posAt, velAt, type Obj } from "./acmi.ts";
import { num, range, type Params } from "./stats-params.ts";
import type { ApproachPt } from "./landing.ts";

const FT = 3.28084, KT = 1.943844, NM = 1852;
const deg = (r: number) => (r * 180) / Math.PI, rad = (d: number) => (d * Math.PI) / 180;
const wrap = (a: number) => ((a + 540) % 360) - 180;
const r1 = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

/** A helicopter landing, as read from the Tacview. */
export type HeliLanding = {
  /** From a hover (≥ hHovS seconds slow and low before the contact) or without one (running, or straight to the ground). */
  kind: "hover" | "run";
  /** Slide at the contact: average of the last second, forward and to the right (kt; negative = backwards, left). */
  sl: [number, number];
  roll: number | null;
  /** Heading against the track at the contact (deg), on a landing without hover. */
  yaw?: number;
  /** The hover: how long (s); its samples [s from its start, height ft, ft to the right, ft forward]
   *  from its mean position, in its mean heading; the largest heading change from the mean (deg). */
  hov?: { s: number; pts: [number, number, number, number][]; hdg: number };
  /** Where (Tommy 11/12): a field (away from airports and FARPs) or a ship; none = runway, pad, FARP or airport. */
  site?: "field" | "ship";
};

/** The helicopter's track over a moving deck (Tommy 19/12): x/y relative to the ship, same samples (so the same indices),
 *  heights unchanged. Hover, slide, drift and approach speeds are then read relative to the ship, not over the sea. */
export function relTo(o: Obj, ship: Obj): Obj {
  const x = o.x.slice(), y = o.y.slice();
  for (let i = 0; i < o.t.length; i++) { const q = posAt(ship, Math.min(ship.t1, Math.max(ship.t0, o.t[i]))); if (q) { x[i] -= q.x; y[i] -= q.y; } }
  return { ...o, x, y };
}

/** Reads the hover, the slide and the attitude at a helicopter's contact (sample ti). hag = height above the ground (m) of a sample. */
export function readHeli(o: Obj, ti: number, hag: (i: number) => number, P: Params): HeliLanding {
  const t = o.t[ti];
  const hd = isFinite(o.hdg[ti - 1]) ? o.hdg[ti - 1] : o.hdg[ti];
  const a = posAt(o, t - 1), b = posAt(o, t);
  const vx = a && b ? b.x - a.x : 0, vy = a && b ? b.y - a.y : 0;   // m in the last second
  const fwd = (vx * Math.sin(rad(hd)) + vy * Math.cos(rad(hd))) * KT, right = (vx * Math.cos(rad(hd)) - vy * Math.sin(rad(hd))) * KT;
  // The hover: going back from the contact while slow (< 5 kt) and low (< 10 m); without the
  // set-down at its end and the stop at its start (while still clearly going down or up).
  const vz = (i: number) => velAt(o, o.t[i], 1).vz;
  let k = ti - 1;
  while (k > 0 && t - o.t[k] < 180 && velAt(o, o.t[k], 1).gs * KT < 5 && hag(k) < 10) k--;
  let s0 = k + 1, s1 = ti - 1;
  while (s1 > s0 && vz(s1) < -0.15) s1--;
  while (s0 < s1 && Math.abs(vz(s0)) > 0.2) s0++;
  const roll = o.roll && isFinite(o.roll[ti - 1]) ? r1(o.roll[ti - 1]) : null;
  const out: HeliLanding = { kind: "run", sl: [r1(fwd), r1(right)], roll };
  if (s1 > s0 && o.t[s1] - o.t[s0] >= num(P, "hHovS")) {
    const idx: number[] = []; for (let i = s0; i <= s1; i++) idx.push(i);
    const mx = idx.reduce((s, i) => s + o.x[i], 0) / idx.length, my = idx.reduce((s, i) => s + o.y[i], 0) / idx.length;
    const sx = idx.reduce((s, i) => s + Math.sin(rad(o.hdg[i] || 0)), 0), cx = idx.reduce((s, i) => s + Math.cos(rad(o.hdg[i] || 0)), 0);
    const mh = deg(Math.atan2(sx, cx)), sh = Math.sin(rad(mh)), ch = Math.cos(rad(mh));
    const step = Math.max(1, Math.ceil(idx.length / 90));
    const pts = idx.filter((_, n) => n % step === 0 || n === idx.length - 1).map((i): [number, number, number, number] => {
      const dx = o.x[i] - mx, dy = o.y[i] - my;
      return [r1(o.t[i] - o.t[s0]), r1(hag(i) * FT), r1((dx * ch - dy * sh) * FT), r1((dx * sh + dy * ch) * FT)];
    });
    out.kind = "hover";
    out.hov = { s: r1(o.t[s1] - o.t[s0]), pts, hdg: r1(Math.max(...idx.map((i) => Math.abs(wrap((o.hdg[i] || 0) - mh))))) };
  } else {
    const v = velAt(o, t - 0.5, 1);
    if (v.gs * KT > 5 && isFinite(hd)) out.yaw = r1(wrap(hd - deg(Math.atan2(v.vx, v.vy))));
  }
  return out;
}

/** The final approach of a helicopter, from the stored path: distance to the contact (m),
 *  height (ft), ground speed (kt); the mean angle and how far it strayed from it, its kind,
 *  and the largest rise of the speed (kt) with where it went up. */
export function heliApproach(path: ApproachPt[], P: Params) {
  const d = (p: ApproachPt) => Math.hypot(p[0], p[1]);
  let k = path.length - 1;
  while (k > 0 && d(path[k - 1]) >= d(path[k]) - 15) k--;
  const maxD = num(P, "hApp") * NM;
  const pts = path.slice(k).filter((p) => d(p) <= maxD).map((p): [number, number, number] => [Math.round(d(p)), p[2], p[3]]);
  const angs = pts.filter((p) => p[0] >= 150 && p[2] >= 0 && p[1] > 15).map((p) => deg(Math.atan2(p[1] / FT, p[0])));
  let lo = Infinity, loI = 0, acc = 0, from = -1, to = -1;
  // Only in the air (over 15 ft): moving to the spot in a low hover taxi is not the approach.
  pts.forEach((p, i) => { if (p[1] <= 15) return; if (p[2] < lo) { lo = p[2]; loI = i; } if (p[2] - lo > acc) { acc = p[2] - lo; from = loI; to = i; } });
  if (angs.length < 4) return { pts, acc: r1(acc), from, to };
  const ang = angs.reduce((a, x) => a + x, 0) / angs.length;
  const dev = Math.max(...angs.map((x) => Math.abs(x - ang)));
  const [sh, st] = range(P, "hKind");
  return { pts, ang: r1(ang), dev: r1(dev), kind: (ang < sh ? "shallow" : ang > st ? "steep" : "normal") as "shallow" | "normal" | "steep", acc: r1(acc), from, to };
}

/** The slide's direction as one of 8 (0 forward, then clockwise: 2 right, 4 backwards, 6 left). */
export const slideDir = (sl: [number, number]) => ((Math.round(deg(Math.atan2(sl[1], sl[0])) / 45) % 8) + 8) % 8;

/** How far out the slide is: 0 in its window, 1 a little, 2 a lot. */
export function slideLevel(h: HeliLanding, P: Params): 0 | 1 | 2 {
  const lv = (v: number, [a, b]: [number, number]) => (v <= a ? 0 : v <= b ? 1 : 2);
  const [f, r] = h.sl;
  const fw = f >= 0 ? lv(f, range(P, h.kind === "hover" ? "hSlFwd" : "hRun")) : lv(-f, range(P, "hSlBack"));
  return Math.max(fw, lv(Math.abs(r), range(P, "hSlLat"))) as 0 | 1 | 2;
}
