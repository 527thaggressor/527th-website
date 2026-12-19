// Demo statistics for the "Modalità testing" (Tommy 8/12/2026): until real debriefs and
// Tacviews come in, the site can show every statistic filled for every member, Greenie
// Board included, to present the site. Generated, never saved: with testing off they
// are simply not there. Same numbers every time (seeded), so pages don't change on reload.
import type { MissionStats, Sortie, Moment, Launch, Pass, Grade, PassPoint } from "./tacstats.ts";
import { lsoComment, tols } from "./tacstats.ts";
import { withDefaults } from "./stats-params.ts";
import type { MissionInput, LogPilot } from "./flight-log.ts";
import type { RunwayLanding, ApproachPt } from "./landing.ts";
import { stdOf } from "./landing-std.ts";
import { aimCentre } from "./runway-marks.ts";

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// DCS type names, as a Tacview writes them.
const JETS = [
  { ac: "FA-18C_hornet", carrier: true, aa: ["AIM_120C", "AIM_9X"], ag: ["GBU_12", "GBU_38", "AGM_154", "AGM_88C", "AGM_84D"] },
  { ac: "F-16C_50", carrier: false, aa: ["AIM_120C", "AIM_9X"], ag: ["GBU_12", "GBU_38", "AGM_88C", "CBU_97"] },
  { ac: "F-14BU", carrier: true, aa: ["AIM_54C_Mk47", "AIM_7M", "AIM_9M"], ag: ["GBU_12", "GBU_16"] },
  { ac: "AV8BNA", carrier: true, aa: ["AIM_9M"], ag: ["GBU_12", "GBU_38", "AGM_65E"] },
  { ac: "A-10C_2", carrier: false, aa: ["AIM_9M"], ag: ["GBU_12", "AGM_65D", "CBU_97", "Mk_82"] },
  { ac: "AH-64D_BLK_II", carrier: false, aa: [], ag: ["AGM_114K", "HYDRA_70_M151"] },
];
const AIR_TGT = ["MiG-29A", "Su-27", "MiG-21Bis", "Su-24M", "MiG-23MLD", "J-11A", "Mi-24V"];
const GROUND_TGT = ["SA-11 Buk LN 9A310M1", "SA-6 Kub STR 9S91", "T-72B", "BMP-2", "Ural-375", "ZSU-23-4 Shilka", "S-300PS 5P85C ln", "Strela-1 9P31"];
const SHIP_TGT = ["Corvette 1124.4 Grisha", "Frigate 1135M Rezky"];
const AA_TASKS = ["BARCAP", "SWEEP", "ESCORT", "DCA", "INTERCEPT"];
const AG_TASKS = ["SEAD", "DEAD", "STRIKE", "CAS", "BAI", "Anti-ship"];
const GRADES: [Grade, number][] = [["_OK_", 0.06], ["OK", 0.34], ["(OK)", 0.26], ["---", 0.14], ["B", 0.1], ["WO", 0.05], ["C", 0.05]];

