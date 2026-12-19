// Pilot statistics from a Tacview (design of 8/12/2026 with Tommy, previews
// statistiche-tacview v1–v3, greenie-board v1–v4, record-personali v1–v3).
// Runs in the browser when the Tacview is uploaded: only the summary below is
// saved with the event, never the file's millions of samples.
//
// Rules decided with Tommy:
// - Sortie = take-off → landing or loss (an aircraft spawned in the air starts there).
// - Kills A/A and ground targets; a target hit by more than one shooter is shared, 1/N each.
// - No gun (weapons only: missiles, bombs, rockets, torpedoes).
// - Air-to-air refuelling: a session lasts while the receiver stays within 5 nm of
//   the tanker; it counts only with a real contact (behind, a few metres away, same
//   speed, ≥ 30 s in total) and, when the file has the fuel, if the fuel went up.
// - Carrier passes graded from the trajectory (as DKS does), always correctable by
//   the LSO; DCS's "no comms" is ignored: only the landing counts.
import { parseAcmi, idxAt, posAt, velAt, propAt, gAt, dist2, dist3, isHumanName, type Acmi, type Obj } from "./acmi.ts";
import { withDefaults, num, range, win, type Params } from "./stats-params.ts";
import { readLanding, groundMap, windows, isImpact, type RunwayLanding } from "./landing.ts";

const GROUND = new WeakMap<Acmi, (x: number, y: number) => number | undefined>();
const groundOf = (a: Acmi) => { let g = GROUND.get(a); if (!g) { g = groundMap(a.objects.values()); GROUND.set(a, g); } return g; };
import { nearRunway } from "./runways.ts";
import { toShip } from "./ship-frame.ts";

export type MomentKind = "takeoff" | "landing" | "aa" | "ag" | "ship" | "loss" | "eject" | "refuel" | "trap" | "manual";
export type Moment = {
  id: string; at: number; kind: MomentKind;
  pilot?: string; ac?: string; coal?: string;
  target?: string; targetPilot?: string; weapon?: string;
  /** Kill shared between shooters: everyone's name, and this pilot's share. */
  with?: string[]; share?: number;
  /** Loss: who shot (aircraft and pilot, when known). */
  by?: string; byPilot?: string;
  helo?: boolean; sead?: boolean; tk?: boolean;
  dist?: number; alt?: number; tAlt?: number;
  place?: string; text?: string;
  /** Edits (editor and admins, Tommy 8/12): hidden = deleted, but kept to restore; manual = added by hand. */
  hidden?: boolean; edited?: { by: string; at: string }; manual?: boolean; ref?: string;
  /** Stats DCS (Tommy 14/12): where it comes from (none = Tacview), the weapon guessed by the script
   *  (est), a static or a map building (cls). */
  src?: Src; est?: boolean; cls?: "static" | "scenery";
};
/** Where a record comes from, once a Stats DCS file is merged: dcs = only the script, both = matched. */
export type Src = "dcs" | "both";
export type Refuel = { tanker: string; at: number; contact: number; hooks: number; fuel?: number };
/** A landing: on a carrier only rate and G (the trap is in passes); on a runway everything the
 *  Landing Board grades (lib/landing.ts). */
export type Landing = RunwayLanding;
export type Sortie = {
  id: string; pilot: string; ac: string; coal: string; t0: number; t1: number; dur: number; air: boolean;
  /** lost = shot down, crash = destroyed with nobody's weapon, disconnected = left the server
   *  in the air (not a loss, Tommy 8/12), open = still flying when the recording ends. */
  end: "landed" | "lost" | "crash" | "ejected" | "disconnected" | "open";
  maxAlt: number; maxMach: number; maxG: number; gEst: boolean; refuels: Refuel[]; land?: Landing; hidden?: boolean; src?: Src;
};
export type Launch = { id: string; at: number; pilot: string; ac: string; weapon: string; aa: boolean; hit: boolean; target?: string;
  dist?: number; aspect?: number; tAlt?: number; tSpd?: number; alt?: number; spd?: number;
  /** Air-to-surface that missed: how far from the target it landed (m). */
  miss?: number; src?: Src };
export type PassPoint = { gs: number; lu: number; aoa?: number; h?: number; s?: number };   // h: ft above/below the glideslope, s: m right/left of the centreline
export type Grade = "_OK_" | "OK" | "(OK)" | "B" | "---" | "B---" | "WO" | "OWO" | "C" | "FD" | "NH";
export type Pass = {
  id: string; at: number; pilot: string; ac: string; ship: string; case: 1 | 3; night: boolean; result: "trap" | "bolter" | "wo";
  grade: Grade; wire?: number; tdY?: number; auto: boolean; shitHot?: boolean; comment: string; groove?: number;
  /** The ship at the groove: BRC (true course, deg), speed (kt), wind over the deck along the landing area and across it (kt, > 0 = from the left); wind only in the Tacview of the recorder. */
  brc?: number; shipKt?: number; wod?: number; wodX?: number;
  /** The true wind at the groove: where it comes from (true, deg) and its speed (kt). */ wFrom?: number; wKt?: number;
  /** At the contact with the deck (Tommy 19/12, for information, not graded): descent rate relative to the deck (ft/min),
   *  G, pitch (deg) and speed over the deck (kt). Only for new imports. */ tdc?: { fpm: number; g: number; pitch?: number; kt: number };
  pts: Partial<Record<"X" | "IM" | "IC" | "AR", PassPoint>>;
  pattern: Partial<Record<"break" | "downwind" | "abeam" | "ninety" | "fortyfive", number>>;
  /** Track around the ship (m, ramp at 0,0, final course up) and glideslope profile (m from the ramp, ft, lineup m). */
  track: [number, number][]; prof: [number, number, number][];
  /** Angled deck used for the track (degrees from the bow): the views turn it onto the ship's course with it. */
  ang?: number;
  /** Height (ft above the deck) at each point of the track, and where the pattern points are in it (indexes). */
  talt?: number[]; pidx?: Partial<Record<"break" | "downwind" | "abeam" | "ninety" | "fortyfive" | "groove", number>>;
  /** Case III: the whole approach, from the marshal stack to the groove (m along the final course, ft, m to the side). Case I: up to 10 nm behind the ship. */
  far?: [number, number, number][];
  /** The two minutes before the groove (the turn to final and the descent), same units as prof: the charts draw it as far as it fits. */
  pre?: [number, number, number][];
  /** AoA along pre + prof (m from the ramp, degrees), when the Tacview has it. */
  aoaS?: [number, number][];
  /** Break (Case I): speed at its start (kt) and the highest G in the turn to downwind. */
  brkKt?: number; brkG?: number;
  /** Initial (Case I, ~3 nm astern on the ship's course before the break): speed (kt) and height (ft). */
  initKt?: number; initZ?: number;
  /** AoA estimated (pitch − flight path) because the Tacview has none. */
  aoaEst?: boolean;
  /** Speed along pre + prof (m from the ramp, kt): IAS when the Tacview has it, otherwise from the track (no wind). */
  spdS?: [number, number][];
  /** Groove entry (NATOPS: wings level on final, lined up): metres behind the ramp. `groove` counts the seconds from there. */
  gin?: number;
  /** Heights in ft AMSL (Tommy 19/12); older passes: ft above the deck (mslPass converts them). */
  msl?: boolean;
  /** Along the track: speed (kt) and AoA (degrees, null where unknown), for the detail boxes of the pattern views. */
  tkt?: number[]; taoa?: (number | null)[];
  /** Height over the ramp when crossing it (ft above the deck, about the hook's: the ideal is ~14 ft on the Hornet). */
  ramp?: number;
  /** LSO corrections: who and when. */
  by?: string; byAt?: string; hidden?: boolean;
  /** Stats DCS: grade, wire and result from the DCS LSO (dcs = no Tacview pass, both = on the Tacview's). */
  src?: Src;
};
export type MissionStats = {
  v: 1; files: { name: string; ref: string; dur: number }[]; start: number;
  pilots: Record<string, { ac: string; coal: string }>;
  sorties: Sortie[]; moments: Moment[]; launches: Launch[]; passes: Pass[];
  /** Stats DCS merged in (lib/dcs-merge.ts): which file and sequence, and the doubtful matches. */
  dcs?: import("./dcs-merge.ts").DcsMeta; review?: import("./dcs-merge.ts").Review[];
};

