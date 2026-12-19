// Landing Board · Atterraggi (design of 8/12/2026 with Tommy, previews atterraggi-board-v1
// 1–16): every runway landing read from the Tacview and graded with points 5 → 1.
//
// Rules decided with Tommy:
// - The grade starts at 5 and loses points for each item out of its window: rate at the
//   contact, AoA, pitch, drift, touchdown point, distance from the centreline, stability in
//   the last mile (glideslope and lineup in dots). A little out −0.5, a lot out −1.5; a big
//   bounce −1. Rounded, never below 1. Touching before the threshold or past the end, or off
//   the side, is "fuori pista": 1. Destroyed = D (0). A go-around = GA and doesn't count.
// - "In window" = the ideal. Windows per aircraft (AoA, pitch, rate): Standard e parametri.
// - Bounces: only a big one (higher than 1 m or more than 1 s in the air); small hops are fine.
// - Touchdown zone (ICAO): from the threshold, 900 m (a third of the runway if shorter);
//   past it = long (L). Ideal = the aiming point.
// - Corners: black dot = night, star = perfect, L = long, red R = big bounce.
//
// From the Tacview (verified on our files, 8/12): every aircraft has position, attitude,
// DCS's flat coordinates U/V and AGL every ~0.27 s; AoA only for the recording pilot (else
// pitch − flight path angle, within ~0.3° of the real one); no G, no "OnGround": the contact
// is the AGL coming back to its value on the ground. Runways are not in the Tacview: their
// table (lib/runways.ts) comes from DCS (Airbase:getRunways) and from the statics Tommy puts
// on each aiming point; until a runway is in it, touchdown point and centreline aren't judged.
import { idxAt, posAt, velAt, propAt, gAt, type Obj } from "./acmi.ts";
import { num, range, type Params } from "./stats-params.ts";
import { runwayFor, aimDist, onAxis, type Runway } from "./runways.ts";
import { stdOf } from "./landing-std.ts";
import { rwClass } from "./runway-marks.ts";
import { readCircuit } from "./circuit.ts";
import { readHeli, heliApproach, slideLevel, relTo, type HeliLanding } from "./heli.ts";
export { LANDING_STD, stdOf, type LandingStd } from "./landing-std.ts";

const FT = 3.28084, KT = 1.943844, NM = 1852;
const deg = (r: number) => (r * 180) / Math.PI, rad = (d: number) => (d * Math.PI) / 180;
const wrap = (a: number) => ((a + 540) % 360) - 180;
const r1 = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

/** Where the landing was on its runway (m), once the runway is known. */
export type OnRunway = { ab: string; name: string; len: number; wid: number; along: number; cross: number; aim: number; /** Measured end of the touchdown zone (m), when the runway has it. */ tdz?: number };
/** One sample of the approach: metres along the runway axis from the touchdown (negative =
 *  before it), metres to the right of it, height over the runway (ft), ground speed (kt),
 *  vertical speed (ft/min), AoA (deg, null when unknown). Every ~2 s, the last 5 minutes. */
export type ApproachPt = [number, number, number, number, number, number | null];

export type RunwayLanding = {
  at: number; fpm: number; g: number; gEst: boolean; carrier: boolean; place?: string;
  /** Measures at the contact. */
  aoa?: number | null; aoaRec?: boolean; pitch?: number | null; drift?: number | null; kt?: number;
  /** Big bounce (> 1 m or > 1 s in the air): how high (m) and how long (s). */
  bounce?: { h: number; s: number };
  night?: boolean; crash?: boolean;
  /** Axis of the rollout (true heading) and the touchdown in DCS coordinates (U/V of the Tacview). */
  axis?: number; u?: number; v?: number; /** Where (lat, lon): picks the map's runways. */ ll?: [number, number];
  rw?: OnRunway;
  path?: ApproachPt[];
  /** Landed in formation (Tommy 19/12): with whom, and the centre of its own half of the runway (m, > 0 = right). */
  form?: { with: string; c: number };
  /** Go-arounds before this landing (times, epoch ms). */
  ga?: number[];
  /** Grade given by hand (editor and admins): replaces the automatic one. */
  over?: { pts: number; by: string; at: string };
  /** Overhead in formation (Tommy 19/12): place in the break order (1 = the lead); the wingmen's break point isn't graded. */
  cpos?: number;
  /** Carrier practice (FCLP), ticked by hand: the circuit is graded on the Navy field break (Tommy 9/12). */
  fclp?: boolean;
  /** Helicopters (Tommy 11/12): hover, slide and attitude at the contact (lib/heli.ts). */
  hl?: HeliLanding;
  /** Wind on the final, 10 s before the contact (Tommy 19/12): true bearing it comes from and its speed (kt). Only in the
   *  Tacview of whoever recorded, and only for new imports. */
  wFrom?: number; wKt?: number;
};

