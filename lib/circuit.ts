// The visual circuit before a runway landing (Tommy 9/12/2026), read from the approach path:
// overhead break (pass over the runway on its course, ~180° turn near it), downwind on the
// opposite course 0,5–2 nm abeam for at least 10 s, turn onto final within 2 nm. A downwind
// entered without the break is a "circuit without break", graded only on the points flown.
// Anything else (ILS, straight-in, short base) has no circuit. Graded 5 → 1 like the landing,
// apart from it, on the USAF overhead or, ticked by hand, on the Navy field break (FCLP).

import type { RunwayLanding, ApproachPt, OnRunway } from "./landing.ts";
import { CIRCUIT_STD, CIRCUIT_ITEMS, type Family, type CircuitStd, type Win } from "./circuit-std.ts";
import { num, type Params } from "./stats-params.ts";

const NM = 1852, KT = 0.514444;
const deg = (r: number) => (r * 180) / Math.PI;
const rel = (h: number) => ((h + 540) % 360) - 180;   // −180…180, 0 = the landing's course

export type CPt = { t: number; a: number; c: number; h: number; kt: number; hdg: number };
export type CItem = { k: keyof CircuitStd; v: number; win: Win; unit: string; level: 0 | 1 | 2 };
export type Circuit = { fam: Family; nobreak: boolean; init?: CPt; brk?: CPt; dw: { h: number; c: number; kt: number }; abeam: CPt; perch: CPt & { ang: number }; p90: CPt; roll: CPt; td: CPt; pts: CPt[]; items: CItem[]; grade: number };

/** The standard of a family, with what Standard e parametri changed. */
export function circuitStd(fam: Family, P?: Params): CircuitStd {
  const s: CircuitStd = { ...CIRCUIT_STD[fam] };
  for (const x of CIRCUIT_ITEMS) { const v = P?.[`cu.${fam}.${x.k}`]; if (Array.isArray(v) && s[x.k]) s[x.k] = v; }
  return s;
}

/** The path with time (s from the first point) and course (0 = the landing's); a = metres from the threshold. */
function timed(path: ApproachPt[], along0: number): CPt[] {
  const out: CPt[] = []; let t = 0;
  for (let i = 0; i < path.length; i++) {
    const p = path[i], prev = path[i - 1];
    if (prev) { const ds = Math.hypot(p[0] - prev[0], p[1] - prev[1]); t += ds / Math.max(30, ((p[3] + prev[3]) / 2) * KT); }
    const nx = path[Math.min(path.length - 1, i + 1)], pv = path[Math.max(0, i - 1)];
    out.push({ t, a: p[0] + along0, c: p[1], h: p[2], kt: p[3], hdg: (deg(Math.atan2(nx[1] - pv[1], nx[0] - pv[0])) + 360) % 360 });
  }
  return out;
}

const TOL: Record<keyof CircuitStd, number> = { init: 150, spd: 20, bspd: 20, brk: 0.25, dw: 150, abeam: 0.25, perch: 10, p90: 75, roll: 0.3, rollH: 100, fin: 5 };

/** The circuit, or undefined when the landing didn't come from one. */
export function readCircuit(land: RunwayLanding, P?: Params, rw: OnRunway | undefined = land.rw): Circuit | undefined {
  if (!rw || !land.path?.length) return undefined;
  const pts = timed(land.path, rw.along);
  const td = pts[pts.length - 1];
  // downwind: the last run on the opposite course, 0,5–2 nm abeam, at least 10 s
  const isDw = (p: CPt) => Math.abs(rel(p.hdg - 180)) < 15 && Math.abs(p.c) >= 0.5 * NM && Math.abs(p.c) <= 2 * NM;
  let e = pts.length - 1; while (e >= 0 && !isDw(pts[e])) e--;
  if (e < 0) return undefined;
  let b = e; while (b > 0 && isDw(pts[b - 1])) b--;
  if (pts[e].t - pts[b].t < 10) return undefined;
  const dwPts = pts.slice(b, e + 1), after = pts.slice(e);
  // rolled out on final (on course, near the axis), within 2 nm of the threshold
  const roll = after.find((p) => Math.abs(rel(p.hdg)) < 8 && Math.abs(p.c) < 60);
  if (!roll || roll.a < -2 * NM - 200) return undefined;
  // the break: before the downwind, the last point on the runway's course over or near the runway
  let bi = -1;
  for (let i = b - 1; i >= 0; i--) { const p = pts[i]; if (Math.abs(rel(p.hdg)) < 20 && Math.abs(p.c) < 500 && p.a > -2500 && p.a < rw.len + 1500 && p.h > 300) { bi = i; break; } }
  const brk = bi >= 0 ? pts[bi] : undefined;
  let init: CPt | undefined;
  if (brk) { let i = bi; while (i > 0 && Math.abs(rel(pts[i - 1].hdg)) < 20 && Math.abs(pts[i - 1].c) < 800 && brk.a - pts[i - 1].a < 3 * NM) i--; init = pts[i]; }
  const fam: Family = land.fclp ? "navy" : "usaf", S = circuitStd(fam, P);
  const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const dw = { h: avg(dwPts.map((p) => p.h)), c: avg(dwPts.map((p) => Math.abs(p.c))), kt: avg(dwPts.map((p) => p.kt)) };
  const abeam = dwPts.reduce((x, p) => (Math.abs(p.a) < Math.abs(x.a) ? p : x), dwPts[0]);
  const lastDw = dwPts[dwPts.length - 1];
  const perch = { ...lastDw, ang: deg(Math.atan2(Math.abs(lastDw.c), Math.max(1, -lastDw.a))) };
  const turn = pts.slice(e, pts.indexOf(roll) + 1);
  const p90 = turn.reduce((x, p) => (Math.abs(Math.abs(rel(p.hdg)) - 90) < Math.abs(Math.abs(rel(x.hdg)) - 90) ? p : x), turn[0]);
  const slight = num(P ?? {}, "ldSlight") || 0.5, far = num(P ?? {}, "ldFar") || 1.5;
  const items: CItem[] = [];
  const add = (k: keyof CircuitStd, v: number) => { const w = S[k]; if (!w) return; const out = v < w[0] ? w[0] - v : v > w[1] ? v - w[1] : 0; items.push({ k, v, win: w, unit: CIRCUIT_ITEMS.find((x) => x.k === k)!.unit, level: out === 0 ? 0 : out <= TOL[k] ? 1 : 2 }); };
  if (brk && init) {
    add("init", Math.round(init.h)); add("spd", Math.round(init.kt)); add("bspd", Math.round(brk.kt));
    if (!(land.cpos && land.cpos > 1)) add("brk", Math.round((Math.max(0, brk.a) / rw.len) * 100) / 100);
  }
  add("dw", Math.round(dw.h)); add("abeam", Math.round((dw.c / NM) * 100) / 100);
  if (S.perch) add("perch", Math.round(perch.ang));
  if (S.p90) add("p90", Math.round(p90.h));
  add("roll", Math.round((-roll.a / NM) * 100) / 100); add("rollH", Math.round(roll.h)); add("fin", Math.round(td.t - roll.t));
  const grade = Math.max(1, Math.round(5 - items.reduce((s, x) => s + (x.level === 0 ? 0 : x.level === 1 ? slight : far), 0)));
  return { fam, nobreak: !brk, init, brk, dw, abeam, perch, p90, roll, td, pts, items, grade };
}