const KT = 1.943844, FT = 3.28084, NM = 1852;
/** 22 m: height of a parked jet's reference point on a Nimitz deck in DCS (measured on our Tacviews): the zero of the glideslope. */
export const DECK_FT = 22 * 3.28084;
const TANKER = /KC-?135|KC-?10\b|KC-?130|KC-?46|S-3B Tanker|IL-?78|A400|Texaco|Arco|Shell\b|Tanker/i;
const CARRIER = /AircraftCarrier|CVN|Stennis|Roosevelt|Lincoln|Washington|Truman|Forrestal|Vinson|Kuznetsov|Tarawa|LHA|Supercarrier/i;
export const SEAD = /AntiAircraft|\bSA-?\d|S-300|S-400|Buk|Kub|Tor\b|Osa|Strela|Tunguska|Shilka|ZSU|Patriot|Hawk|Roland|Rapier|NASAMS|SAM|EWR|radar|\bSR\b|\bTR\b|Flap Lid|Clam Shell|Big Bird|Snow Drift|Straight Flush|Dog Ear/i;
export const AA_WPN = /AIM[-_]|\bR[-_]?\d|Magic|Matra|MICA|Super[ _]?530|PL[-_]|SD[-_]10|Python|Derby|IRIS|Meteor|ASRAAM|Sidewinder|Sparrow|Phoenix|AMRAAM/i;

const sound = (alt: number) => 340.3 * Math.sqrt(Math.max(216.65, 288.15 - 0.0065 * alt) / 288.15);
const r1 = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const deg = (r: number) => (r * 180) / Math.PI;
const wrap = (a: number) => ((a + 540) % 360) - 180;

/** Epoch ms of a time in the file. */
const epoch = (a: Acmi, t: number) => (Date.parse(a.ref) || 0) + Math.round(t * 1000);

function airborneAt(o: Obj, t: number) {
  const v = velAt(o, t, 2);
  // 3D speed, not ground speed: in a vertical climb or dive the ground speed drops near zero
  // (Spin, 5/5/2026: two "landings" at 3,000 m in files without TakenOff/Landed events).
  if (o.kind !== "helo") return v.tas > 40;
  if (v.tas > 12) return true;
  // A helicopter also flies slowly (repositioning, hover, CTLD pick-ups: Day 6 of Silent Strait):
  // up when it is more than 4 m above the lowest height over ground of the 2 minutes around it
  // (the deck of a ship counts as ground: its height stays the same while parked).
  const agl = o.props.AGL;
  if (!agl?.length) return false;
  let now: number | undefined, low = Infinity;
  for (const [tt, h] of agl) { if (tt < t - 60) continue; if (tt > t + 60) break; if (tt <= t) now = h; if (h < low) low = h; }
  return now !== undefined && now - low > 4;
}

/** Everything the statistics need from one Tacview file. */
export function analyze(text: string, fileName: string, params?: Params, known?: Set<string>): MissionStats {
  return analyzeAcmi(parseAcmi(text), fileName, params, known);
}