// ---------------------------------------------------------------------------
// Reading the landing from the trajectory.

/** Sun height (deg) at a place and time: below −6° (civil twilight) it is night. */
export function sunElevation(lat: number, lon: number, ms: number) {
  const d = ms / 864e5 + 2440587.5 - 2451545.0;
  const g = rad((357.529 + 0.98560028 * d) % 360), q = (280.459 + 0.98564736 * d) % 360;
  const L = rad(q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)), e = rad(23.439 - 0.00000036 * d);
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = rad(((gmst * 15 + lon) % 360)) - ra;
  return deg(Math.asin(Math.sin(rad(lat)) * Math.sin(dec) + Math.cos(rad(lat)) * Math.cos(dec) * Math.cos(ha)));
}

type Ctx = { epoch: (t: number) => number; latLon: (x: number, y: number) => [number, number]; P: Params; /** A helicopter: contact after the hover, not where the descent stops. */ helo?: boolean;
  /** Read nothing after this time: the next take-off of the same aircraft (helicopter hops). */ until?: number;
  /** A helicopter landing on a ship (Tommy 19/12): movements and speeds relative to its deck. */ ship?: Obj;
  /** Ground elevation (m) at a point, from where the aircraft of the file taxied (see groundMap). */ groundZ?: (x: number, y: number) => number | undefined };

/** Ground elevation from the file itself (Tommy 19/12, Broken Spear at Incirlik): without AGL the contact is read on the
 *  altitude, and on a sloping runway the rollout ends metres lower than the touchdown (BlueRaven: 60 m at the contact,
 *  56 m at the stop), so the contact was found at the end of the rollout. Every aircraft below 40 kt is on the ground:
 *  their samples (taxiways, line-up, end of the rollouts) give the elevation, the nearest ones weighted by distance. */
export function groundMap(objs: Iterable<Obj>): (x: number, y: number) => number | undefined {
  const C = 100, cells = new Map<string, [number, number, number][]>();
  for (const o of objs) {
    if (o.kind !== "plane") continue;
    for (let i = 1; i < o.t.length; i += 2) {
      const dt = o.t[i] - o.t[i - 1]; if (dt <= 0) continue;
      if (Math.hypot(o.x[i] - o.x[i - 1], o.y[i] - o.y[i - 1]) / dt > 20) continue;   // 40 kt
      const k = `${Math.floor(o.x[i] / C)},${Math.floor(o.y[i] / C)}`;
      const a = cells.get(k) ?? []; if (a.length < 40) a.push([o.x[i], o.y[i], o.z[i]]); cells.set(k, a);
    }
  }
  return (x, y) => {
    const cx = Math.floor(x / C), cy = Math.floor(y / C);
    for (let r = 1; r <= 15; r++) {
      const near: [number, number][] = [];
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const [px, py, pz] of cells.get(`${cx + i},${cy + j}`) ?? []) near.push([Math.hypot(px - x, py - y), pz]);
      if (near.length >= 6 || (r === 15 && near.length)) {
        near.sort((a, b) => a[0] - b[0]);
        let w = 0, z = 0; for (const [d, pz] of near.slice(0, 24)) { const k = 1 / Math.max(20, d) ** 2; w += k; z += k * pz; }
        return z / w;
      }
    }
    return undefined;
  };
}