/** About a dozen demo missions over the last months, every member flying in most of them. */
export function demoMissions(members: LogPilot[], now = Date.now()): MissionInput[] {
  const out: MissionInput[] = [];
  const N = 16;
  for (let k = 0; k < N; k++) {
    const r = rng(1000 + k);
    const camp = k % 3 !== 2;
    const date = new Date(now - (N - k) * 9 * 864e5);
    date.setUTCHours(20, 0, 0, 0);
    const start = date.getTime();
    const day = Math.floor(k / 3) * 2 + (k % 3) + 1;
    const id = `demo-${k + 1}`;
    const title = camp ? `Operation Silent Strait 2026 - Day ${day}` : `Training ${k + 1} · Tactical School`;
    const st: MissionStats = { v: 1, files: [{ name: "demo.acmi", ref: date.toISOString(), dur: 7200 }], start, pilots: {}, sorties: [], moments: [], launches: [], passes: [] };
    const map: Record<string, string> = {};
    const tasks: Record<string, string> = {};
    for (const m of members) {
      const pr = rng(hash(m.id) + k * 7919);
      if (pr() > 0.72) continue;                          // didn't fly this one
      const tac = `${m.modex ? `${m.modex} | ` : ""}{527th} ${m.name}`;
      map[tac] = m.id;
      // Every 4th mission is a fighter sweep for everyone, so every pilot fills the air-to-air records too.
      const sweep = k % 4 === 1;
      const jet = sweep ? JETS[hash(m.id) % 3] : JETS[(hash(m.id) + (pr() < 0.2 ? 1 : 0)) % JETS.length];
      const aaRole = sweep || (jet.aa.length > 0 && pr() < (jet.ac === "F-14BU" ? 0.8 : jet.ac.startsWith("A") ? 0.1 : 0.45));
      tasks[m.id] = aaRole ? AA_TASKS[Math.floor(pr() * AA_TASKS.length)] : AG_TASKS[Math.floor(pr() * AG_TASKS.length)];
      st.pilots[tac] = { ac: jet.ac, coal: "blue" };
      const t0 = start + Math.round(pr() * 15 * 60_000);
      const dur = Math.round((55 + pr() * 80) * 60);
      const t1 = t0 + dur * 1000;
      const roll = pr();
      const end: Sortie["end"] = roll < 0.8 ? "landed" : roll < 0.88 ? "lost" : roll < 0.93 ? "ejected" : roll < 0.96 ? "crash" : "disconnected";
      const helo = jet.ac.startsWith("AH");
      const s: Sortie = { id: `s:${k}:${m.id}`, pilot: tac, ac: jet.ac, coal: "blue", t0, t1, dur, air: false, end,
        maxAlt: Math.round(helo ? 300 + pr() * 600 : 7000 + pr() * 7000), maxMach: Math.round((helo ? 0.22 : 0.85 + pr() * 0.6) * 100) / 100,
        maxG: Math.round((helo ? 1.8 : 4 + pr() * 4.5) * 10) / 10, gEst: true, refuels: [] };
      if (!helo && pr() < 0.35) s.refuels.push({ tanker: "KC-135MPRS Arco", at: t0 + dur * 400, contact: Math.round(120 + pr() * 360), hooks: 1 });
      const onCarrier = jet.carrier && pr() < 0.85;
      if (end === "landed" && onCarrier) s.land = { at: t1, fpm: -Math.round(500 + pr() * 300), g: Math.round((1.05 + pr() * 0.3) * 100) / 100, gEst: true, carrier: true };
      else if (end === "landed" || (end === "crash" && pr() < 0.4)) s.land = demoLanding(pr, jet.ac, t1, end === "crash");
      st.sorties.push(s);
      const mom = (x: Omit<Moment, "id" | "pilot" | "ac" | "coal">) => st.moments.push({ id: `${x.kind}:${k}:${m.id}:${st.moments.length}`, pilot: tac, ac: jet.ac, coal: "blue", ...x });
      mom({ at: t0, kind: "takeoff", place: onCarrier ? "CVN-71 Theodore Roosevelt" : "Al Dhafra AFB" });
      // Weapons and kills.
      const shoot = (w: string, aa: boolean, hit: boolean, target: string, at: number) => {
        const l: Launch = { id: `l:${k}:${m.id}:${st.launches.length}`, at, pilot: tac, ac: jet.ac, weapon: w, aa, hit, target,
          dist: Math.round(aa ? 9000 + pr() * 50000 : 4000 + pr() * 45000), alt: Math.round(helo ? 60 : 4000 + pr() * 6000), spd: Math.round(helo ? 110 : 420 + pr() * 180) };
        if (aa) { l.aspect = Math.round(pr() * 180); l.tAlt = Math.round(300 + pr() * 9000); l.tSpd = Math.round(380 + pr() * 250); } else if (!hit) l.miss = Math.round(10 + pr() * 150);
        st.launches.push(l);
        if (hit) mom({ at: at + 30_000, kind: aa ? "aa" : SHIP_TGT.includes(target) ? "ship" : "ag", target, weapon: w, dist: l.dist, alt: l.alt, tAlt: aa ? l.tAlt : 0,
          helo: target.startsWith("Mi-") || undefined, sead: !aa && /SA-|S-300|Shilka|Strela/.test(target) || undefined });
      };
      const shots = Math.floor(pr() * (aaRole ? 4 : 6)) + 1;
      for (let i = 0; i < shots; i++) {
        const at = t0 + Math.round(dur * (0.25 + 0.5 * (i / shots)) * 1000);
        if (aaRole) shoot(jet.aa[Math.floor(pr() * jet.aa.length)], true, pr() < 0.55, AIR_TGT[Math.floor(pr() * AIR_TGT.length)], at);
        else { const ship = tasks[m.id] === "Anti-ship"; shoot(jet.ag[Math.floor(pr() * jet.ag.length)], false, pr() < 0.7, ship ? SHIP_TGT[Math.floor(pr() * 2)] : GROUND_TGT[Math.floor(pr() * GROUND_TGT.length)], at); }
      }
      if (end === "lost" || end === "ejected" || end === "crash") mom({ at: t1, kind: "loss", ...(end === "crash" ? { text: "crash" } : { by: AIR_TGT[Math.floor(pr() * 3)], weapon: "R-77" }) });
      if (end === "ejected") mom({ at: t1 + 2000, kind: "eject" });
      if (end === "landed") mom({ at: t1, kind: "landing", place: onCarrier ? "CVN-71 Theodore Roosevelt" : "Al Dhafra AFB" });
      // Carrier passes for the carrier jets that came home to the boat.
      if (onCarrier && end === "landed") {
        const tries = !camp ? 3 : pr() < 0.2 ? 2 : 1;   // training nights: carrier quals, three passes
        for (let i = 0; i < tries; i++) st.passes.push(demoPass(pr, `p:${k}:${m.id}:${i}`, tac, jet.ac, t1 - (tries - i - 1) * 300_000, camp && i < tries - 1));
      }
    }
    // A friendly-fire kill now and then, so that part of the pages shows too.
    const flyers = Object.keys(map);
    if (k % 5 === 3 && flyers.length > 1) st.moments.push({ id: `ff:${k}`, at: start + 3_600_000, kind: "aa", pilot: flyers[0], ac: st.pilots[flyers[0]].ac, coal: "blue", target: st.pilots[flyers[1]].ac, targetPilot: flyers[1], weapon: "AIM_120C", tk: true });
    // Multicrew (Tommy 11/12): who didn't fly sits in the back of an F-14 or an Apache.
    const crew: Record<string, string[]> = {};
    const idle = members.filter((m) => !Object.values(map).includes(m.id));
    for (const [tac, p] of Object.entries(st.pilots)) if (/^F-14|^AH-64/.test(p.ac) && idle.length && (hash(tac) + k) % 3 !== 0) crew[tac] = [idle.shift()!.id];
    out.push({ event: { id, title, date: date.toISOString(), kind: camp ? "campaign" : "training", campaign: camp ? "Operation Silent Strait 2026" : undefined, day: camp ? day : undefined }, stats: st, map, crew, task: (mid) => tasks[mid] ?? "" });
  }
  return out;
}