export function analyzeAcmi(a: Acmi, fileName: string, pIn?: Params, known?: Set<string>): MissionStats {
  const P = withDefaults(pIn);
  const objs = [...a.objects.values()];
  const air = objs.filter((o) => (o.kind === "plane" || o.kind === "helo") && o.t.length > 1);
  const humans = air.filter((o) => isHumanName(o.pilot, o.name, known));
  const weapons = objs.filter((o) => o.kind === "weapon" && o.t.length);
  const ships = objs.filter((o) => o.kind === "ship" && o.t.length);
  const pads = objs.filter((o) => /Aerodrome|Heliport|Helipad|FARP/i.test(`${o.type} ${o.name}`) && o.t.length && o.kind !== "plane" && o.kind !== "helo");
  const carriers = ships.filter((o) => CARRIER.test(o.type) || CARRIER.test(o.name));
  const chutes = objs.filter((o) => o.kind === "chute" && o.t.length);
  const tankers = air.filter((o) => TANKER.test(o.name) || TANKER.test(o.group) || TANKER.test(o.pilot));
  const ev = (type: string, id: string) => a.events.filter((e) => e.type === type && e.ids.includes(id)).map((e) => e.t);
  const label = (o: Obj) => o.name || o.type;
  const coalOf = (o: Obj) => (o.color || o.coal || "").toLowerCase();
  const enemy = (x: Obj, y: Obj) => coalOf(x) !== coalOf(y);
  const fileEnd = Math.max(0, ...objs.map((o) => o.t1));

  // Who launched each weapon: Parent= when the file has it. DCS files never write it, so it is the
  // aircraft the weapon appears next to: a missile or bomb is born 2–6 m from the aircraft that fires it.
  // Farther than 30 m, nobody: launched from the ground or a ship (Day 6 of Silent Strait: an AIM-120
  // from a NASAMS 104 m from a parked UH-60L), never "the nearest aircraft" (Tommy 17/12).
  const shooter = new Map<string, Obj>();
  for (const w of weapons) {
    let s = w.parent ? a.objects.get(w.parent) : undefined;
    if (!s || (s.kind !== "plane" && s.kind !== "helo")) {
      const p = { x: w.x[0], y: w.y[0], z: w.z[0] };
      let best: Obj | undefined, bd = 30;
      for (const o of air) {
        if (w.t0 < o.t0 - 1 || w.t0 > o.t1 + 1) continue;
        const q = posAt(o, w.t0); if (!q) continue;
        const d = dist3(p, q);
        if (d < bd) { bd = d; best = o; }
      }
      s = best;
    }
    if (s) shooter.set(w.id, s);
  }

  // What each weapon hit: something that died near where (and when) the weapon ended.
  const dead = objs.filter((o) => (o.destroyed || o.removed) && o.t.length && (o.kind === "plane" || o.kind === "helo" || o.kind === "ship" || o.kind === "ground"));
  const hits = new Map<string, Obj[]>();   // target id → weapons
  const hitOf = new Map<string, Obj>();    // weapon id → target
  for (const w of weapons) {
    const end = { x: w.x[w.x.length - 1], y: w.y[w.y.length - 1], z: w.z[w.z.length - 1] };
    let best: Obj | undefined, bd = Infinity;
    for (const o of dead) {
      const slow = o.kind === "ground" || o.kind === "ship";
      if (o.t1 < w.t1 - 2 || o.t1 > w.t1 + (slow ? 30 : 6)) continue;
      if (!o.destroyed && o.kind !== "ground" && o.kind !== "ship") {
        // Removed without "Destroyed": an aircraft that left the server, unless the weapon was right there.
        const q = posAt(o, w.t1); if (!q || dist3(end, q) > 60) continue;
      }
      const q = posAt(o, Math.min(w.t1, o.t1)); if (!q) continue;
      const d = dist3(end, q);
      const R = o.kind === "plane" || o.kind === "helo" ? 150 : o.kind === "ship" ? 250 : 120;
      if (d < R && d < bd) { bd = d; best = o; }
    }
    if (best) { hitOf.set(w.id, best); (hits.get(best.id) ?? hits.set(best.id, []).get(best.id)!).push(w); }
  }

  const moments: Moment[] = [];
  const launches: Launch[] = [];
  const mid = (k: string, t: number, who = "", what = "") => `${k}:${Math.round(epoch(a, t) / 1000)}:${who}:${what}`.slice(0, 120);

  // Kills: one moment per human shooter, shared 1/N between all the shooters (AI included).
  for (const [tid, ws] of hits) {
    const tgt = a.objects.get(tid)!;
    const shooters = [...new Map(ws.flatMap((w) => { const s = shooter.get(w.id); return s ? [[s.pilot || s.id, s] as [string, Obj]] : []; })).values()];
    if (!shooters.length) continue;
    const names = shooters.map((s) => (isHumanName(s.pilot, s.name, known) ? s.pilot : label(s)));
    for (const s of shooters) {
      if (!isHumanName(s.pilot, s.name, known)) continue;
      const w = ws.find((x) => shooter.get(x.id) === s)!;
      const kind = tgt.kind === "plane" || tgt.kind === "helo" ? "aa" : tgt.kind === "ship" ? "ship" : "ag";
      const lp = posAt(s, w.t0), tp = posAt(tgt, w.t0);
      moments.push({ id: mid(kind, tgt.t1, s.pilot, tgt.id), at: epoch(a, tgt.t1), kind, pilot: s.pilot, ac: label(s), coal: coalOf(s), target: label(tgt), targetPilot: isHumanName(tgt.pilot, tgt.name, known) ? tgt.pilot : undefined,
        weapon: w.name, ...(shooters.length > 1 ? { with: names, share: r1(1 / shooters.length, 3) } : {}), helo: tgt.kind === "helo" || undefined,
        sead: kind === "ag" && SEAD.test(`${tgt.type} ${tgt.name}`) ? true : undefined, tk: !enemy(s, tgt) || undefined,
        dist: lp && tp ? Math.round(dist3(lp, tp)) : undefined, alt: lp ? Math.round(lp.z) : undefined, tAlt: tp ? Math.round(tp.z) : undefined });
    }
  }

  // Launches (the A/A ones with the geometry asked by Tommy 8/12).
  for (const w of weapons) {
    const s = shooter.get(w.id);
    if (!s || !isHumanName(s.pilot, s.name, known)) continue;
    const tgt = hitOf.get(w.id);
    const aa = (tgt ? tgt.kind === "plane" || tgt.kind === "helo" : false) || AA_WPN.test(w.name);
    const l: Launch = { id: mid("l", w.t0, s.pilot, w.id), at: epoch(a, w.t0), pilot: s.pilot, ac: label(s), weapon: w.name || "?", aa, hit: !!tgt && enemy(s, tgt), target: tgt ? label(tgt) : undefined };
    if (aa) {
      let t = tgt;
      const sp = posAt(s, w.t0)!, sv = velAt(s, w.t0);
      if (!t) {
        // Not hit: the enemy aircraft the shooter was pointing at.
        let bd = 150_000;
        for (const o of air) {
          if (!enemy(s, o) || w.t0 < o.t0 || w.t0 > o.t1) continue;
          const q = posAt(o, w.t0); if (!q) continue;
          const d = dist3(sp, q);
          const off = Math.abs(wrap(deg(Math.atan2(q.x - sp.x, q.y - sp.y)) - deg(Math.atan2(sv.vx, sv.vy))));
          if (off < 35 && d < bd) { bd = d; t = o; }
        }
        if (t) l.target = label(t);
      }
      l.alt = Math.round(sp.z); l.spd = Math.round(sv.tas * KT);
      if (t) {
        const tp = posAt(t, w.t0), tv = velAt(t, w.t0);
        if (tp) {
          l.dist = Math.round(dist3(sp, tp)); l.tAlt = Math.round(tp.z); l.tSpd = Math.round(tv.tas * KT);
          // Aspect: 180 = nose on, 0 = from behind.
          const toShooter = deg(Math.atan2(sp.x - tp.x, sp.y - tp.y)), tHdg = deg(Math.atan2(tv.vx, tv.vy));
          l.aspect = Math.round(Math.abs(wrap(toShooter - tHdg)));
        }
      }
    }
    else {
      // Air-to-surface (Tommy 8/12): release point, own height and speed, distance to the target
      // (the one hit, else what was near the impact point, else the impact point itself).
      const sp = posAt(s, w.t0), sv = velAt(s, w.t0);
      const end = { x: w.x[w.x.length - 1], y: w.y[w.y.length - 1], z: w.z[w.z.length - 1] };
      let t = tgt;
      if (!t) {
        let bd = 400;
        for (const o of objs) {
          if ((o.kind !== "ground" && o.kind !== "ship") || w.t1 < o.t0 || w.t1 > o.t1 + 1 || !enemy(s, o)) continue;
          const q = posAt(o, Math.min(w.t1, o.t1)); if (!q) continue;
          const d = dist2(end, q);
          if (d < bd) { bd = d; t = o; }
        }
        if (t) l.target = label(t);
      }
      if (sp) {
        l.alt = Math.round(sp.z); l.spd = Math.round(sv.tas * KT);
        const tp = t ? posAt(t, Math.min(w.t1, t.t1)) : end;
        if (tp) l.dist = Math.round(dist3(sp, tp));
        if (!tgt && t) { const q = posAt(t, Math.min(w.t1, t.t1)); if (q) l.miss = Math.round(dist2(end, q)); }
      }
    }
    launches.push(l);
  }

  // Sorties, losses, ejections, refuelling, landings.
  const sorties: Sortie[] = [];
  for (const o of humans) {
    const offs = ev("TakenOff", o.id), ons = ev("Landed", o.id);
    const segs: { t0: number; t1: number; air: boolean; landed: boolean }[] = [];
    if (offs.length || ons.length) {
      let start: number | null = airborneAt(o, o.t0 + 2) ? o.t0 : null;
      let air0 = start !== null;
      const marks = [...offs.map((t) => ({ t, k: "off" })), ...ons.map((t) => ({ t, k: "on" }))].sort((x, y) => x.t - y.t);
      for (const m of marks) {
        if (m.k === "off") { if (start === null) { start = m.t; air0 = false; } }
        else if (start !== null) { segs.push({ t0: start, t1: m.t, air: air0, landed: true }); start = null; }
      }
      if (start !== null) segs.push({ t0: start, t1: o.t1, air: air0, landed: false });
    } else {
      // No events in the file: airborne while fast enough (60 s at least, 20 s for a helicopter hop).
      const minUp = o.kind === "helo" ? 20 : 60;
      let start: number | null = null;
      for (let t = o.t0; t <= o.t1 + 1; t += 2) {
        const up = t <= o.t1 && airborneAt(o, t);
        if (up && start === null) start = t;
        if (!up && start !== null) { if (t - start > minUp) segs.push({ t0: start, t1: t, air: start <= o.t0 + 2, landed: t <= o.t1 }); start = null; }
      }
      if (start !== null && o.t1 - start > minUp) segs.push({ t0: start, t1: o.t1, air: start <= o.t0 + 2, landed: false });
    }
    segs.forEach((sg, k) => {
      const last = k === segs.length - 1;
      const killedBy = hits.get(o.id)?.map((w) => shooter.get(w.id)).find(Boolean);
      const chute = last && (o.destroyed || o.removed) ? chutes.find((c) => Math.abs(c.t0 - o.t1) < 15 && (() => { const q = posAt(o, Math.min(c.t0, o.t1)); return q ? dist2(q, { x: c.x[0], y: c.y[0] }) < 800 : false; })()) : undefined;
      // Destroyed while standing on the ground is not a loss (Tommy 8/12): only in the air or moving.
      const flying = airborneAt(o, Math.max(o.t0, o.t1 - 2));
      const dead = last && !sg.landed && (o.destroyed || !!killedBy) && flying;
      let end: Sortie["end"] = sg.landed ? "landed" : !last ? "open" : chute && flying ? "ejected" : dead ? (killedBy ? "lost" : "crash")
        : o.removed && flying && o.t1 < fileEnd - 5 ? "disconnected" : "open";
      // Highest, fastest, most G.
      let maxAlt = 0, maxMach = 0, maxG = 1, gEst = true;
      const i0 = Math.max(0, idxAt(o, sg.t0)), i1 = Math.max(i0, idxAt(o, sg.t1));
      for (let i = i0; i <= i1; i++) if (o.z[i] > maxAlt) maxAlt = o.z[i];
      const mach = o.props.Mach?.filter(([t]) => t >= sg.t0 && t <= sg.t1).map(([, v]) => v) ?? [];
      const gs = o.props.VerticalGForce?.filter(([t]) => t >= sg.t0 && t <= sg.t1).map(([, v]) => v) ?? [];
      if (gs.length) { maxG = Math.max(...gs); gEst = false; }
      // Estimates from positions (Tacview has no G meter or Mach in DCS files): speeds over
      // 3 s, and a value counts only when it holds for 2 s, so jumps in the recording don't make records.
      const ms: number[] = [], gz: number[] = [];
      let prev: ReturnType<typeof velAt> | null = null;
      // Not the first and last 20 s: a catapult shot or an arrested landing are not turns.
      for (let t = sg.t0 + 20; t <= sg.t1 - 20; t += 1) {
        const v = velAt(o, t, 3);
        const z = posAt(o, t)?.z ?? 0;
        ms.push(v.tas / sound(z));
        if (prev && v.tas > 60) {
          const w = velAt(o, t, 1.5), q = velAt(o, t - 1, 1.5);
          const ax = w.vx - q.vx, ay = w.vy - q.vy, az = w.vz - q.vz + 9.81;
          gz.push(Math.hypot(ax, ay, az) / 9.81);
        } else gz.push(1);
        prev = v;
      }
      const held = (xs: number[], n: number) => { let m = 0; for (let i = 0; i + n <= xs.length; i++) m = Math.max(m, Math.min(...xs.slice(i, i + n))); return m; };
      if (!mach.length) maxMach = Math.min(2.6, held(ms, 3));
      if (!gs.length) maxG = Math.max(1, Math.min(10, held(gz, 3)));
      if (mach.length) maxMach = Math.max(...mach);
      const s: Sortie = { id: `s:${Math.round(epoch(a, sg.t0) / 1000)}:${o.pilot}`.slice(0, 120), pilot: o.pilot, ac: label(o), coal: coalOf(o), t0: epoch(a, sg.t0), t1: epoch(a, sg.t1), dur: Math.round(sg.t1 - sg.t0), air: sg.air,
        end, maxAlt: Math.round(maxAlt), maxMach: r1(maxMach, 2), maxG: r1(maxG), gEst, refuels: refuels(o, sg.t0, sg.t1) };
      if (sg.landed) { s.land = touchdown(o, sg.t1, segs[k + 1]?.t0); if (s.land && !s.land.place) { const pl = placeOf(ons, sg.t1, true); if (pl) s.land.place = pl; } }
      // Into the ground from above (Tommy 17/12): a crash, not a landing.
      const impact = !!s.land && !s.land.carrier && isImpact(s.land.fpm, o.kind === "helo", P);
      if (impact) { end = s.end = "crash"; delete s.land; }
      // A helicopter's short move that ends in a field (Tommy 17/12: Day 6, CTLD pick-ups) is neither
      // a sortie nor a landing. A short flight to a pad, a FARP, a ship or a runway still counts.
      if (o.kind === "helo" && sg.landed && !impact && !sg.air && s.dur < num(P, "hMove") && s.land?.hl?.site === "field") return;
      sorties.push(s);
      if (!sg.air) moments.push({ id: mid("takeoff", sg.t0, o.pilot), at: epoch(a, sg.t0), kind: "takeoff", pilot: o.pilot, ac: label(o), coal: coalOf(o), place: placeOf(offs, sg.t0) });
      if (sg.landed && !impact) moments.push({ id: mid("landing", sg.t1, o.pilot), at: epoch(a, sg.t1), kind: "landing", pilot: o.pilot, ac: label(o), coal: coalOf(o), place: placeOf(ons, sg.t1, true) });
      if (end === "lost" || end === "ejected" || end === "crash") {
        const tl = impact ? sg.t1 : o.t1;
        moments.push({ id: mid("loss", tl, o.pilot), at: epoch(a, tl), kind: "loss", pilot: o.pilot, ac: label(o), coal: coalOf(o), by: killedBy ? label(killedBy) : undefined, byPilot: killedBy && isHumanName(killedBy.pilot, killedBy.name, known) ? killedBy.pilot : undefined,
          weapon: hits.get(o.id)?.[0]?.name, tk: killedBy && !enemy(killedBy, o) ? true : undefined, text: end === "crash" ? "crash" : undefined });
        if (chute) moments.push({ id: mid("eject", chute.t0, o.pilot), at: epoch(a, chute.t0), kind: "eject", pilot: o.pilot, ac: label(o), coal: coalOf(o) });
      }
      for (const r of s.refuels) moments.push({ id: mid("refuel", (r.at - epoch(a, 0)) / 1000, o.pilot, r.tanker), at: r.at, kind: "refuel", pilot: o.pilot, ac: label(o), coal: coalOf(o), target: r.tanker, text: `${Math.round(r.contact)} s · ${r.hooks}` });
    });
  }
  function placeOf(ts: number[], t: number, on = false) {
    const e = a.events.find((x) => x.type === (on ? "Landed" : "TakenOff") && Math.abs(x.t - t) < 1 && ts.includes(x.t));
    return e?.text.replace(/^(Taken off from|Landed at|Landed on)\s*/i, "").trim() || undefined;
  }

  function refuels(o: Obj, t0: number, t1: number): Refuel[] {
    const out: Refuel[] = [];
    const range5 = num(P, "aarRange") * NM, contactM = num(P, "aarContact"), minS = num(P, "aarMin");
    for (const k of tankers) {
      if (k === o || k.t1 < t0 || k.t0 > t1) continue;
      let sess: { s: number; contact: number; hooks: number; inC: boolean; f0?: number } | null = null;
      const close = (t: number) => {
        if (!sess) return;
        const f1 = propAt(o, "FuelWeight", t);
        const fuel = sess.f0 !== undefined && f1 !== undefined ? f1 - sess.f0 : undefined;
        if (sess.contact >= minS && (fuel === undefined || fuel > 50)) out.push({ tanker: label(k), at: epoch(a, sess.s), contact: Math.round(sess.contact), hooks: sess.hooks, fuel: fuel !== undefined ? Math.round(fuel) : undefined });
        sess = null;
      };
      for (let t = Math.max(t0, k.t0); t <= Math.min(t1, k.t1); t += 1) {
        const p = posAt(o, t), q = posAt(k, t);
        if (!p || !q) continue;
        const d = dist3(p, q);
        if (d > range5) { close(t); t += 9; continue; }
        if (!sess) sess = { s: t, contact: 0, hooks: 0, inC: false, f0: propAt(o, "FuelWeight", t) };
        const vk = velAt(k, t), vo = velAt(o, t);
        const behind = (p.x - q.x) * vk.vx + (p.y - q.y) * vk.vy < 0;
        const c = d < contactM && behind && Math.abs(vk.tas - vo.tas) < 6;
        if (c) { sess.contact += 1; if (!sess.inC) sess.hooks++; }
        sess.inC = c;
      }
      close(t1);
    }
    return out;
  }

  /** Where a helicopter landed (Tommy 11/12): a ship (within 150 m of one), a FARP (within hFarp of
   *  a heliport static, "Aerodrome" in the Tacview), an airport (within hBase of a runway of the
   *  table), else a field. Undefined = runway, pad, FARP or airport. */
  function siteOf(o: Obj, t: number, l: Landing): "field" | "ship" | undefined {
    const p = posAt(o, t); if (!p) return undefined;
    if (ships.some((s) => { const q = posAt(s, t); return !!q && t >= s.t0 && t <= s.t1 + 1 && dist2(p, q) < 150; })) return "ship";
    if (pads.some((s) => { const q = posAt(s, t); return !!q && dist2(p, q) <= num(P, "hFarp"); })) return undefined;
    if (l.u !== undefined && l.v !== undefined && nearRunway(l.u, l.v, num(P, "hBase"), undefined, l.ll)) return undefined;
    return "field";
  }
  function touchdown(o: Obj, tl: number, until?: number): Landing | undefined {
    // Helicopters (Tommy 11/12): their own reading (hover, slide, attitude), on a runway, a pad or a field.
    if (o.kind === "helo") {
      const hp = posAt(o, tl), ship = hp ? ships.find((s) => { const q = posAt(s, tl); return !!q && tl >= s.t0 && tl <= s.t1 + 1 && dist2(hp, q) < 150; }) : undefined;
      const rl = readLanding(o, tl, { epoch: (x) => epoch(a, x), latLon: (x, y) => [a.refLat + y / 111_320, a.refLon + x / (111_320 * Math.cos((a.refLat * Math.PI) / 180))], P, helo: true, until, groundZ: groundOf(a), ship }, false);
      if (rl?.hl) { const s = siteOf(o, (rl.at - epoch(a, 0)) / 1000, rl); if (s) rl.hl.site = s; }
      return rl;
    }
    const i0 = Math.max(1, idxAt(o, tl - 180)), i1 = Math.max(i0, idxAt(o, tl + 5));
    if (i1 - i0 < 3) return undefined;
    // Height while rolling after the "Landed" mark: the touchdown is not far from it.
    const after: number[] = [];
    for (let i = idxAt(o, tl); i >= 0 && i <= i1; i++) after.push(o.z[i]);
    if (!after.length) return undefined;
    const ground = after.sort((x, y) => x - y)[Math.floor(after.length / 2)];
    // Vertical speed between two moments (m/s).
    const zAt = (t: number) => { const i = Math.min(o.t.length - 1, idxAt(o, t)); return o.z[Math.max(0, i)]; };
    const vz = (ta: number, tb: number) => (zAt(tb) - zAt(ta)) / (tb - ta);
    // Touchdown = the first low point where the descent stops short: falling before, then
    // following the runway (which can slope a little) or bouncing up on the struts.
    let ti = -1;
    for (let i = i0 + 1; i < i1 && ti < 0; i++) {
      if (Math.abs(o.z[i] - ground) > 15 || o.z[i] > o.z[i - 1] || o.z[i] > o.z[i + 1]) continue;
      const t = o.t[i], before = vz(t - 1, t), next = vz(t, t + 1.5);
      if (before < -0.1 && next >= -1.5 && next - before >= 0.5) ti = i;
    }
    if (ti < 1) return undefined;
    // Sink rate = how fast it was coming down in the last second, measured against the runway
    // slope (the climb or descent while rolling, once the struts have settled).
    let j = ti - 1;
    while (j > i0 && o.t[ti] - o.t[j] < 1) j--;
    const runway = vz(o.t[ti] + 1.5, o.t[ti] + 3);
    const vs = (o.z[ti] - o.z[j]) / (o.t[ti] - o.t[j] || 1) - (Math.abs(runway) < 2 ? runway : 0);
    const t = o.t[ti];
    const gm = o.props.VerticalGForce?.filter(([x]) => x >= t - 0.6 && x <= t + 1.2).map(([, v]) => v) ?? [];
    let g: number, gEst = false;
    if (gm.length) g = Math.max(...gm);
    else { gEst = true; let k = ti + 1; while (k < i1 && o.t[k] - t < 0.5) k++; const after = (o.z[k] - o.z[ti]) / (o.t[k] - t || 1); g = 1 + Math.max(0, after - vs) / Math.max(0.2, o.t[k] - o.t[j]) / 9.81; }
    const p = { x: o.x[ti], y: o.y[ti] };
    const carrier = o.z[ti] > 8 && o.z[ti] < 40 && carriers.some((s) => { const q = posAt(s, t); return !!q && dist2(p, q) < 250; });
    const base = { at: epoch(a, t), fpm: Math.round(vs * 60 * FT), g: r1(Math.min(9, g), 2), gEst, carrier };
    if (carrier) return base;
    // On a runway: the Landing Board's reading (contact from the AGL, bounces, attitude, approach).
    const rl = readLanding(o, tl, { epoch: (x) => epoch(a, x), latLon: (x, y) => [a.refLat + y / 111_320, a.refLon + x / (111_320 * Math.cos((a.refLat * Math.PI) / 180))], P, groundZ: groundOf(a) }, false);
    return rl ? { ...rl, g: base.g, gEst: base.gEst } : base;
  }

  // Carrier passes, graded from the trajectory.
  const passes: Pass[] = [];
  for (const o of humans.filter((x) => x.kind === "plane")) for (const c of carriers) {
    if (c.t1 < o.t0 || c.t0 > o.t1) continue;
    for (const p of carrierPasses(a, o, c, P)) passes.push(p);
  }
  for (const p of passes) if (p.result === "trap") moments.push({ id: mid("trap", (p.at - epoch(a, 0)) / 1000, p.pilot), at: p.at, kind: "trap", pilot: p.pilot, ac: p.ac, target: p.ship, text: `${p.grade}${p.wire ? ` · ${p.wire}` : ""}` });

  const pilots: MissionStats["pilots"] = {};
  // The aircraft of each pilot = the one flown longest. A pilot who sat in a slot and then changed
  // (an F/A-18C for a few seconds, then the UH-60L for the mission) has one object per slot: the first
  // object is not the aircraft of the mission.
  const flown = new Map<string, number>();
  for (const s of sorties) flown.set(`${s.pilot}\u0000${s.ac}`, (flown.get(`${s.pilot}\u0000${s.ac}`) ?? 0) + s.dur);
  const score = (o: Obj) => [flown.get(`${o.pilot}\u0000${label(o)}`) ?? 0, o.t1 - o.t0];
  const best = new Map<string, Obj>();
  for (const o of humans) {
    const b = best.get(o.pilot); if (!b) { best.set(o.pilot, o); continue; }
    const [f, l] = score(o), [fb, lb] = score(b);
    if (f > fb || (f === fb && l > lb)) best.set(o.pilot, o);
  }
  for (const [p, o] of best) pilots[p] = { ac: label(o), coal: coalOf(o) };
  moments.sort((x, y) => x.at - y.at);
  return { v: 1, files: [{ name: fileName, ref: a.ref, dur: Math.round(a.duration) }], start: epoch(a, 0), pilots, sorties, moments, launches, passes };
}