/** The landing that ends at about tl (the "Landed" time or the stop): undefined if no contact is found. */
export function readLanding(o: Obj, tl: number, c: Ctx, carrier: boolean): RunwayLanding | undefined {
  const agl = o.props.AGL;
  const i0 = Math.max(1, idxAt(o, tl - 300)), i1 = Math.max(i0, idxAt(o, Math.min(tl + (c.helo ? 180 : 30), c.until ?? Infinity)));
  if (i1 - i0 < 5) return undefined;
  const aglAt = (t: number) => { if (!agl?.length) return NaN; let lo = 0, hi = agl.length - 1; if (t <= agl[0][0]) return agl[0][1]; if (t >= agl[hi][0]) return agl[hi][1];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (agl[m][0] <= t) lo = m; else hi = m; } const f = (t - agl[lo][0]) / (agl[hi][0] - agl[lo][0] || 1); return agl[lo][1] + (agl[hi][1] - agl[lo][1]) * f; };
  const useAgl = !!agl && agl.filter(([t]) => t >= o.t[i0] && t <= o.t[i1]).length > 10;
  // Height of the wheels: AGL if the file has it, else the altitude.
  const H = (i: number) => (useAgl ? aglAt(o.t[i]) : o.z[i] - (c.groundZ?.(o.x[i], o.y[i]) ?? 0));
  // Its value on the ground: the median while rolling (the last 25 s, at taxi speed or rolling out).
  // A helicopter: the low fifth of the last 25 s before to 60 s after (a hover is longer than its rollout).
  const rolling: number[] = [];
  for (let i = i0; i <= i1; i++) if (velAt(o, o.t[i], 2).gs < 60 && o.t[i] >= tl - 25) rolling.push(H(i));
  if (rolling.length < 3) return undefined;
  const ground = [...rolling].sort((a, b) => a - b)[Math.floor(rolling.length / (c.helo ? 5 : 2))];
  const onG = (i: number) => H(i) <= ground + 0.35;
  // Contact = the first sample on the ground after the last one well in the air (≥ 5 m).
  let lastAir = -1;
  for (let i = i0; i <= i1; i++) if (H(i) > ground + 5 && o.t[i] < tl + 5) lastAir = i;
  if (lastAir < 0) return undefined;
  // Contact = where the descent stops near the ground (the first low point after the last
  // sample well in the air): the AGL of the reference point changes a little with the pitch
  // on the wheels, so the contact is the stop of the descent, not a fixed height.
  let ti = -1;
  // A helicopter (Tommy 11/12): one grade, on the final landing. The last stretch on the ground;
  // a touch before it counts only as a bounce of the same landing (back down within hHop seconds,
  // a few metres away): a touch on the runway, then a hover taxi to the apron, is graded on the apron.
  // Horizontal motion of a helicopter on a ship: relative to the deck (same samples, same indices).
  const g = c.helo && c.ship ? relTo(o, c.ship) : o;
  if (c.helo) {
    const runs: [number, number][] = [];
    for (let i = i0; i <= i1; i++) if (H(i) <= ground + 0.3) { const r = runs[runs.length - 1]; if (r && r[1] === i - 1) r[1] = i; else runs.push([i, i]); }
    let k = runs.length - 1;
    while (k > 0 && o.t[runs[k][1]] - o.t[runs[k][0]] < 3 && runs[k][1] < i1) k--;
    if (k >= 0) {
      let st = runs[k][0];
      while (k > 0 && o.t[st] - o.t[runs[k - 1][1]] <= num(c.P, "hHop") && Math.hypot(g.x[st] - g.x[runs[k - 1][1]], g.y[st] - g.y[runs[k - 1][1]]) < 5) { k--; st = runs[k][0]; }
      ti = st;
    }
  }
  else for (let i = lastAir + 1; i < i1; i++) {
    if (H(i) > ground + 3) continue;
    if (H(i + 1) - H(i) > -0.03 * (o.t[i + 1] - o.t[i]) / 0.27 || onG(i)) { ti = i; break; }
  }
  if (ti < 1) return undefined;
  const t = o.t[ti], h0 = H(ti);
  // Rate: the descent of the wheels in the last second before the contact (ft/min).
  let j = ti - 1;
  while (j > i0 && t - o.t[j] < 1) j--;
  const vs = (H(ti) - H(j)) / (t - o.t[j] || 1);
  const fpm = Math.round(vs * 60 * FT);
  // Big bounce: back in the air after the contact, higher than ldBounceM over the contact, or
  // clearly off the ground (> 0,3 m) for longer than ldBounceS. Small hops are fine (Tommy 8/12).
  let bounce: RunwayLanding["bounce"];
  { let start = -1, top = 0;
    for (let k = ti + 1; k <= i1 && o.t[k] - t < 20; k++) {
      const up = H(k) - h0;
      if (up > 0.3) { if (start < 0) start = o.t[k]; top = Math.max(top, up); }
      if (start >= 0 && (up <= 0.3 || k === i1)) { const s = o.t[k] - start; if (top > num(c.P, "ldBounceM") || s > num(c.P, "ldBounceS")) { bounce = { h: r1(top), s: r1(s) }; break; } start = -1; top = 0; }
    } }
  // Attitude and speed at the contact.
  const v = velAt(o, t - 0.5, 1);
  const gamma = deg(Math.atan2(v.vz, v.gs));
  const pitch = o.pitch && isFinite(o.pitch[ti - 1]) ? o.pitch[ti - 1] : null;
  const aRec = propAt(o, "AOA", t - 0.5);
  const aoa = aRec !== undefined ? aRec : pitch !== null ? pitch - gamma : null;
  const track = deg(Math.atan2(v.vx, v.vy));
  const hdg = isFinite(o.hdg[ti - 1]) ? o.hdg[ti - 1] : NaN;
  const drift = isFinite(hdg) ? wrap(hdg - track) : null;
  // Axis of the rollout: from the contact to 20 s later (or the slow-down).
  let k = ti;
  while (k < o.t.length - 1 && o.t[k] - t < 20 && velAt(o, o.t[k], 2).gs > 20) k++;
  const ax = deg(Math.atan2(o.x[k] - o.x[ti], o.y[k] - o.y[ti]));
  const axis = k - ti >= 3 && Math.hypot(o.x[k] - o.x[ti], o.y[k] - o.y[ti]) > 150 ? (ax + 360) % 360 : (track + 360) % 360;
  const ua = Math.sin(rad(axis)), va = Math.cos(rad(axis));
  // Height over the runway = altitude − (altitude at the contact − its AGL there).
  const elev = o.z[ti] - (useAgl ? H(ti) : 0);
  const path: ApproachPt[] = [];
  for (let tt = Math.max(o.t0, t - 300); tt <= t; tt += 2) {
    const p = posAt(g, tt); if (!p) continue;
    const dx = p.x - g.x[ti], dy = p.y - g.y[ti];
    const w = velAt(g, tt, 2);
    const pi = idxAt(o, tt), pp = o.pitch && pi >= 0 && isFinite(o.pitch[pi]) ? o.pitch[pi] : NaN;
    const ar = propAt(o, "AOA", tt);
    const a = ar !== undefined ? ar : isFinite(pp) ? pp - deg(Math.atan2(w.vz, w.gs)) : null;
    path.push([Math.round(dx * ua + dy * va), Math.round(dx * va - dy * ua), Math.round((p.z - elev) * FT), Math.round(w.gs * KT), Math.round(w.vz * 60 * FT), a === null ? null : r1(a)]);
  }
  // Go-arounds: low and lined up over this runway (< 30 m, within 3 km of the touchdown and
  // 300 m of the axis), then away again climbing over 100 m without touching.
  const ga: number[] = [];
  // Only after the aircraft has been higher than 300 m: the take-off from the same runway is not one.
  { let low = -1, up = false;
    for (let i = Math.max(0, idxAt(o, o.t0 + 30)); i < ti - 5; i++) {
      if (!up) { up = o.z[i] - elev > 300; continue; }
      const dx = o.x[i] - o.x[ti], dy = o.y[i] - o.y[ti];
      const al = dx * ua + dy * va, cr = dx * va - dy * ua;
      const h = o.z[i] - elev;
      const near = h < 30 && Math.abs(cr) < 300 && al > -3000 && al < 3000 && velAt(o, o.t[i], 2).gs > 40;
      if (near && low < 0) low = i;
      if (low >= 0 && h > 100) { const tl0 = o.t[low]; if (!ga.some((g) => Math.abs(g - c.epoch(tl0)) < 60_000)) ga.push(c.epoch(tl0)); low = -1; }
      if (low >= 0 && !near && h < 30) low = -1;
    } }
  const [lat, lon] = c.latLon(o.x[ti], o.y[ti]);
  const u = o.u?.[ti], vv = o.v?.[ti];
  const gRec = !!o.props.VerticalGForce, gTd = Math.max(...[-0.4, -0.2, 0, 0.2, 0.4].map((dt) => gAt(o, t + dt, 0.5)).filter((x) => isFinite(x)), 1);
  const out: RunwayLanding = { at: c.epoch(t), fpm, g: Math.round(gTd * 100) / 100, gEst: !gRec, carrier, aoa: aoa === null ? null : r1(aoa), aoaRec: aRec !== undefined || undefined, pitch: pitch === null ? null : r1(pitch), drift: drift === null ? null : r1(drift),
    kt: Math.round(v.gs * KT), bounce, night: sunElevation(lat, lon, c.epoch(t)) < -6, axis: Math.round(axis * 10) / 10, path, ga: ga.length ? ga : undefined };
  // WindSpeed m/s; WindDirection = where it blows TO (true), as checked for the carrier (lib/tacstats.ts).
  const ws = propAt(o, "WindSpeed", t - 10), wd = propAt(o, "WindDirection", t - 10);
  if (ws !== undefined && wd !== undefined && isFinite(ws) && isFinite(wd)) { out.wFrom = Math.round((wd + 180) % 360) % 360; out.wKt = Math.round(ws * KT); }
  if (c.helo) out.hl = readHeli(g, ti, (i) => H(i) - ground, c.P);
  if (u !== undefined && isFinite(u) && vv !== undefined && isFinite(vv)) { out.u = Math.round(u); out.v = Math.round(vv); }
  if (isFinite(lat) && isFinite(lon)) out.ll = [Math.round(lat * 1e4) / 1e4, Math.round(lon * 1e4) / 1e4];
  const rw = locate(out);
  if (rw) out.rw = rw;
  return out;
}