// Runways of the demo landings (Persian Gulf): name, length, width, true course.
const DEMO_RWY = [{ ab: "Al Dhafra", name: "31L", len: 3660, wid: 45, hdg: 307 }, { ab: "Al Minhad", name: "27", len: 3950, wid: 60, hdg: 271 }, { ab: "Khasab", name: "19", len: 2500, wid: 45, hdg: 192 }];
/** A runway landing for the Landing Board: the approach of the last 5 minutes and the contact. */
function demoLanding(r: () => number, ac: string, at: number, crash: boolean): RunwayLanding {
  const FT = 3.28084, NM = 1852, rw = DEMO_RWY[Math.floor(r() * DEMO_RWY.length)];
  const std = stdOf(ac.replace("FA-18C_hornet", "F/A-18C").replace("F-16C_50", "F-16C").replace("A-10C_2", "A-10C").replace("AV8BNA", "AV-8B").replace("F-14BU", "F-14B"));
  if (std.key === "Elicotteri") return demoHeli(r, at, crash);
  const skill = r();                                   // 0 = sloppy, 1 = clean
  const aim = aimCentre(rw.len);                       // centre of the aiming point (ICAO by length class)
  const along = Math.round(aim - 90 + (1 - skill) * (r() * 700 - 200) + r() * 180);
  const cross = Math.round(((r() - 0.5) * (1.2 - skill) * 18) * 10) / 10;
  const [rLo, rHi] = std.rate;
  const fpm = -Math.round(rLo + (rHi - rLo) * (0.2 + 0.6 * r()) + (skill < 0.4 ? (rHi - rLo) * (0.3 + r()) : 0));
  const aoaMid = std.aoa ? (std.aoa[0] + std.aoa[1]) / 2 : 9;
  const aoa = Math.round((aoaMid + (r() - 0.5) * (4 - 3 * skill)) * 10) / 10;
  const pitch = Math.round((aoa - 1.2 + (r() - 0.5)) * 10) / 10;
  const drift = Math.round(((r() - 0.5) * (10 - 7 * skill)) * 10) / 10;
  const gs = std.key === "Elicotteri" ? 25 + Math.round(r() * 20) : 140 + Math.round(r() * 25);
  // Approach: final from ~6 nm, 3° to the aiming point, with this pilot's wobble.
  const path: ApproachPt[] = [];
  const gpi = aim - along, wob = 1 - skill;
  for (let k = 150; k >= 0; k--) {
    const d = -k * 2 * gs / 1.944;                     // m before the touchdown
    const dist = gpi - d;
    const dev = (Math.sin(k / 9) * 0.35 + Math.sin(k / 23) * 0.4) * wob;
    const h = Math.max(0, Math.tan(((3 + dev) * Math.PI) / 180) * dist) * FT;
    const lat = (Math.sin(k / 17) * 0.6 * wob) * Math.max(0, dist + rw.len) * 0.0218 * (k < 2 ? k / 2 : 1);
    path.push([Math.round(d), Math.round(lat + (k < 3 ? cross * (3 - k) / 3 : 0)), Math.round(k === 0 ? 0 : h), gs + Math.round(Math.sin(k / 11) * 6 * wob), Math.round(-Math.tan(Math.PI / 60) * gs / 1.944 * 60 * FT * (1 + dev / 3)), Math.round((aoaMid + Math.sin(k / 13) * 1.2 * wob) * 10) / 10]);
  }
  // About half the jets fly a visual circuit first (overhead break, sometimes joining the downwind
  // without it); carrier aircraft now and then as carrier practice (FCLP).
  const carrierAc = /F\/A-18|F-14|AV-8|Su-33/.test(std.key);
  const fclp = !crash && carrierAc && r() < 0.5;
  if (!crash && std.key !== "Elicotteri" && r() < (fclp ? 1 : 0.5)) {
    const c = demoCircuit(r, rw.len, along, aim, wob, fclp, gs, aoaMid);
    path.splice(0, path.length, ...c);
  }
  const bounce = skill < 0.15 ? { h: Math.round((0.8 + r()) * 10) / 10, s: Math.round((1.2 + r()) * 10) / 10 } : undefined;
  const ga = skill < 0.2 && r() < 0.5 ? [at - 9 * 60_000] : undefined;
  return { at, fpm, g: Math.round((1.05 + r() * 0.3 + (skill < 0.3 ? 0.3 + r() * 0.6 : 0)) * 100) / 100, gEst: true, carrier: false, aoa, pitch, drift, kt: gs, bounce, night: r() < 0.2, crash: crash || undefined,
    axis: rw.hdg, rw: { ab: rw.ab, name: rw.name, len: rw.len, wid: rw.wid, along, cross, aim }, path, ga, place: `${rw.ab} ${rw.name}`, fclp: fclp || undefined };
}