/** Ship heading (deg) at t, from its samples or from its track. */
function shipHdg(s: Obj, t: number) {
  const i = idxAt(s, t);
  if (i >= 0 && s.yaw && isFinite(s.yaw[i])) return s.yaw[i];
  if (i >= 0 && isFinite(s.hdg[i])) return s.hdg[i];
  const v = velAt(s, t, 20);
  return deg(Math.atan2(v.vx, v.vy));
}

/** On-speed AoA window of an aircraft (Standard e parametri › velivoli): F/A-18C 7.4–8.8°, F-14 9.4–11.3°… */
export const onSpeedOf = (ac: string, P: Params): [number, number] => windows(ac, P).aoa ?? (range(P, "aoa")[0] === range(P, "aoa")[1] ? [num(P, "aoa") - 0.7, num(P, "aoa") + 0.7] : range(P, "aoa"));

/** The grade from the groove only, as the DCS LSO (Tommy 19/12, DCS gave _OK_ · F X · wire 3): a deviation at the start
 *  counts less than one in close. _OK_: nothing in close or at the ramp, at most "a lot" at the start; OK: at most "a little"
 *  in close or at the ramp; (OK): "a lot" in close or at the ramp, or "very much" at the start; ---: "very much" in close or at the ramp. */
export function gradeOf(pts: Pass["pts"], result: Pass["result"], P: Params, onSpeed?: [number, number]): Grade {
  const T = tols(P);
  const dv = (k: "X" | "IM" | "IC" | "AR") => { const v = pts[k]; return v ? Math.max(...secDevs(k, v, T, onSpeed)) : 0; };
  const early = Math.max(dv("X"), dv("IM")), late = Math.max(dv("IC"), dv("AR"));
  const ar = pts.AR;
  if (result === "wo") return "WO";
  if (result === "bolter") return late >= 3 ? "B---" : "B";
  if (ar && ((ar.h ?? 0) < -num(P, "cutH") || Math.abs(ar.s ?? 0) > num(P, "cutS"))) return "C";
  return late >= 3 ? "---" : late === 2 || early >= 3 ? "(OK)" : late === 0 ? "_OK_" : "OK";
}