/** The landing on its runway, from the table of runways (undefined while it isn't there). */
export function locate(l: RunwayLanding, list?: Runway[]): OnRunway | undefined {
  if (l.u === undefined || l.v === undefined || l.axis === undefined) return undefined;
  const r = runwayFor(l.u, l.v, l.axis, list, l.ll);
  if (!r) return undefined;
  // DCS: x north, z east; the Tacview's U = z (east), V = x (north).
  const { along, cross } = onAxis(r, l.u, l.v);
  return { ab: r.ab, name: r.name, len: r.len, wid: r.wid, along: Math.round(along), cross: r1(cross), aim: aimDist(r), ...(r.tdz ? { tdz: r.tdz } : {}) };
}

// ---------------------------------------------------------------------------
// The grade.

/** The windows in use for an aircraft (the standard, or what Standard e parametri changed). */
export function windows(ac: string, P: Params) {
  const s = stdOf(ac);
  const g = (k: string) => P[`ld.${s.key}.${k}`];
  const aoa = s.aoa ? ((g("aoa") as [number, number] | undefined) ?? s.aoa) : undefined;
  const pitch = s.pitch !== undefined ? Number(g("pitch") ?? s.pitch) : undefined;
  const rate = (g("rate") as [number, number] | undefined) ?? s.rate;
  return { std: s, aoa, pitch, rate };
}