/** A visual circuit ending in the landing, every 2 s (the last 5 minutes): initial, overhead break
 *  (or joining the downwind without it), downwind, the turn to final and the final on 3°. */
function demoCircuit(r: () => number, len: number, along: number, aim: number, wob: number, fclp: boolean, gs: number, aoaMid: number): ApproachPt[] {
  const FT = 3.28084, NM = 1852, KT = 0.514444;
  const n = () => (r() - 0.5) * 2 * wob;                // −wob…wob
  const side = r() < 0.5 ? -1 : 1, nobreak = !fclp && r() < 0.12;
  const H0 = (fclp ? 800 : 1500) + n() * 250, V0 = (fclp ? 280 : 300) + n() * 30;
  const D = (fclp ? 1.0 : 1.0) * NM * (1 + n() * 0.3), dwH = (fclp ? 600 : 1500) + n() * 250;
  const brkA = len * Math.max(0.05, 0.25 + n() * 0.35), rollA = -(fclp ? 0.6 : 1.0) * NM * (1 + n() * 0.3);
  const glide = (a: number) => Math.max(0, Math.tan(Math.PI / 60) * (aim - a)) * FT;
  // legs: [length m, position at s, height at fraction, speed kt at fraction]
  type Leg = { L: number; at: (s: number) => [number, number]; h: (f: number) => number; v: (f: number) => number };
  const R = D / 2, legs: Leg[] = [];
  if (!nobreak) {
    const ini = 3 * NM;
    legs.push({ L: ini, at: (s) => [brkA - ini + s, 0], h: () => H0, v: () => V0 });
    legs.push({ L: Math.PI * R, at: (s) => { const t = s / R; return [brkA + R * Math.sin(t), side * (R - R * Math.cos(t))]; }, h: (f) => H0 + (dwH - H0) * f, v: (f) => V0 + (210 - V0) * f });
  }
  const dw0 = nobreak ? len + 2 * NM : brkA;
  legs.push({ L: dw0 - rollA, at: (s) => [dw0 - s, side * D], h: () => dwH, v: (f) => (nobreak ? 230 : 210) + (175 - (nobreak ? 230 : 210)) * f });
  const rollH = glide(rollA) + n() * 120;
  legs.push({ L: Math.PI * R, at: (s) => { const t = s / R; return [rollA - R * Math.sin(t), side * (R + R * Math.cos(t))]; }, h: (f) => dwH + (rollH - dwH) * f, v: (f) => 175 + (gs - 175) * f });
  legs.push({ L: along - rollA, at: (s) => [rollA + s, 0], h: (f) => { const a = rollA + f * (along - rollA); return f >= 1 ? 0 : glide(a) + (rollH - glide(rollA)) * (1 - f); }, v: () => gs });
  const out: ApproachPt[] = [];
  let li = 0, s = 0, prevH = legs[0].h(0);
  for (let guard = 0; guard < 2000; guard++) {
    const g = legs[li], f = Math.min(1, s / g.L), [a, c] = g.at(Math.min(s, g.L)), h = g.h(f), v = g.v(f);
    const onFinal = li === legs.length - 1;
    out.push([Math.round(a - along), Math.round(c), Math.round(h), Math.round(v), Math.round((h - prevH) * 30), Math.round((li >= legs.length - 2 ? aoaMid + Math.sin(guard / 7) * 0.9 * wob : 5 + r()) * 10) / 10]);
    prevH = h;
    if (onFinal && s >= g.L) break;
    s += v * KT * 2;
    while (s > legs[li].L && li < legs.length - 1) { s -= legs[li].L; li++; }
    if (li === legs.length - 1 && s > legs[li].L) s = legs[li].L;
  }
  out[out.length - 1][2] = 0;
  return out.slice(-150);
}