/** An automatic grade worked out again from the stored deviations with today's Standard e parametri (Tommy 19/12: the passes
 *  already on the site follow the new rules without loading the Tacview again). Grades of the LSO and of DCS stay as they are. */
export function regrade(p: Pass, P: Params): Pass {
  if (p.auto === false || p.src || !Object.keys(p.pts ?? {}).length) return p;
  const on = onSpeedOf(p.ac, P), T = tols(P);
  return { ...p, grade: gradeOf(p.pts, p.result, P, on), comment: lsoComment(p.pts, p.result, T, on) };
}

/** A pass with every height in ft AMSL: older passes were stored as height above the deck. */
export function mslPass(p: Pass): Pass {
  if (p.msl) return p;
  const up = (a?: [number, number, number][]) => a?.map(([y, z, x]) => [y, Math.round(z + DECK_FT), x] as [number, number, number]);
  const pat = Object.fromEntries(Object.entries(p.pattern ?? {}).map(([k, v]) => [k, k === "abeam" || v === undefined ? v : Math.round(v + DECK_FT)]));
  return { ...p, msl: true, pattern: pat, talt: p.talt?.map((z) => Math.round(z + DECK_FT)), initZ: p.initZ !== undefined ? Math.round(p.initZ + DECK_FT) : undefined, prof: up(p.prof) ?? [], far: up(p.far), pre: up(p.pre) };
}

/** Position of an aircraft in the frame of the landing area: ramp at 0,0; y = metres along the final course
 *  (negative = behind the ramp, i.e. in the groove), x = metres right of the centreline; z = feet above the deck. */
function frame(o: Obj, s: Obj, t: number, angled: number) {
  const p = posAt(o, t), q = posAt(s, t);
  if (!p || !q) return null;
  const h = ((shipHdg(s, t) - angled) * Math.PI) / 180;
  const hs = (shipHdg(s, t) * Math.PI) / 180;
  // The ramp is about 160 m aft of the ship's reference point; the landing-area centreline
  // crosses it ~9 m to starboard (fitted on 20 passes of our Tacviews, Supercarrier Nimitz).
  const rx = q.x - Math.sin(hs) * 160 + Math.cos(hs) * 9, ry = q.y - Math.cos(hs) * 160 - Math.sin(hs) * 9;
  const dx = p.x - rx, dy = p.y - ry;
  const along = dx * Math.sin(h) + dy * Math.cos(h), side = dx * Math.cos(h) - dy * Math.sin(h);
  // z: altitude AMSL (ft), as the altimeter and the Tacview (Tommy 19/12); d: ft above the deck, for the glideslope.
  return { y: along, x: side, z: p.z * FT, d: p.z * FT - DECK_FT };
}

/** The last 180 points of the track, with their heights, speeds, AoA and the pattern indexes shifted to match. */
function cut(track: [number, number][], talt: number[], pidx: NonNullable<Pass["pidx"]>, tkt: number[], taoa: number[]) {
  const off = Math.max(0, track.length - 180);
  const idx: Pass["pidx"] = {};
  for (const [k, v] of Object.entries(pidx) as [keyof typeof pidx, number][]) if (v - off >= 0) idx[k] = v - off;
  const ao = taoa.slice(off);
  return { track: track.slice(off), talt: talt.slice(off), pidx: idx, tkt: tkt.slice(off), ...(ao.some((v) => isFinite(v)) ? { taoa: ao.map((v) => (isFinite(v) ? v : null)) } : {}) };
}

/** How far out: 0 nothing, 1 (x) a little, 2 x a lot, 3 _x_ very much (the three LSO marks, as the DCS LSO). */
const DEV = (v: number, [a, b]: [number, number], c: number) => { const m = Math.abs(v); return m < a ? 0 : m < b ? 1 : m < c ? 2 : 3; };