/** End of the touchdown zone: measured, or ICAO (900 m, half the runway when shorter than 1800 m). */
export const tdzOf = (r: OnRunway, P: Params) => r.tdz ?? Math.round(Math.min(num(P, "ldTdz"), r.len / 2));   // ICAO: 900 m from the threshold

export type ItemKey = "rate" | "g" | "aoa" | "pitch" | "drift" | "point" | "cl" | "gs" | "loc" | "bounce"
  /** Helicopters: slide, roll/pitch, heading vs track, hover height/drift/heading, approach angle, speed rising. */
  | "slide" | "att" | "yaw" | "hov" | "hdrift" | "hhdg" | "ang" | "acc";
export type Item = { k: ItemKey; level: 0 | 1 | 2; minus: number; v?: number };
/** zone: where the touchdown point fell (Tommy 9/12): from the centre of the aiming point. */
export type Zone = "off" | "short2" | "short1" | "ok" | "long1" | "long2" | "L";
export type LandingGrade = { pts: number; auto: boolean; items: Item[]; off: boolean; long: boolean; big: boolean; star: boolean; crash: boolean; zone?: Zone };

/** The runway of a landing as the table has it now (the aiming point and the marks may have
 *  changed since the Tacview was read); the stored one when it can't be found again. */
export function runwayOf(l: RunwayLanding): OnRunway | undefined {
  return (l.u !== undefined ? locate(l) : undefined) ?? l.rw;
}

/** The bands of the touchdown point, metres from the centre of the aiming point, by runway length. */
export function zonesOf(len: number, P: Params) {
  const k = rwClass(len);
  return { ob: num(P, `ldZob.${k}`), oa: num(P, `ldZoa.${k}`), s: num(P, `ldZs.${k}`), l: num(P, `ldZl.${k}`) };
}
/** Where a touchdown point (m from the threshold) falls on its runway. */
export function zoneAt(r: OnRunway, along: number, P: Params): Zone {
  const z = zonesOf(r.len, P), tdz = tdzOf(r, P), d = along - r.aim;
  if (along < 0 || along > r.len) return "off";
  if (along > tdz) return "L";
  return d < -z.s ? "short2" : d < -z.ob ? "short1" : d <= z.oa ? "ok" : d <= z.l ? "long1" : "long2";
}

/** AoA on the final, from 1 nm to the start of the flare (50 ft): the worst point out of the
 *  window and the window's middle when all in (Tommy 9/12: graded before the flare, not at the contact). */
export function finalAoa(l: RunwayLanding, win?: [number, number]) {
  if (!win || !l.path?.length) return undefined;
  const xs = finalLeg(l.path).filter((p) => -p[0] <= NM && p[2] > 50 && p[5] !== null).map((p) => p[5] as number);
  if (xs.length < 3) return undefined;
  const out = (a: number) => (a < win[0] ? win[0] - a : a > win[1] ? a - win[1] : 0);
  const worst = xs.reduce((w, a) => (out(a) > out(w) ? a : w), xs[0]);
  return { worst, out: out(worst), n: xs.length };
}