function demoPass(r: () => number, id: string, pilot: string, ac: string, at: number, bolterFirst: boolean): Pass {
  let x = r(), grade: Grade = "OK";
  for (const [g, p] of GRADES) { if (x < p) { grade = g; break; } x -= p; }
  if (bolterFirst) grade = "B";
  const result = grade === "B" ? "bolter" : grade === "WO" ? "wo" : "trap";
  const off = { _OK_: 0.05, OK: 0.15, "(OK)": 0.3, "---": 0.55, B: 0.45, WO: 0.7, C: 0.8 }[grade as string] ?? 0.3;
  // Each pilot has a habit (low in the middle, right at the ramp…), so "Difetti ricorrenti" shows something.
  const habit = hash(pilot) % 4, hk = (["X", "IM", "IC", "AR"] as const)[habit], hSign = hash(pilot + "s") % 2 ? 1 : -1;
  const pt = (k: number, key: "X" | "IM" | "IC" | "AR"): PassPoint => {
    const bias = key === hk && grade !== "_OK_" && r() < 0.6 ? 0.45 * hSign : 0;
    const gs = Math.round(((r() - 0.45) * off * 2 + bias) * 100) / 100, lu = Math.round((r() - 0.5) * off * 2 * 100) / 100;
    return { gs, lu, aoa: Math.round((8.1 + (r() - 0.5) * off * 3) * 10) / 10, h: Math.round(gs * 30 * k), s: Math.round(lu * 10) / 10 };
  };
  const pts = { X: pt(1, "X"), IM: pt(1, "IM"), IC: pt(0.6, "IC"), AR: pt(0.3, "AR") };
  const night = r() < 0.25;
  const FT = 3.28084, tan = Math.tan((3.5 * Math.PI) / 180);
  const glideFt = (d: number) => tan * (-d + 58.5) * FT;
  // Glideslope from the groove entry (~0.75 nm) to the ramp, following the deviations above.
  const gin = Math.round(1250 + r() * 400);
  // Deviations interpolated between the LSO points (X at the start, IM, IC, AR at the ramp).
  const KN: [number, PassPoint][] = [[1, pts.X], [0.55, pts.IM], [0.25, pts.IC], [0.05, pts.AR], [0, pts.AR]];
  const devAt = (d: number) => { const f = Math.min(1, -d / gin); for (let i = 0; i < KN.length - 1; i++) { const [fa, a] = KN[i], [fb, b] = KN[i + 1]; if (f <= fa && f >= fb) { const t = fa === fb ? 0 : (f - fb) / (fa - fb); return [b.gs + (a.gs - b.gs) * t, b.lu + (a.lu - b.lu) * t]; } } return [pts.X.gs, pts.X.lu]; };
  const prof: [number, number, number][] = [];
  for (let d = -gin; d <= 0; d += 50) { const [g, l] = devAt(d); prof.push([d, Math.round(Math.max(8, glideFt(d) + Math.tan((g * Math.PI) / 180) * -d * FT)), Math.round(Math.tan((l * Math.PI) / 180) * -d * 10) / 10]); }
  const ramp = Math.max(4, prof[prof.length - 1][1]);
  // Case I pattern: upwind on the starboard side, break, downwind 1.2 nm abeam, the 180 to the groove.
  const track: [number, number][] = [], talt: number[] = [];
  const pidx: NonNullable<Pass["pidx"]> = {};
  const P = { brk: 780 + r() * 80, dw: 560 + r() * 120, ab: 1.0 + r() * 0.35, n: 420 + r() * 80, f: 320 + r() * 80 };
  const abX = -P.ab * 1852;
  const add = (x: number, y: number, z: number) => { track.push([Math.round(x), Math.round(y)]); talt.push(Math.round(z)); };
  let far: [number, number, number][] | undefined, pre: [number, number, number][] = [];
  if (!night) {
    for (let y = -3000; y <= 1200; y += 200) add(300, y, P.brk);
    pidx.break = track.length - 1;
    for (let a = 0; a <= 180; a += 15) { const t = (a * Math.PI) / 180; add((300 + abX) / 2 + ((300 - abX) / 2) * Math.cos(t), 1200 + 700 * Math.sin(t), P.brk + (P.dw - P.brk) * (a / 180)); }
    pidx.downwind = track.length - 1;
    for (let y = 1200; y >= -gin; y -= 200) { add(abX, y, P.dw); if (pidx.abeam === undefined && y <= 0) pidx.abeam = track.length - 1; }
    const cx = abX / 2, R = -abX / 2;
    for (let a = 180; a <= 360; a += 5) { const t = (a * Math.PI) / 180; const z = a < 270 ? P.dw + (P.n - P.dw) * ((a - 180) / 90) : a <= 315 ? P.n + (P.f - P.n) * ((a - 270) / 45) : P.f + (prof[0][1] - P.f) * ((a - 315) / 45); add(cx + R * Math.cos(t), -gin + R * Math.sin(t) * 0.8, z); if (a === 270) pidx.ninety = track.length - 1; if (a === 315) pidx.fortyfive = track.length - 1; }
    pre = track.slice(pidx.abeam ?? 0).map(([x, y], i) => [y, talt[(pidx.abeam ?? 0) + i], x] as [number, number, number]).filter(([y]) => y < 0);
  } else {
    // Case III: holding in the marshal stack (angels A, A+15 nm behind the ship), commence, 4,000 ft/min
    // to the platform (5,000 ft), 2,000 ft/min to 1,200 ft, dirty-up at 10 nm, glideslope from 3 nm.
    const NM = 1852, A = 6000 + Math.floor(r() * 4) * 1000, fix = -(A / 1000 + 15) * NM, leg = 4 * NM, rad = 1.2 * NM;
    const path: [number, number, number][] = [];
    const wob = (i: number) => Math.sin(i / 7) * off * 80;
    // One and a half laps: outbound on the left, inbound on the right, back to the fix.
    const hold = (n: number) => { for (let k = 0; k < n; k++) {
      for (let y = fix; y >= fix - leg; y -= 400) path.push([y, A + wob(path.length), rad]);
      for (let a = 0; a <= 180; a += 15) { const t = (a * Math.PI) / 180; path.push([fix - leg - rad * Math.sin(t), A + wob(path.length), rad * Math.cos(t)]); }
      for (let y = fix - leg; y <= fix; y += 400) path.push([y, A + wob(path.length), -rad]);
      for (let a = 180; a <= 360; a += 15) { const t = (a * Math.PI) / 180; path.push([fix - rad * Math.sin(t), A + wob(path.length), rad * Math.cos(t)]); }
    } };
    hold(2);
    // Commence: from the fix, straight in.
    let z = A;
    for (let y = fix; y < -gin; y += 300) {
      const dnm = -y / NM, step = 300 / NM;
      if (z > 5000) z = Math.max(5000, z - 960 * step); else if (dnm > 10) z = Math.max(1200, z - 480 * step); else if (dnm > 3) z = 1200; else z = glideFt(y);
      path.push([y, z + Math.sin(y / 900) * off * 120, Math.sin(y / 1300) * off * 60 + (dnm > 12 ? Math.sin(y / 5000) * 150 : 0)]);
    }
    const cut = path.findIndex(([y], i) => path.slice(i).every(([yy]) => yy > -4 * NM));
    far = path.slice(0, cut).map(([y, zz, x]) => [Math.round(y), Math.round(zz), Math.round(x)]);
    pre = path.slice(cut).map(([y, zz, x]) => [Math.round(y), Math.round(zz), Math.round(x)]);
    for (const [y, zz, x] of path.filter(([y]) => y > -10 * NM)) add(x, y, zz);
  }
  pidx.groove = track.length;
  for (const [y, z, x] of prof) add(x, y, z);
  const comment = [lsoComment(pts, result, tols(withDefaults()))].filter(Boolean).join(" ");
  return { id, at, pilot, ac, ship: "CVN_71", case: night ? 3 : 1, night, result, grade, wire: result === "trap" ? (grade === "_OK_" || grade === "OK" ? 3 : 1 + Math.floor(r() * 4)) : undefined,
    auto: r() < 0.7, comment, groove: Math.round(14 + r() * 7 + (grade === "---" ? 4 : 0)), gin, ramp,
    pts, pattern: night ? {} : { break: Math.round(P.brk), downwind: Math.round(P.dw), abeam: Math.round(P.ab * 100) / 100, ninety: Math.round(P.n), fortyfive: Math.round(P.f) },
    ...(() => { if (night) return {}; const sh = (grade === "OK" || grade === "(OK)") && r() < 0.12; const kt = Math.round(sh ? 460 + r() * 70 : 320 + r() * 60); return { shitHot: sh || undefined, initKt: Math.round(sh ? kt + 5 : 310 + r() * 50), initZ: Math.round(760 + r() * 90), brkKt: kt, brkG: Math.round((sh ? kt / 100 + 0.2 + r() * 0.8 : 2.8 + r() * 1.4) * 10) / 10 }; })(),
    track, talt, pidx, prof, far, pre, aoaS: [...pre, ...prof].filter((_, i) => i % 2 === 0).map(([y]) => [y, Math.round((8.1 + Math.sin(y / 300) * off * 1.2 + (y > -gin ? 0 : -0.6 * Math.min(1, (-gin - y) / 400))) * 10) / 10] as [number, number]),
    spdS: [...pre, ...prof].filter((_, i) => i % 2 === 0).map(([y]) => [y, Math.round(140 + Math.sin(y / 420) * off * 6 + (y > -gin ? 0 : Math.min(110, (-gin - y) / 60)))] as [number, number]) };
}