export function carrierPasses(a: Acmi, o: Obj, c: Obj, P: Params): Pass[] {
  const out: Pass[] = [];
  const angled = num(P, "angled");
  const [w1, w4] = range(P, "wires");
  const T = tols(P);
  const glide = num(P, "glide");
  const t0 = Math.max(o.t0, c.t0), t1 = Math.min(o.t1, c.t1);
  // In the groove: 0.1–1.2 nm behind the ramp, near the centreline, low, closing.
  let inG: number | null = null;
  for (let t = t0; t <= t1; t += 0.5) {
    const f = frame(o, c, t, angled);
    // Flying (not taxiing on the deck): faster than the ship by 70 kt and above the deck.
    // Near the glideslope too (Tommy 19/12): the overhead before the break, at 700 ft over the ship, is not a wave-off.
    const groove = !!f && f.y < 50 && f.y > -1.3 * NM && Math.abs(f.x) < 250 && f.d < Math.min(700, 2.5 * Math.tan((glide * Math.PI) / 180) * Math.max(0, (w1 + w4) / 2 - f.y) * FT + 150) && (f.y > -40 || f.d > 15) && (() => { const v = velAt(o, t, 1), sv = velAt(c, t, 4); return Math.hypot(v.vx - sv.vx, v.vy - sv.vy) > 36; })();
    if (groove && inG === null) inG = t;
    if ((!groove || t + 0.5 > t1) && inG !== null) {
      const start = inG; inG = null;
      if (t - start < 6) continue;
      // What happened at the end: stopped on the deck (trap), touched and went (bolter), never touched (wave-off).
      let onDeck: number | null = null, stopped = false;
      for (let u = t - 2; u <= Math.min(t1, t + 12); u += 0.25) {
        const f2 = frame(o, c, u, angled);
        if (!f2) continue;
        if (onDeck === null && f2.d < 5 && f2.y > 0 && f2.y < 260) {
          // Refine to 1/50 s: at 60 m/s a quarter of a second is a whole wire.
          onDeck = u;
          for (let w = u - 0.25; w < u; w += 0.02) { const f3 = frame(o, c, w, angled); if (f3 && f3.d < 5 && f3.y > 0) { onDeck = w; break; } }
        }
        if (onDeck !== null && u - onDeck < 6) { const v = velAt(o, u, 1), sv = velAt(c, u, 4); if (Math.hypot(v.vx - sv.vx, v.vy - sv.vy) < 15) stopped = true; }
      }
      // Left the server right after touching down on the deck (the file ends there): a trap, as DKS counts it.
      if (onDeck !== null && !stopped && o.t1 - onDeck < 6 && (o.removed || o.t1 >= t1 - 1)) { const fe = frame(o, c, o.t1, angled); if (fe && fe.d < 5 && fe.y > 0 && fe.y < 200) stopped = true; }
      const result: Pass["result"] = stopped ? "trap" : onDeck !== null ? "bolter" : "wo";
      // A wave-off comes down the glideslope close to the ramp: a run that never gets within ½ nm of it, low, is a pass
      // over the ship (the overhead before the break, Tommy 19/12), not a pass.
      if (result === "wo") {
        let low = false;
        for (let u = start; u <= t && !low; u += 0.5) { const f2 = frame(o, c, u, angled); if (f2 && f2.y > -0.5 * NM && f2.y < 0 && f2.d < 2 * Math.tan((glide * Math.PI) / 180) * ((w1 + w4) / 2 - f2.y) * FT + 100) low = true; }
        if (!low) continue;
      }
      const pts: Pass["pts"] = {};
      const prof: [number, number, number][] = [];
      const ptime: number[] = [];
      const touchY = (w1 + w4) / 2;
      for (let u = start; u <= (onDeck ?? t); u += 0.5) {
        const f2 = frame(o, c, u, angled); if (!f2) continue;
        if (f2.y > 0) break;
        prof.push([Math.round(f2.y), Math.round(f2.z), Math.round(f2.x)]); ptime.push(u);
      }
      const at = (dist: number) => {
        const pt = prof.find(([y]) => y >= -dist);
        if (!pt) return undefined;
        const [y, z, x] = pt;
        const run = touchY - y;
        const zd = z - DECK_FT;
        const gs = deg(Math.atan2(zd / FT, run)) - glide;
        const lu = deg(Math.atan2(x, run));
        const h = zd - Math.tan((glide * Math.PI) / 180) * run * FT;
        return { gs: r1(gs, 2), lu: r1(lu, 2), h: Math.round(h), s: r1(x, 1) };
      };
      for (const [k, d] of [["X", 0.75 * NM], ["IM", 0.5 * NM], ["IC", 0.25 * NM], ["AR", 60]] as const) { const v = at(d); if (v) pts[k] = v; }
      // AoA: recorded, or pitch − flight path angle (Tommy 9/12: the cursor on the glideslope chart shows it;
      // 12/12: also for the sections and the F / SLO calls, the server's recordings never have it).
      const aoaAt = (u: number): number | undefined => {
        if (o.props.AOA) return propAt(o, "AOA", u);
        const k = idxAt(o, u), pit = o.pitch?.[k]; if (pit === undefined || !isFinite(pit)) return undefined;
        const v = velAt(o, u, 1); return v.gs > 20 ? pit - deg(Math.atan2(v.vz, v.gs)) : undefined;
      };
      // Median over each part of the groove: a single bad sample doesn't move it.
      for (const [k, d0, d1] of [["X", 0.9, 0.6], ["IM", 0.6, 0.35], ["IC", 0.35, 0.1], ["AR", 0.1, 0]] as const) {
        const vs = prof.flatMap(([y], i) => (-y <= d0 * NM && -y >= d1 * NM ? [aoaAt(ptime[i])] : [])).filter((v): v is number => v !== undefined && isFinite(v)).sort((x, y) => x - y);
        if (vs.length && pts[k]) pts[k]!.aoa = r1(vs[Math.floor(vs.length / 2)]);
      }
      // On-speed window of this aircraft (Standard e parametri › velivoli): F/A-18C 7.4–8.8°, F-14 9.4–11.3°…
      const onSpeed = onSpeedOf(o.name || o.type, P);
      let wire: number | undefined, tdY: number | undefined;
      if (onDeck !== null && stopped) {
        const f2 = frame(o, c, onDeck, angled);
        if (f2) { tdY = Math.round(f2.y); const step = (w4 - w1) / 3; wire = Math.max(1, Math.min(4, Math.round((f2.y - w1) / step) + 1)); }
      }
      // Grade: deviations at the ramp or in close are worse; cut for the dangerous ones.
      // At the ramp a metre is a big angle: there the deviation is judged in feet and metres.
      const grade = gradeOf(pts, result, P, onSpeed);
      // Pattern before the groove (Case I): break, downwind, abeam, 90, 45.
      let pattern: Pass["pattern"] = {};
      let track: [number, number][] = [];
      let talt: number[] = [], tkt: number[] = [], taoa: number[] = [];
      let pidx: Pass["pidx"] = {};
      let brk = null as number | null;
      let prevH = null as number | null, prevRel = null as number | null;
      const ktAt = (u: number) => { const ias = o.props.IAS ? propAt(o, "IAS", u) : undefined; return Math.round((ias ?? velAt(o, u, 1).tas) * KT); };
      const walk = (from: number) => {
      pattern = {}; track = []; talt = []; tkt = []; taoa = []; pidx = {}; brk = null; prevH = null; prevRel = null;
      for (let u = Math.max(t0, from); u <= (onDeck ?? t); u += 2) {
        const f2 = frame(o, c, u, angled); if (!f2) continue;
        track.push([Math.round(f2.x), Math.round(f2.y)]); talt.push(Math.round(Math.max(0, f2.z)));
        tkt.push(ktAt(u)); const al = aoaAt(u); taoa.push(al !== undefined && isFinite(al) ? r1(al) : NaN);
        const v = velAt(o, u, 2), sv = velAt(c, u, 10);
        const h = deg(Math.atan2(v.vx - sv.vx, v.vy - sv.vy));
        // The pattern (break, downwind, abeam, 90, 45) is flown on the ship's course (BRC), not on the final course (Tommy 16/12).
        const rel = Math.abs(wrap(h - shipHdg(c, u)));
        const [sxs, sys] = toShip([f2.x, f2.y], angled);
        const dist = Math.hypot(f2.x, f2.y);
        if (u < start) {
          // The break: a hard turn from the initial, i.e. while still on the ship's course, from abeam the ship to a few miles
          // past it (not the turn onto the initial, Tommy 19/12).
          if (prevH !== null && prevRel !== null && brk === null && dist < 4 * NM && f2.z < 1500 && prevRel < 30 && sys > -0.8 * NM && Math.abs(wrap(h - prevH)) / 2 > 6) { brk = u; pattern.break = Math.round(f2.z); pidx.break = track.length - 1; }
          if (brk !== null && rel > 160 && pattern.downwind === undefined && dist > 0.5 * NM) { pattern.downwind = Math.round(f2.z); pidx.downwind = track.length - 1; }
          if (brk !== null && rel > 150 && pattern.abeam === undefined && sys < 0 && sys > -400) { pattern.abeam = r1(Math.abs(sxs) / NM, 2); pidx.abeam = track.length - 1; }
          if (pattern.abeam !== undefined && rel < 100 && rel > 80 && pattern.ninety === undefined) { pattern.ninety = Math.round(f2.z); pidx.ninety = track.length - 1; }
          if (pattern.ninety !== undefined && rel < 53 && rel > 37 && pattern.fortyfive === undefined) { pattern.fortyfive = Math.round(f2.z); pidx.fortyfive = track.length - 1; }
        }
        if (pidx.groove === undefined && u >= start) pidx.groove = track.length - 1;
        prevH = h; prevRel = rel;
      }
      };
      walk(start - 360);
      // The pattern track starts at the initial (Tommy 19/12): from where the flight comes in on the ship's course, astern and low
      // (wider than the standard, so a wrong arrival still shows), if a break follows. No break: no pattern, only the groove.
      if (brk !== null) {
        const b0: number = brk;
        let init = b0;
        for (let u = b0 - 1; u >= Math.max(t0, b0 - 180); u -= 1) {
          const f2 = frame(o, c, u, angled); if (!f2) break;
          const v = velAt(o, u, 2), sv = velAt(c, u, 10);
          const [, sys] = toShip([f2.x, f2.y], angled);
          if (Math.abs(wrap(deg(Math.atan2(v.vx - sv.vx, v.vy - sv.vy)) - shipHdg(c, u))) > 35 || sys < -6 * NM || sys > 4.5 * NM || f2.z > 2500) break;
          init = u;
        }
        walk(Math.min(init, b0 - 6));
      } else walk(start);
      // Groove entry (NATOPS): from where the jet stays lined up with the landing area, wings level
      // on final, down to the touchdown. Walk back from the end while it keeps within 6° of the
      // final course and 150 m of the centreline.
      const end = onDeck ?? t;
      let gStart = end;
      for (let u = end - 0.5; u >= Math.max(t0, start - 90); u -= 0.5) {
        const f2 = frame(o, c, u, angled); if (!f2 || f2.y > 0) continue;
        const v = velAt(o, u, 1), sv = velAt(c, u, 4);
        const rel = Math.abs(wrap(deg(Math.atan2(v.vx - sv.vx, v.vy - sv.vy)) - (shipHdg(c, u) - angled)));
        if (rel > 6 || Math.abs(f2.x) > 150 || f2.y < -2 * NM) break;
        gStart = u;
      }
      const gf = frame(o, c, gStart, angled);
      const gin = gf && gStart < end - 3 ? Math.round(-gf.y) : undefined;
      const groove = Math.round(end - (gin !== undefined ? gStart : start));
      // Height over the ramp, the moment it crosses it.
      let ramp: number | undefined;
      for (let u = Math.max(start, end - 8); u <= end + 1; u += 0.05) { const f2 = frame(o, c, u, angled); if (f2 && f2.y >= 0) { ramp = Math.round(Math.max(0, f2.d)); break; } }
      const sec = epoch(a, start);
      const hourLocal = (new Date(sec).getUTCHours() + new Date(sec).getUTCMinutes() / 60 + (a.refLon + (posAt(c, start)?.x ?? 0) / 111_320) / 15 + 24) % 24;
      const night = hourLocal < 6.5 || hourLocal > 18.5;
      const kase: 1 | 3 = night || brk === null ? 3 : 1;
      // Shit hot break (Tommy 9/12): the break is out of standard on purpose (≥ shBreak kt, G ≥ 1% of the speed: 500 kt → 5 G;
      // bank, height and downwind don't count); from the 90 on everything in standard and the grade at least (OK).
      let brkKt: number | undefined, brkG: number | undefined, initKt: number | undefined, initZ: number | undefined, shitHot = false;
      if (kase === 1 && brk !== null) {
        const ias = o.props.IAS ? propAt(o, "IAS", brk) : undefined;
        brkKt = Math.round((ias ?? velAt(o, brk, 1).tas) * KT);
        // Initial (Tommy 9/12: speed at the initial and at the break among the parameters): going back from the break
        // while the flight is on the ship's course, the point closest to 3 nm astern (or the first one, if it joined later).
        let best: number | null = null, bd = Infinity;
        for (let u = brk - 1; u >= Math.max(t0, brk - 120); u -= 1) {
          const f2 = frame(o, c, u, angled); if (!f2) break;
          const v = velAt(o, u, 2), sv = velAt(c, u, 10);
          if (Math.abs(wrap(deg(Math.atan2(v.vx - sv.vx, v.vy - sv.vy)) - shipHdg(c, u))) > 25) break;
          const d = Math.abs(f2.y + 3 * NM); if (d < bd) { bd = d; best = u; }
        }
        if (best !== null && best < brk - 4) {
          const ia = o.props.IAS ? propAt(o, "IAS", best) : undefined;
          initKt = Math.round((ia ?? velAt(o, best, 1).tas) * KT);
          initZ = Math.round(Math.max(0, frame(o, c, best, angled)?.z ?? 0));
        }
        let gm = 0;
        for (let u = brk; u <= brk + 30; u += 0.25) {
          gm = Math.max(gm, gAt(o, u));
          const v = velAt(o, u, 2), sv = velAt(c, u, 10);
          if (u > brk + 5 && Math.abs(wrap(deg(Math.atan2(v.vx - sv.vx, v.vy - sv.vy)) - (shipHdg(c, u) - angled))) > 165) break;
        }
        brkG = r1(gm);
        const [n1, n2] = win(P, "ninety", 50), [f1, f2] = range(P, "fortyfive");
        shitHot = brkKt >= num(P, "shBreak") && brkG >= (brkKt * num(P, "shG")) / 100
          && pattern.ninety !== undefined && pattern.ninety >= n1 && pattern.ninety <= n2
          && pattern.fortyfive !== undefined && pattern.fortyfive >= f1 && pattern.fortyfive <= f2
          && result === "trap" && (grade === "OK" || grade === "(OK)");
      }
      // The approach. Case III: from the marshal stack (up to 40 min before, within 45 nm of the ship) to the groove.
      // Case I: up to 10 nm behind the ship.
      const far: [number, number, number][] = [];
      if (kase === 3) {
        for (let u = Math.max(t0, start - 2400); u < start; u += 6) {
          const f2 = frame(o, c, u, angled); if (!f2) continue;
          if (Math.hypot(f2.x, f2.y) < 45 * NM) far.push([Math.round(f2.y), Math.round(f2.z), Math.round(f2.x)]); else far.length = 0;
        }
      } else {
        for (let u = Math.max(t0, start - 420); u < start; u += 3) {
          const f2 = frame(o, c, u, angled); if (!f2) continue;
          if (f2.y < 0 && f2.y > -10.5 * NM && Math.abs(f2.x) < 0.35 * -f2.y + 400) far.push([Math.round(f2.y), Math.round(f2.z), Math.round(f2.x)]); else far.length = 0;
        }
      }
      // Before the groove: the turn to final and the descent, every second (behind the ramp only).
      const pre: [number, number, number][] = [];
      const aoaS: [number, number][] = [], spdS: [number, number][] = [];
      for (let u = Math.max(t0, start - 120); u < start; u += 1) {
        const f2 = frame(o, c, u, angled); if (!f2 || f2.y > 0 || f2.y < -4 * NM) continue;
        pre.push([Math.round(f2.y), Math.round(f2.z), Math.round(f2.x)]);
        const al = aoaAt(u); if (al !== undefined) aoaS.push([Math.round(f2.y), r1(al)]);
        spdS.push([Math.round(f2.y), ktAt(u)]);
      }
      prof.forEach(([y], i) => { if (i % 2) return; const al = aoaAt(ptime[i]); if (al !== undefined) aoaS.push([y, r1(al)]); spdS.push([y, ktAt(ptime[i])]); });
      const step = Math.max(1, Math.ceil(prof.length / 60));
      // The ship at the start of the groove (Tommy 19/12): BRC (true course), speed and the wind over the deck. The wind is
      // only in the Tacview of whoever recorded (WindSpeed m/s; WindDirection = where it blows TO, true: checked 19/12 against
      // ground speed minus TAS on Tommy's Tacview, 3.8 m/s towards 138° measured vs 3 m/s towards 121–127° written).
      const brc = Math.round((shipHdg(c, start) + 360) % 360) % 360, sv = velAt(c, start, 20), shipKt = Math.round(Math.hypot(sv.vx, sv.vy) * KT);
      let wod: number | undefined, wodX: number | undefined, wFrom: number | undefined, wKt: number | undefined;
      if (o.props.WindSpeed && o.props.WindDirection) {
        const ws = propAt(o, "WindSpeed", start), wd = propAt(o, "WindDirection", start);
        if (ws !== undefined && wd !== undefined) {
          const wr = (wd * Math.PI) / 180, rx = ws * Math.sin(wr) - sv.vx, ry = ws * Math.cos(wr) - sv.vy;   // air over the deck, m/s (east, north)
          wFrom = Math.round((wd + 180) % 360); wKt = Math.round(ws * KT);
          const ax = ((brc - angled) * Math.PI) / 180;   // landing direction
          wod = Math.round(-(rx * Math.sin(ax) + ry * Math.cos(ax)) * KT);
          wodX = Math.round((rx * Math.cos(ax) - ry * Math.sin(ax)) * KT);   // > 0 = the air moves to the right: crosswind from the left
        }
      }
      let tdc: Pass["tdc"];
      if (onDeck !== null) {
        const v = velAt(o, onDeck - 0.3, 0.6), sv = velAt(c, onDeck - 0.3, 2), k = idxAt(o, onDeck), pit = o.pitch?.[k];
        const g = Math.max(...[-0.4, -0.2, 0, 0.2, 0.4].map((dt) => gAt(o, onDeck! + dt, 0.5)).filter((x) => isFinite(x)), 1);
        tdc = { fpm: Math.round(-(v.vz - sv.vz) * 196.85), g: Math.round(g * 100) / 100, ...(pit !== undefined && isFinite(pit) ? { pitch: r1(pit) } : {}), kt: Math.round(Math.hypot(v.vx - sv.vx, v.vy - sv.vy) * KT) };
      }
      out.push({ id: `p:${Math.round(sec / 1000)}:${o.pilot}`.slice(0, 120), at: epoch(a, onDeck ?? t), pilot: o.pilot, ac: o.name || o.type, ship: c.name || "CVN", case: kase, night, result, grade, wire, tdY, auto: true, ...(shitHot ? { shitHot } : {}), ...(brkKt !== undefined ? { brkKt, brkG } : {}), ...(initKt !== undefined ? { initKt, initZ } : {}),
        comment: lsoComment(pts, result, T, onSpeed), msl: true, brc, shipKt, ...(tdc ? { tdc } : {}), ...(wod !== undefined ? { wod, wodX, wFrom, wKt } : {}), groove, gin, ramp, pts, pattern, ang: angled, ...cut(track, talt, pidx, tkt, taoa), prof: prof.filter((_, i) => i % step === 0), far: kase === 3 ? far : far.filter((_, i) => i % 2 === 0), pre, ...(aoaS.length ? { aoaS, ...(o.props.AOA ? {} : { aoaEst: true }) } : {}), ...(spdS.length ? { spdS } : {}) });
    }
  }
  return out;
}