/** The final leg of the approach: going back from the touchdown while the aircraft keeps
 *  coming along the axis (an overhead break flies over the runway first: that isn't the final). */
export function finalLeg(path: ApproachPt[]): ApproachPt[] {
  let k = path.length - 1;
  while (k > 0 && path[k - 1][0] < path[k][0] - 5 && Math.abs(path[k - 1][1]) < 2500) k--;
  return path.slice(k);
}

/** Dots of the glideslope (3°, 0.35°/dot as an ILS) and of the localizer (1.25°/dot from its
 *  antenna at the far end of the runway) at a point of the approach. */
export function dotsAt(pt: ApproachPt, ref: { gpi: number; loc: number; offset: number }) {
  const d = ref.gpi - pt[0];          // m before the glidepath origin
  const gs = d > 50 ? (deg(Math.atan2(pt[2] / FT, d)) - 3) / 0.35 : 0;
  const dl = ref.loc - pt[0];
  const loc = dl > 50 ? deg(Math.atan2(pt[1] - ref.offset, dl)) / 1.25 : 0;
  return { gs, loc };
}
/** Reference of the approach charts: where the glidepath starts and where the localizer is,
 *  in metres along the axis from the touchdown. Without the runway: the touchdown point and 3 km past it. */
export function approachRef(l: RunwayLanding) {
  if (l.rw) return { gpi: -l.rw.along + l.rw.aim, loc: -l.rw.along + l.rw.len, offset: -l.rw.cross, thr: -l.rw.along };
  return { gpi: 0, loc: 3000, offset: 0, thr: undefined as number | undefined };
}

/** Formation landings (Tommy 19/12): two aircraft on the same runway, contacts within ldFormS seconds (6) and ldFormM metres (300)
 *  along it (Broken Spear: Spin and BlueRaven 4 s and 1 m apart; the interval landings are 15 s and 1.3 km apart or more).
 *  Each gets the other's name and the centre of its own half: the one further left takes the left half. Copies, the stored
 *  sorties are not changed, so the Tacview already loaded are read the same way. */
/** Greatest distance (m) between two aircraft landing on the same runway in the last minute before the first contact
 *  (Tommy 19/12: what makes a formation is flying close, not only touching down close in time). From the stored
 *  paths: one point every 2 s back from the contact, along and across the runway. Infinity without the paths. */
function apart(a: RunwayLanding, ra: OnRunway, b: RunwayLanding, rb: OnRunway): number {
  const pa = a.path ?? [], pb = b.path ?? []; if (!pa.length || !pb.length) return Infinity;
  const at = (l: RunwayLanding, p: ApproachPt[], r: OnRunway, ms: number) => { const k = p.length - 1 - Math.round((l.at - ms) / 2000); const q = p[k]; return k >= 0 && k < p.length ? [r.along + q[0], r.cross + q[1]] : undefined; };
  const t1 = Math.min(a.at, b.at); let mx = 0, n = 0;
  for (let ms = t1 - 60_000; ms <= t1; ms += 2000) { const A = at(a, pa, ra, ms), B = at(b, pb, rb, ms); if (!A || !B) continue; mx = Math.max(mx, Math.hypot(A[0] - B[0], A[1] - B[1])); n++; }
  return n >= 10 ? mx : Infinity;
}

export function markFormations<T extends { pilot: string; land?: RunwayLanding }>(ss: T[], P: Params): T[] {
  const on = ss.map((s) => (s.land && !s.land.carrier && !s.land.hl ? runwayOf(s.land) : undefined));
  const out = ss.map((s, i) => {
    const r = on[i]; if (!r || !s.land) return s;
    let best = -1, bd = Infinity;
    ss.forEach((x, j) => { const q = on[j]; if (j === i || !q || !x.land || q.ab !== r.ab || q.name !== r.name || x.pilot === s.pilot) return;
      const dt = Math.abs(x.land.at - s.land!.at) / 1000;
      if (dt <= num(P, "ldFormS") && dt < bd && apart(s.land!, r, x.land, q) <= num(P, "ldFormM")) { bd = dt; best = j; } });
    if (best < 0) return s;
    const q = on[best]!, half = r.wid / 2;
    return { ...s, land: { ...s.land, form: { with: ss[best].pilot, c: (r.cross <= q.cross ? -1 : 1) * half / 2 } } };
  });
  // Overhead in formation (Tommy 19/12): breaks on the same runway, each within ldCuFormS seconds of the one before,
  // are one formation; the lead breaks first, the wingmen later by design, so only the lead's break point is graded.
  const brk = out.map((s, i) => { const r = on[i], l = s.land; if (!r || !l) return undefined;
    const c = readCircuit(l, P, r); return c?.brk ? { i, rw: `${r.ab}|${r.name}`, t: l.at - (c.td.t - c.brk.t) * 1000 } : undefined; })
    .filter((x): x is { i: number; rw: string; t: number } => !!x).sort((a, b) => a.t - b.t);
  const gap = num(P, "ldCuFormS") * 1000;
  for (const rw of new Set(brk.map((b) => b.rw))) {
    let grp: typeof brk = [];
    const flush = () => { if (grp.length > 1) grp.forEach((b, k) => { out[b.i] = { ...out[b.i], land: { ...out[b.i].land!, cpos: k + 1 } }; }); grp = []; };
    for (const b of brk.filter((x) => x.rw === rw)) { if (grp.length && b.t - grp[grp.length - 1].t > gap) flush(); grp.push(b); }
    flush();
  }
  return out;
}