// Helicopter landings (Tommy 11/12): FARPs and fields; an approach of ~5–15° from 1 nm slowing
// down (now and then speeding up again), a hover of a few seconds or none, and the contact with its slide.
const DEMO_PADS = ["FARP Bravo", "FARP London", "Al Dhafra", "Khasab", "Sir Abu Nuayr"];
function demoHeli(r: () => number, at: number, crash: boolean): RunwayLanding {
  const FT = 3.28084, NM = 1852, skill = r(), wob = 1 - skill;
  const ang = [5.5, 10, 14][Math.floor(r() * 3)] + (r() - 0.5) * 2;
  const hover = r() < 0.7, hovS = hover ? 3 + Math.round(r() * 12) : 0, hovH = 3 + r() * 3;
  const path: ApproachPt[] = [];
  const n = 60, d0 = 1.0 * NM, v0 = 70 + r() * 20, bump = skill < 0.5 ? 4 + r() * 10 * wob : 0, bumpAt = 0.3 + r() * 0.4;
  for (let k = n; k >= 0; k--) {
    const f = k / n, d = d0 * f;
    const a = ang + Math.sin(k / 5) * 2.2 * wob + (f > 0.3 && f < 0.5 ? 2.5 * wob : 0);
    const h = Math.max(hover ? hovH : 0, Math.tan((a * Math.PI) / 180) * d * FT);
    const kt = Math.max(hover ? 0 : 8, v0 * Math.pow(f, 0.8) + (Math.abs(f - bumpAt) < 0.08 ? bump * Math.cos(((f - bumpAt) / 0.08) * Math.PI / 2) : 0));
    path.push([-Math.round(d), Math.round(Math.sin(k / 9) * 15 * wob), Math.round(h), Math.round(kt), Math.round(-kt * 1.6878 * Math.tan((a * Math.PI) / 180) * 60), null]);
  }
  for (let t = 2; t <= hovS; t += 2) path.push([Math.round(Math.sin(t) * 2), 0, Math.round(hovH), 1, 0, null]);
  const pts: [number, number, number, number][] = [];
  for (let t = 0; t <= hovS; t += 0.27) pts.push([Math.round(t * 10) / 10, Math.round((hovH + Math.sin(t * 1.3) * (0.8 + 2.5 * wob)) * 10) / 10, Math.round((Math.sin(t / 2) * (0.6 + 3 * wob)) * 10) / 10, Math.round((Math.cos(t / 3) * (0.5 + 2 * wob) - 0.3) * 10) / 10]);
  const sl: [number, number] = hover ? [Math.round((r() * 2 + (skill < 0.3 ? 3 * r() : 0)) * 10) / 10, Math.round(((r() - 0.5) * 2 + (skill < 0.4 ? (r() < 0.5 ? -1 : 1) * (2 + r() * 3) : 0)) * 10) / 10]
    : [Math.round((8 + r() * 10 + (skill < 0.2 ? 8 : 0)) * 10) / 10, Math.round(((r() - 0.5) * 2 * (1 + 3 * wob)) * 10) / 10];
  const fpm = -Math.round(30 + r() * 80 + (skill < 0.35 ? 80 + r() * 200 : 0)), siteR = r();
  return { at, fpm, g: Math.round((1.02 + r() * 0.15 + (skill < 0.2 ? 0.4 : 0)) * 100) / 100, gEst: true, carrier: false, pitch: Math.round((2 + (r() - 0.5) * 4 * (1 + wob)) * 10) / 10, drift: null, kt: Math.round(Math.hypot(sl[0], sl[1])),
    bounce: skill < 0.1 ? { h: 1.1, s: 1.4 } : undefined, night: r() < 0.2, crash: crash || undefined, path, place: siteR < 0.25 ? undefined : siteR > 0.9 ? "LHA-1 Tarawa" : DEMO_PADS[Math.floor(r() * DEMO_PADS.length)],
    hl: { kind: hover ? "hover" : "run", sl, ...(siteR < 0.25 ? { site: "field" as const } : siteR > 0.9 ? { site: "ship" as const } : {}), roll: Math.round(((r() - 0.5) * 6 * (1 + wob)) * 10) / 10, ...(hover ? { hov: { s: hovS, pts, hdg: Math.round((2 + r() * 10 * wob) * 10) / 10 } } : { yaw: Math.round(((r() - 0.5) * 16 * (0.5 + wob)) * 10) / 10 }) } };
}