/** The LSO's shorthand from the deviations: (LO)X = a little low at the start, _LUL_IC = a lot lined up left in close. */
/** The thresholds of the three LSO marks (Standard e parametri › LSO): glideslope and lineup in degrees, ramp in ft and m,
 *  AoA in degrees outside the on-speed window of the aircraft. Each [a, b], c: (x) from a, x from b, _x_ from c. */
export type Tols = { gs: [number, number]; gs3: number; lu: [number, number]; lu3: number; rh: [number, number]; rh3: number; rs: [number, number]; rs3: number; ao: [number, number]; ao3: number };
export const tols = (P: Params): Tols => ({ gs: range(P, "gsTol"), gs3: num(P, "gsTol3"), lu: range(P, "luTol"), lu3: num(P, "luTol3"), rh: range(P, "rampH"), rh3: num(P, "rampH3"), rs: range(P, "rampS"), rs3: num(P, "rampS3"), ao: range(P, "aoaTol"), ao3: num(P, "aoaTol3") });
/** How far the AoA is out of the on-speed window: 0 in (or within the first threshold), then 1, 2, 3. */
export const aoaDev = (a: number | undefined, w?: [number, number], T?: Pick<Tols, "ao" | "ao3">) => {
  if (a === undefined || !w) return 0;
  const o = a < w[0] ? w[0] - a : a > w[1] ? a - w[1] : 0;
  return T ? DEV(o, T.ao, T.ao3) : o === 0 ? 0 : o <= 1 ? 1 : 2;
};
/** Glideslope, lineup and AoA levels of one section (at the ramp: height in ft and side in m). */
export const secDevs = (k: "X" | "IM" | "IC" | "AR", v: PassPoint, T: Tols, onSpeed?: [number, number]): [number, number, number] =>
  [k === "AR" ? DEV(v.h ?? 0, T.rh, T.rh3) : DEV(v.gs, T.gs, T.gs3), k === "AR" ? DEV(v.s ?? 0, T.rs, T.rs3) : DEV(v.lu, T.lu, T.lu3), aoaDev(v.aoa, onSpeed, T)];