export function gradeLanding(l: RunwayLanding, ac: string, P: Params, end?: string): LandingGrade {
  const W = windows(ac, P);
  const slight = num(P, "ldSlight"), far = num(P, "ldFar");
  const items: Item[] = [];
  const add = (k: ItemKey, level: 0 | 1 | 2, v?: number) => items.push({ k, level, minus: level === 0 ? 0 : level === 1 ? slight : far, v });
  const crash = end === "crash" || !!l.crash;
  if (l.hl && W.std.key === "Elicotteri") return gradeHeli(l, l.hl, W.rate, P, add, items, crash);
  // Rate: softer than the window is only a little out (it floats, lands long); harder is worse.
  const fpm = Math.abs(l.fpm);
  const [rLo, rHi] = W.rate;
  add("rate", fpm < rLo ? 1 : fpm <= rHi ? 0 : fpm <= rHi * (1 + num(P, "ldRateTol") / 100) ? 1 : 2, fpm);
  // G at the contact (Tommy 9/12): with rate and pitch, what counts at the touchdown. Old imports have g = 1 (not read).
  if (l.g > 1.001 && !crash) { const [a, b] = range(P, "ldG"); add("g", l.g <= a ? 0 : l.g <= b ? 1 : 2, l.g); }
  const fa = finalAoa(l, W.aoa);
  if (fa) add("aoa", fa.out === 0 ? 0 : fa.out <= num(P, "ldAoaTol") ? 1 : 2, r1(fa.worst));
  if (W.pitch !== undefined && l.pitch !== null && l.pitch !== undefined) {
    const over = l.pitch - W.pitch;
    add("pitch", l.pitch < -0.5 ? 2 : over <= 0 ? 0 : over <= num(P, "ldPitchTol") ? 1 : 2, l.pitch);
  }
  const helo = W.std.key === "Elicotteri";
  if (!helo && l.drift !== null && l.drift !== undefined) { const [a, b] = range(P, "ldDrift"); const d = Math.abs(l.drift); add("drift", d <= a ? 0 : d <= b ? 1 : 2, l.drift); }
  let off = false, long = false, zone: Zone | undefined;
  const rw = runwayOf(l);
  if (rw) {
    const r = rw, half = r.wid / 2;
    zone = zoneAt(r, r.along, P);
    if (zone === "off" || Math.abs(r.cross) > half) { off = true; zone = "off"; }
    long = zone === "L";
    add("point", zone === "ok" ? 0 : zone === "short1" || zone === "long1" ? 1 : 2, r.along);
    // In formation (Tommy 19/12) there is no line to follow: bands ×ldFormX, from the centre of its own half.
    const fx = l.form ? num(P, "ldFormX") : 1;
    const [a0, b0] = range(P, "ldCl"), a = a0 * fx, b = b0 * fx; const pc = (Math.abs(r.cross - (l.form?.c ?? 0)) / half) * 100;
    add("cl", pc <= a ? 0 : pc <= b ? 1 : 2, r.cross);
  }
  // Stability in the last mile: the largest deviation in dots, on the final only, and only
  // with the runway known (the glidepath starts at its aiming point).
  if (l.path?.length && rw && !helo) {
    const ref = approachRef({ ...l, rw });
    let gs = 0, loc = 0, n = 0;
    for (const p of finalLeg(l.path)) { const d = ref.gpi - p[0]; if (d > NM || d < 150) continue; const x = dotsAt(p, ref); gs = Math.max(gs, Math.abs(x.gs)); loc = Math.max(loc, Math.abs(x.loc)); n++; }
    if (n >= 3) { const [a, b] = range(P, "ldDots"); add("gs", gs <= a ? 0 : gs <= b ? 1 : 2, r1(gs)); add("loc", loc <= a ? 0 : loc <= b ? 1 : 2, r1(loc)); }
  }
  // re-checked against the current limits: a bounce stored under older ones (1 s) may no longer count (Tommy 19/12: 1,5 s)
  const big = !!l.bounce && (l.bounce.h > num(P, "ldBounceM") || l.bounce.s > num(P, "ldBounceS"));
  if (big) items.push({ k: "bounce", level: 2, minus: num(P, "ldBounce"), v: l.bounce!.h });
  let pts = Math.max(1, Math.round(5 - items.reduce((a, x) => a + x.minus, 0)));
  if (off) pts = 1;
  if (crash) pts = 0;
  const star = !crash && !off && !big && !long && items.every((x) => x.level === 0);
  if (l.over) return { pts: l.over.pts, auto: false, items, off, long, big, star: star && l.over.pts === 5, crash: l.over.pts === 0, zone };
  return { pts, auto: true, items, off, long, big, star, crash, zone };
}

/** Helicopters (Tommy 11/12/2026): no touchdown point, centreline, dots or circuit; approach,
 *  hover, slide and attitude instead. Softer than the window is never wrong (a hover landing is ~0 ft/min). */
function gradeHeli(l: RunwayLanding, h: HeliLanding, rate: [number, number], P: Params, add: (k: ItemKey, level: 0 | 1 | 2, v?: number) => void, items: Item[], crash: boolean): LandingGrade {
  const lv = (v: number, [a, b]: [number, number]) => (v <= a ? 0 : v <= b ? 1 : 2) as 0 | 1 | 2;
  const fpm = Math.abs(l.fpm);
  add("rate", fpm <= rate[1] ? 0 : fpm <= num(P, "hRate") ? 1 : 2, fpm);
  if (l.g > 1.001 && !crash) add("g", lv(l.g, range(P, "ldG")), l.g);
  add("slide", slideLevel(h, P), Math.hypot(h.sl[0], h.sl[1]));
  const att = Math.max(Math.abs(h.roll ?? 0), Math.abs(l.pitch ?? 0));
  if (h.roll !== null || (l.pitch !== null && l.pitch !== undefined)) add("att", lv(att, range(P, "hAtt")), att);
  if (h.yaw !== undefined) add("yaw", lv(Math.abs(h.yaw), range(P, "hYaw")), h.yaw);
  if (h.hov) {
    const hs = h.hov.pts.map((p) => p[1]), mid = hs.reduce((a, x) => a + x, 0) / hs.length;
    const dh = Math.max(...hs.map((x) => Math.abs(x - mid))), dd = Math.max(...h.hov.pts.map((p) => Math.hypot(p[2], p[3])));
    add("hov", lv(dh, range(P, "hHovH")), r1(dh)); add("hdrift", lv(dd, range(P, "hHovD")), r1(dd)); add("hhdg", lv(h.hov.hdg, range(P, "hHovY")), h.hov.hdg);
  }
  const ap = l.path?.length ? heliApproach(l.path, P) : undefined;
  if (ap?.dev !== undefined) add("ang", lv(ap.dev, range(P, "hAng")), ap.dev);
  if (ap && ap.pts.length >= 4) { const [a, b] = range(P, "hAcc"); add("acc", ap.acc <= a ? 0 : ap.acc <= b ? 1 : 2, ap.acc); }
  // re-checked against the current limits: a bounce stored under older ones (1 s) may no longer count (Tommy 19/12: 1,5 s)
  const big = !!l.bounce && (l.bounce.h > num(P, "ldBounceM") || l.bounce.s > num(P, "ldBounceS"));
  if (big) items.push({ k: "bounce", level: 2, minus: num(P, "ldBounce"), v: l.bounce!.h });
  let pts = Math.max(1, Math.round(5 - items.reduce((a, x) => a + x.minus, 0)));
  if (crash) pts = 0;
  const star = !crash && !big && items.every((x) => x.level === 0);
  if (l.over) return { pts: l.over.pts, auto: false, items, off: false, long: false, big, star: star && l.over.pts === 5, crash: l.over.pts === 0 };
  return { pts, auto: true, items, off: false, long: false, big, star, crash };
}

/** A "landing" that is really a crash (Tommy 17/12/2026): it hit the ground from above, far faster
 *  than any landing gear takes (tens of thousands of ft/min). Not a landing: the sortie ends in a crash. */
export const isImpact = (fpm: number, helo: boolean, P: Params) => Math.abs(fpm) >= (num(P, helo ? "hCrashFpm" : "ldCrashFpm") || (helo ? 2000 : 3000));