/** The LSO's shorthand from the deviations: (LO)X a little low at the start, LUL_IC a lot lined up left in close, _F_AR very fast at the ramp. */
/** Groove time as the LSO writes it (CV Ops, Speed & Angels p.86): under 12 s NESA, 12–14 (NESA), 15–18 nothing,
 *  19–21 (LIG), from 22 LIG. Case III has no groove time. */
export function grooveMark(sec?: number, kase?: number) {
  if (sec === undefined || !isFinite(sec) || kase === 3) return "";
  const s = Math.round(sec);
  return s < 12 ? "NESA" : s <= 14 ? "(NESA)" : s <= 18 ? "" : s <= 21 ? "(LIG)" : "LIG";
}

export function lsoComment(pts: Pass["pts"], result: Pass["result"], T: Tols, onSpeed?: [number, number], groove?: number, kase?: number) {
  const parts: string[] = [];
  const gm = grooveMark(groove, kase); if (gm) parts.push(gm);
  for (const k of ["X", "IM", "IC", "AR"] as const) {
    const v = pts[k]; if (!v) continue;
    const [g, l, a] = secDevs(k, v, T, onSpeed);
    const mark = (code: string, lvl: number) => (lvl === 1 ? `(${code})` : lvl === 2 ? code : `_${code}_`);
    if (g) parts.push(mark(v.gs > 0 ? "HI" : "LO", g) + k);
    if (l) parts.push(mark(v.lu > 0 ? "LUR" : "LUL", l) + k);
    if (a) parts.push(mark(v.aoa! > onSpeed![1] ? "SLO" : "F", a) + k);   // high AoA = slow, low AoA = fast
  }
  if (result === "bolter") parts.push("BOLTER");
  if (result === "wo") parts.push("WO");
  return parts.join(" ");
}

/** Plain-language reading of an LSO comment, in Italian or English. */
export function lsoTranslate(c: string, lang: "it" | "en") {
  const W = lang === "en"
    ? { HI: "high", LO: "low", LUL: "lined up left", LUR: "lined up right", F: "fast", SLO: "slow", X: "at the start", IM: "in the middle", IC: "in close", AR: "at the ramp", a: "a little ", m: "", b: "very ", BOLTER: "bolter", WO: "wave-off", NESA: "groove too short", LIG: "long in the groove" }
    : { HI: "alto", LO: "basso", LUL: "allineato a sinistra", LUR: "allineato a destra", F: "veloce", SLO: "lento", X: "all'inizio", IM: "a metà", IC: "vicino", AR: "alla rampa", a: "un po' ", m: "", b: "molto ", BOLTER: "bolter", WO: "riattaccata (wave-off)", NESA: "groove troppo corto", LIG: "troppo lungo nel groove" };
  return c.split(" ").filter(Boolean).map((p) => {
    if (p === "BOLTER" || p === "WO") return W[p];
    const g = /^(\()?(NESA|LIG)\)?$/.exec(p);
    if (g) return `${g[1] ? W.a : ""}${W[g[2] as "LIG"]}`;
    // Three marks, as the DCS LSO: (LO)X a little, LOX plain, _LO_X very much.
    const m = /^(\(|_)?(HI|LO|LUL|LUR|F|SLO)(?:\)|_)?(X|IM|IC|AR)$/.exec(p);
    return m ? `${m[1] === "(" ? W.a : m[1] === "_" ? W.b : W.m}${W[m[2] as "HI"]} ${W[m[3] as "X"]}` : p;
  }).join(", ");
}

// ---------------------------------------------------------------------------
// More Tacview files for one mission (Tommy 8/12): merged by time, never the same event twice.

const near = (a: number, b: number, s: number) => Math.abs(a - b) <= s * 1000;
export function merge(a: MissionStats | null, b: MissionStats): MissionStats {
  if (!a) return b;
  const sorties = [...a.sorties];
  for (const s of b.sorties) if (!sorties.some((x) => x.pilot === s.pilot && near(x.t0, s.t0, 90))) sorties.push(s);
  const moments = [...a.moments];
  for (const m of b.moments) if (!moments.some((x) => x.kind === m.kind && x.pilot === m.pilot && (x.target ?? "") === (m.target ?? "") && near(x.at, m.at, 8))) moments.push(m);
  const launches = [...a.launches];
  for (const l of b.launches) if (!launches.some((x) => x.pilot === l.pilot && x.weapon === l.weapon && near(x.at, l.at, 2))) launches.push(l);
  const passes = [...a.passes];
  for (const p of b.passes) if (!passes.some((x) => x.pilot === p.pilot && near(x.at, p.at, 30))) passes.push(p);
  return {
    v: 1, files: [...a.files, ...b.files.filter((f) => !a.files.some((x) => x.name === f.name))], start: Math.min(a.start, b.start),
    pilots: { ...b.pilots, ...a.pilots }, sorties: sorties.sort((x, y) => x.t0 - y.t0), moments: moments.sort((x, y) => x.at - y.at), launches: launches.sort((x, y) => x.at - y.at), passes: passes.sort((x, y) => x.at - y.at),
  };
}

/** Moments that count (not deleted). */
export const live = <T extends { hidden?: boolean }>(xs: T[]) => xs.filter((x) => !x.hidden);
