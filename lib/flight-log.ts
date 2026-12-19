// The squadron's flight log: every sortie, kill, loss and carrier pass of the
// missions with a Tacview, already tied to the members (Tacview name → Discord id
// from the matching after the mission). Public (Tommy 8/12: the "albo" is public),
// so only callsigns, never anything private. The pages filter and add it up in the
// browser (year, last days, campaign, training, single operations, aircraft, type).
import { topRule, eventsIn, lastOf, type TopRule } from "./top-rule.ts";
import { LANDING_STD } from "./landing-std.ts";
import type { MissionStats, Grade, Sortie, Pass } from "./tacstats.ts";
import { live, mslPass, regrade } from "./tacstats.ts";
import { seatOf } from "./crew.ts";
import { gradeLanding, markFormations, runwayOf, tdzOf, isImpact, type RunwayLanding } from "./landing.ts";
import { slideDir, slideLevel, heliApproach } from "./heli.ts";
import { readCircuit } from "./circuit.ts";
import { nearAirbase } from "./runways.ts";
import { withDefaults, num, type Params } from "./stats-params.ts";
import { toShip } from "./ship-frame.ts";

export type LogEvent = { id: string; title: string; date: string; kind: string; campaign?: string; day?: number };
export type LogPilot = { id: string; name: string; modex?: string; slug?: string; avatar?: string; cadet?: boolean };
/** One sortie: indexes into events and pilots; kills already added up for this sortie. */
export type LogSortie = { e: number; p: number; ac: string; task: string; t0: number; dur: number; end: Sortie["end"];
  aa: number; ff: number; ag: number; ship: number; helo: number; sead: number; maxAlt: number; maxMach: number; maxG: number; gEst: boolean;
  aar: number; aarMax: number; land?: { fpm: number; g: number; carrier: boolean };
  /** Multicrew: this person's seat (RIO, CPG…) and the pilot at the controls (index into pilots). */ seat?: string; with?: number };
export type LogKill = { /** credited as crew of the aircraft: not added again to squadron totals */ crew?: boolean; e: number; p: number; at: number; kind: "aa" | "ag" | "ship"; share: number; target: string; victim?: string; victimId?: string; weapon?: string; dist?: number; tAlt?: number; helo?: boolean; sead?: boolean };
export type LogLoss = { e: number; p: number; at: number; by?: string; byId?: string; weapon?: string; ff?: boolean; crash?: boolean };
/** Friendly fire (Tommy 8/12): kept apart, never a kill. victim = the Tacview name of a friendly human, when it was one. */
export type LogFF = { e: number; p: number; at: number; target: string; victim?: string; victimId?: string; weapon?: string };
export type LogShots = { e: number; p: number; weapon: string; aa: boolean; n: number; hits: number };
export type LogPass = { e: number; p: number; id: string; at: number; ac: string; grade: Grade; wire?: number; night: boolean; case: 1 | 3; shitHot?: boolean; auto: boolean; result: "trap" | "bolter" | "wo"; comment?: string; /** The ship (Tommy 19/12: Navi e velivoli). */ sh?: string;
  pat?: Pass["pattern"]; groove?: number; ramp?: number;
  /** For the trends (Tommy 12/12): initial and break, the Case I pattern from the break to the groove
   *  (m along the final course, m out to the left, ft; pk = where each checkpoint is in it) and the
   *  Case III straight-in from the commence (nm from the ship, ft, m to the side). */
  brkKt?: number; initKt?: number; initZ?: number; trk?: [number, number, number][]; pk?: Partial<Record<string, number>>; c3?: [number, number, number][] };
/** A runway landing of the Landing Board (Tommy 8/12): points 5 → 1, D = destroyed (0),
 *  GA = go-around (doesn't count). id = the sortie's (a go-around: "<sortie>#ga<n>"). */
export type LogLanding = { e: number; p: number; id: string; at: number; ac: string; pts: number | null; ga?: boolean; auto: boolean;
  night?: boolean; star?: boolean; long?: boolean; big?: boolean; off?: boolean; crash?: boolean; fpm?: number; place?: string;
  /** Landed in formation (Tommy 19/12): with whom (Tacview name) and the centre of its own half (m). */ fm?: { w: string; c: number };
  /** Place in an overhead in formation (Tommy 19/12, 1 = lead). */ cp?: number;
  /** Grade of the visual circuit before it (Tommy 9/12: a bar under the round); none without a circuit. */ cg?: number;
  /** A helicopter landing (Tommy 11/12: a hexagon, its own tab); sl = the slide's direction (0 forward … 7, clockwise) when out of its window. */
  heli?: boolean; sl?: number; /** Where a helicopter landed: field or ship (none = runway, pad, FARP, airport). */ site?: "field" | "ship";
  /** For the trends (Tommy 12/12): level of each graded item, touchdown from the aiming point (m) and off the
   *  centreline (fraction of half the width), speed at the contact, the base; helicopters: slide (kt forward,
   *  kt right), from a hover or not, approach angle; the visual circuit (values, levels, track: m along the
   *  runway from the threshold, m to the left of the runway (negative = right-hand circuit), ft, s to the contact). */
  it?: Record<string, number>; al?: number; cr?: number; /** Runway: name, and length, width, aiming point centre, TDZ end (m). */ rn?: string; rl?: [number, number, number, number]; kt?: number; base?: string; sv?: [number, number]; hk?: string; ang?: string;
  ci?: { f: "usaf" | "navy"; nb?: boolean; v: Record<string, number>; l: Record<string, number>; pts: [number, number, number, number][]; mk: Record<string, number> } };
export type FlightLog = { events: LogEvent[]; pilots: LogPilot[]; sorties: LogSortie[]; kills: LogKill[]; ff: LogFF[]; losses: LogLoss[]; shots: LogShots[]; passes: LogPass[]; landings: LogLanding[] };

/** What one mission brings: its stats, who is who, the mission type of each pilot. */
export type MissionInput = { event: LogEvent; stats: MissionStats; map: Record<string, string>; task: (id: string) => string; crew?: Record<string, string[]> };

/** DCS type names as people say them ("FA-18C_hornet" → "F/A-18C"). */
const AC_NAMES: Record<string, string> = { "FA-18C_hornet": "F/A-18C", "F-16C_50": "F-16C", "F-14BU": "F-14B Upgrade", "F-14A-135-GR": "F-14A", "AV8BNA": "AV-8B", "A-10C_2": "A-10C II", "M-2000C": "Mirage 2000C", "JF-17": "JF-17", "F-15ESE": "F-15E", "AH-64D_BLK_II": "AH-64D", "Ka-50_3": "Ka-50", "Mi-24P": "Mi-24P", "SA342M": "Gazelle", "MiG-29A": "MiG-29A", "Su-27": "Su-27", "Su-33": "Su-33", "F-5E-3": "F-5E", "F-4E-45MC": "F-4E", "MirageF1EE": "Mirage F1", "AJS37": "Viggen", "UH-1H": "UH-1H", "Mi-8MT": "Mi-8", "OH58D": "OH-58D", "CH-47Fbl1": "CH-47F" };
export const acName = (t: string) => AC_NAMES[t] ?? t.replace(/_/g, " ");
/** "AIM_120C" → "AIM-120C", "GBU_32_V_2B" → "GBU-32 V 2B". */
export const weaponName = (w: string) => w.replace(/^([A-Za-z]+)_(\d)/, "$1-$2").replace(/_/g, " ");
const HELO_AC = /AH-64|UH-1|UH-60|AH-6|MH-6|Ka-50|Mi-24|Mi-8|Gazelle|SA342|OH-?58|CH-47/;

export function buildLog(missions: MissionInput[], members: LogPilot[], params?: Params): FlightLog {
  const P = withDefaults(params);
  const log: FlightLog = { events: [], pilots: [], sorties: [], kills: [], ff: [], losses: [], shots: [], passes: [], landings: [] };
  const pIdx = new Map<string, number>();
  const pilot = (id: string) => {
    let i = pIdx.get(id);
    if (i === undefined) { const m = members.find((x) => x.id === id); if (!m) return -1; i = log.pilots.push(m) - 1; pIdx.set(id, i); }
    return i;
  };
  for (const m of missions) {
    const e = log.events.push(m.event) - 1;
    const who = (tac?: string) => (tac && m.map[tac] && m.map[tac] !== "__ai" ? m.map[tac] : "");
    const moments = live(m.stats.moments);
    // Multicrew (Tommy 11/12): the other seats of a Tacview pilot's aircraft.
    const crewOf = (tac?: string, ac?: string) => {
      const seat = ac ? seatOf(ac) : null; if (!tac || !seat) return [];
      return (m.crew?.[tac] ?? []).filter((id) => id && id !== "__ai" && id !== who(tac)).slice(0, seat.max).flatMap((id) => { const q = pilot(id); return q < 0 ? [] : [{ q, seat: seat.en }]; });
    };
    const acOf = (tac?: string) => (tac ? m.stats.pilots[tac]?.ac ?? m.stats.sorties.find((x) => x.pilot === tac)?.ac : undefined);
    for (let s of markFormations(live(m.stats.sorties), P)) {
      const id = who(s.pilot); if (!id) continue;
      const p = pilot(id); if (p < 0) continue;
      const near = moments.filter((x) => x.pilot === s.pilot && x.at >= s.t0 - 5000 && x.at <= s.t1 + 30_000);
      const mine = near.filter((x) => !x.tk);
      const ff = near.filter((x) => x.tk && (x.kind === "aa" || x.kind === "ag" || x.kind === "ship")).length;
      const sum = (k: string, f = (_: (typeof mine)[number]) => true) => mine.filter((x) => x.kind === k && f(x)).reduce((a, x) => a + (x.share ?? 1), 0);
      // Files imported before 17/12: a "landing" into the ground from above is a crash (Tommy 17/12).
      const impact = !!s.land && !s.land.carrier && isImpact(s.land.fpm, HELO_AC.test(s.ac), P);
      if (impact) s = { ...s, end: "crash", land: undefined };
      // A plane that stops away from any runway or airport didn't land (Tommy 17/12): no landing.
      else if (s.land && !s.land.carrier && !s.land.hl && !HELO_AC.test(s.ac) && !runwayOf(s.land) && s.land.u !== undefined && s.land.v !== undefined && !nearAirbase(s.land.u, s.land.v, 4500, s.land.ll)) s = { ...s, land: undefined };
      log.sorties.push({ e, p, ac: acName(s.ac), task: m.task(id), t0: s.t0, dur: s.dur, end: s.end, ff, aa: sum("aa"), ag: sum("ag"), ship: sum("ship"), helo: sum("aa", (x) => !!x.helo), sead: sum("ag", (x) => !!x.sead),
        maxAlt: s.maxAlt, maxMach: s.maxMach, maxG: s.maxG, gEst: s.gEst, aar: s.refuels.length, aarMax: Math.max(0, ...s.refuels.map((r) => r.contact)),
        ...(s.land ? { land: { fpm: s.land.fpm, g: s.land.g, carrier: s.land.carrier } } : {}) });
      const me = log.sorties[log.sorties.length - 1];
      for (const c of crewOf(s.pilot, s.ac)) log.sorties.push({ ...me, p: c.q, seat: c.seat, with: p, land: undefined });
      // Landing Board · Atterraggi: runway landings with their grade, and the go-arounds before them.
      if (s.land && !s.land.carrier && s.land.path) {
        const l = s.land, g = gradeLanding(l, acName(s.ac), P, s.end);
        (l.ga ?? []).forEach((at, k) => log.landings.push({ e, p, id: `${s.id}#ga${k}`, at, ac: acName(s.ac), pts: null, ga: true, auto: true, night: l.night }));
        const heli = !!l.hl && HELO_AC.test(acName(s.ac));
        const cg = heli ? undefined : readCircuit(l, P, runwayOf(l))?.grade;
        const sl = heli && slideLevel(l.hl!, P) > 0 ? slideDir(l.hl!.sl) : undefined;
        const rw = runwayOf(l), ci = heli ? undefined : circuitTrend(l, P, rw), ap = heli ? heliApproach(l.path!, P) : undefined;
        log.landings.push({ e, p, id: s.id, at: l.at, ac: acName(s.ac), pts: g.pts, auto: g.auto, ...(l.form ? { fm: { w: l.form.with, c: l.form.c } } : {}), ...(l.cpos ? { cp: l.cpos } : {}), cg, night: l.night || undefined, star: g.star || undefined, long: g.long || undefined, big: g.big || undefined, off: g.off || undefined, crash: g.crash || undefined, fpm: l.fpm, place: l.rw ? `${l.rw.ab} ${l.rw.name}` : l.place, ...(heli ? { heli, sl, site: l.hl!.site } : {}),
          it: Object.fromEntries(g.items.map((x) => [x.k, x.level])), ...(rw ? { al: Math.round(rw.along - rw.aim), cr: Math.round((rw.cross / (rw.wid / 2)) * 100) / 100, base: rw.ab, rn: rw.name, rl: [rw.len, rw.wid, Math.round(rw.aim), tdzOf(rw, P)] as [number, number, number, number] } : {}), kt: l.kt !== undefined ? Math.round(l.kt) : undefined,
          ...(heli ? { sv: l.hl!.sl, hk: l.hl!.kind, ang: ap?.kind } : {}), ...(ci ? { ci } : {}) });
      }
    }
    for (const x of moments) {
      const id = who(x.pilot); if (!id) continue;
      const p = pilot(id); if (p < 0) continue;
      const crew = crewOf(x.pilot, x.ac ?? acOf(x.pilot));
      if ((x.kind === "aa" || x.kind === "ag" || x.kind === "ship") && !x.tk) {
        const k: LogKill = { e, p, at: x.at, kind: x.kind, share: x.share ?? 1, target: x.target ?? "", victim: x.targetPilot, victimId: who(x.targetPilot) || undefined, weapon: x.weapon && weaponName(x.weapon), dist: x.dist, tAlt: x.tAlt, helo: x.helo, sead: x.sead };
        log.kills.push(k, ...crew.map((c) => ({ ...k, p: c.q, crew: true })));
      }
      if ((x.kind === "aa" || x.kind === "ag" || x.kind === "ship") && x.tk) log.ff.push({ e, p, at: x.at, target: x.target ?? "", victim: x.targetPilot, victimId: who(x.targetPilot) || undefined, weapon: x.weapon && weaponName(x.weapon) });
      if (x.kind === "loss") for (const q of [p, ...crew.map((c) => c.q)]) log.losses.push({ e, p: q, at: x.at, by: x.byPilot ?? x.by, byId: who(x.byPilot) || undefined, weapon: x.weapon, ff: x.tk || undefined, crash: x.text === "crash" || undefined });
    }
    const shots = new Map<string, LogShots>();
    for (const l of m.stats.launches) {
      const id = who(l.pilot); if (!id) continue;
      const p = pilot(id); if (p < 0) continue;
      const k = `${p}|${l.weapon}`;
      const r = shots.get(k) ?? shots.set(k, { e, p, weapon: weaponName(l.weapon), aa: l.aa, n: 0, hits: 0 }).get(k)!;
      r.n++; if (l.hit) r.hits++;
    }
    log.shots.push(...shots.values());
    for (const x0 of live(m.stats.passes)) {
      const x = regrade(mslPass(x0), P);   // heights AMSL and today's grading rules, also for passes imported before 19/12
      const id = who(x.pilot); if (!id) continue;
      const p = pilot(id); if (p < 0) continue;
      log.passes.push({ e, p, id: x.id, at: x.at, ac: acName(x.ac), sh: x.ship || undefined, grade: x.grade, wire: x.wire, night: x.night, case: x.case, shitHot: x.shitHot, auto: x.auto, result: x.result, comment: x.comment || undefined, pat: x.pattern && Object.keys(x.pattern).length ? x.pattern : undefined, groove: x.groove, ramp: x.ramp,
        brkKt: x.brkKt, initKt: x.initKt, initZ: x.initZ, ...passTrend(x, x.ang ?? num(P, "angled")) });
    }
  }
  return log;
}

// ---------------------------------------------------------------------------
// Filters (pages): year, last N days, a campaign, training, single operations, aircraft, mission type.

export type Filter = { year?: number; days?: number; campaign?: string; kind?: "training" | "ops" | "impromptu" | "free" | "jatf"; ac?: string; task?: string };
export function filterLog(log: FlightLog, f: Filter, now = Date.now()): FlightLog {
  const okE = log.events.map((e) => {
    const t = Date.parse(e.date);
    if (f.year && new Date(t).getUTCFullYear() !== f.year) return false;
    if (f.days && now - t > f.days * 864e5) return false;
    if (f.campaign && e.campaign !== f.campaign) return false;
    if ((f.kind === "training" || f.kind === "impromptu" || f.kind === "free" || f.kind === "jatf") && e.kind !== f.kind) return false;
    if (f.kind === "ops" && (e.kind === "training" || e.kind === "impromptu" || e.kind === "free" || e.kind === "jatf" || e.campaign)) return false;
    return true;
  });
  const okS = (x: { e: number; ac?: string; task?: string }) => okE[x.e] && (!f.ac || x.ac === f.ac);
  const sorties = log.sorties.filter((s) => okS(s) && (!f.task || s.task === f.task));
  // Kills, losses and shots follow the sorties that passed (aircraft, type).
  const inSortie = (x: { e: number; p: number; at: number }) => sorties.some((s) => s.e === x.e && s.p === x.p && x.at >= s.t0 - 5000 && x.at <= s.t0 + s.dur * 1000 + 30_000);
  const aircraftOk = !f.ac && !f.task;
  return {
    ...log, sorties,
    kills: log.kills.filter((k) => okE[k.e] && (aircraftOk || inSortie(k))),
    ff: log.ff.filter((k) => okE[k.e] && (aircraftOk || inSortie(k))),
    losses: log.losses.filter((k) => okE[k.e] && (aircraftOk || inSortie(k))),
    shots: log.shots.filter((k) => okE[k.e] && (aircraftOk || sorties.some((s) => s.e === k.e && s.p === k.p))),
    passes: log.passes.filter((x) => okE[x.e] && (!f.ac || x.ac === f.ac)),
    landings: (log.landings ?? []).filter((x) => okE[x.e] && (!f.ac || x.ac === f.ac)),
  };
}

// ---------------------------------------------------------------------------
// Totals per pilot.

export type Totals = { sorties: number; hours: number; aa: number; ag: number; ship: number; helo: number; sead: number; landed: number; lost: number; ejected: number; crash: number; disconnected: number; ff: number;
  survivability: number; aar: number; missions: number; shots: number; hits: number; traps: number; gpa: number | null };
export const GRADE_POINTS: Record<Grade, number | null> = { "_OK_": 5, OK: 4, "(OK)": 3, B: 2.5, "---": 2, "B---": 2, WO: 2, OWO: 2, C: 0, FD: null, NH: null };
/** Points of one pass (CV Ops p.86): a wave-off with a "very much" deviation is a technique wave-off (1), otherwise a pattern wave-off (2). */
export const passPoints = (x: { grade: Grade; comment?: string }): number | null =>
  x.grade === "WO" && /(^| )_[A-Z]+_/.test(x.comment ?? "") ? 1 : GRADE_POINTS[x.grade];

/** Landing Board: average points of the last N landings (go-arounds don't count, D = 0). */
export function landingAvg(ls: LogLanding[], last = 10): number | null {
  const g = [...ls].filter((x) => !x.ga && x.pts !== null).sort((a, b) => ord(b) - ord(a)).slice(0, last);
  return g.length ? Math.round((g.reduce((a, x) => a + (x.pts ?? 0), 0) / g.length) * 100) / 100 : null;
}

/** Average of the last N graded passes (DKS/Navy: underlined OK 5 … cut 1; FD and NH don't count). */
/** Order across missions: the log's events are in date order, times inside a file are the mission's (game) clock. */
export const ord = (x: { e: number; at: number }) => x.e * 1e13 + x.at;
/** A ranking position as the reader sees it: "1°" in Italian, "1st"/"2nd"/"11th" in English. */
export const posLabel = (n: number, lang: string) => {
  if (lang !== "en") return `${n}°`;
  const t = n % 100, u = n % 10;
  return `${n}${t >= 11 && t <= 13 ? "th" : u === 1 ? "st" : u === 2 ? "nd" : u === 3 ? "rd" : "th"}`;
};
/** A record's small caption, singular in English when the value is 1 ("1 target", not "1 targets"). */
export const recUnit = (d: RecordDef, v: number, lang: string) => {
  const u = lang === "en" ? d.uen : d.uit;
  if (!u || v !== 1) return u;
  return lang === "en" ? u.replace(/^sorties\b/, "sortie").replace(/^(target|ship|refuelling)s\b/, "$1")
    : u.replace(/^sortite rientrate\b/, "sortita rientrata").replace(/^sortite\b/, "sortita").replace(/^velivoli\b/, "velivolo").replace(/^bersagli\b/, "bersaglio").replace(/^navi\b/, "nave").replace(/^rifornimenti\b/, "rifornimento");
};
export function gpa(passes: LogPass[], last = 10): number | null {
  const pts = [...passes].sort((a, b) => ord(b) - ord(a)).map((x) => (x.shitHot && x.grade !== "_OK_" ? Math.min(4, (passPoints(x) ?? 0) + 1) : passPoints(x))).filter((v): v is number => v !== null).slice(0, last);
  return pts.length ? Math.round((pts.reduce((a, b) => a + b, 0) / pts.length) * 100) / 100 : null;
}

export function totals(log: FlightLog, p: number, last = 10): Totals {
  const s = log.sorties.filter((x) => x.p === p);
  const k = log.kills.filter((x) => x.p === p);
  const sh = log.shots.filter((x) => x.p === p && !/^(GAU|M61|GSh|DEFA|Mauser|M2\b|cannon|gun)/i.test(x.weapon));
  // Survivability counts the sorties that ended for real: disconnected and still flying don't.
  const ended = s.filter((x) => x.end !== "open" && x.end !== "disconnected");
  const landed = s.filter((x) => x.end === "landed").length;
  const ps = log.passes.filter((x) => x.p === p);
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return {
    sorties: s.length, hours: Math.round(s.reduce((a, x) => a + x.dur, 0) / 360) / 10,
    aa: r2(k.filter((x) => x.kind === "aa").reduce((a, x) => a + x.share, 0)), ag: r2(k.filter((x) => x.kind === "ag").reduce((a, x) => a + x.share, 0)),
    ship: r2(k.filter((x) => x.kind === "ship").reduce((a, x) => a + x.share, 0)), helo: r2(k.filter((x) => x.helo).reduce((a, x) => a + x.share, 0)),
    sead: r2(k.filter((x) => x.sead).reduce((a, x) => a + x.share, 0)),
    landed, lost: s.filter((x) => x.end === "lost").length, ejected: s.filter((x) => x.end === "ejected").length,
    crash: s.filter((x) => x.end === "crash").length, disconnected: s.filter((x) => x.end === "disconnected").length, ff: log.ff.filter((x) => x.p === p).length,
    survivability: ended.length ? Math.round((landed / ended.length) * 100) : 0, aar: s.reduce((a, x) => a + x.aar, 0),
    missions: new Set(s.map((x) => x.e)).size, shots: sh.reduce((a, x) => a + x.n, 0), hits: sh.reduce((a, x) => a + x.hits, 0),
    traps: ps.filter((x) => x.result === "trap").length, gpa: gpa(ps, last),
  };
}

/** Sorties, hours and kills by aircraft or by mission type. */
export function byKey(log: FlightLog, p: number | null, key: "ac" | "task") {
  const out = new Map<string, { sorties: number; hours: number; aa: number; ag: number; landed: number; ended: number; ac: Map<string, number> }>();
  for (const s of log.sorties) {
    if (p !== null && s.p !== p) continue;
    const k = s[key] || "—";
    const r = out.get(k) ?? out.set(k, { sorties: 0, hours: 0, aa: 0, ag: 0, landed: 0, ended: 0, ac: new Map() }).get(k)!;
    r.sorties++; r.hours += s.dur / 3600; r.aa += s.aa; r.ag += s.ag + s.ship;
    if (s.end !== "open" && s.end !== "disconnected") r.ended++;
    if (s.end === "landed") r.landed++;
    r.ac.set(s.ac, (r.ac.get(s.ac) ?? 0) + 1);
  }
  return [...out.entries()].map(([k, r]) => ({ key: k, sorties: r.sorties, hours: Math.round(r.hours * 10) / 10, aa: Math.round(r.aa * 100) / 100, ag: Math.round(r.ag * 100) / 100,
    survivability: r.ended ? Math.round((r.landed / r.ended) * 100) : 0, top: [...r.ac.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "" })).sort((a, b) => b.sorties - a.sorties);
}

/** Weapons: launches and hits by weapon (no gun, Tommy 8/12). */
export function weapons(log: FlightLog, p: number | null) {
  const out = new Map<string, { n: number; hits: number; aa: boolean }>();
  for (const x of log.shots) {
    if (p !== null && x.p !== p) continue;
    if (/^(GAU|M61|GSh|DEFA|Mauser|M2\b|cannon|gun)/i.test(x.weapon)) continue;
    const r = out.get(x.weapon) ?? out.set(x.weapon, { n: 0, hits: 0, aa: x.aa }).get(x.weapon)!;
    r.n += x.n; r.hits += x.hits;
  }
  return [...out.entries()].map(([weapon, r]) => ({ weapon, ...r, pct: r.n ? Math.round((r.hits / r.n) * 100) : 0 })).sort((a, b) => b.n - a.n);
}

// ---------------------------------------------------------------------------
// Records (decided with Tommy 8/12, previews record-personali v1–v3): 26 of them.

export type RecordDef = { id: string; group: "aa" | "ag" | "volo" | "surv" | "app"; it: string; en: string; unit: string; uit?: string; uen?: string; lowerBetter?: boolean; negative?: boolean };
export const RECORDS: RecordDef[] = [
  { id: "aaSortie", group: "aa", it: "Più abbattimenti in una sortita", en: "Most kills in a sortie", unit: "", uit: "velivoli", uen: "aircraft" },
  { id: "aaFar", group: "aa", it: "Abbattimento più lontano", en: "Longest kill", unit: "nm", uit: "al lancio", uen: "at launch" },
  { id: "aaHigh", group: "aa", it: "Abbattimento più alto", en: "Highest-altitude kill", unit: "ft", uit: "quota bersaglio", uen: "target altitude" },
  { id: "aaLow", group: "aa", it: "Abbattimento più basso", en: "Lowest-altitude kill", unit: "ft", uit: "quota bersaglio", uen: "target altitude", lowerBetter: true },
  { id: "aaOp", group: "aa", it: "Più abbattimenti in un'operazione", en: "Most kills in an operation", unit: "", uit: "velivoli", uen: "aircraft" },
  { id: "aaStreak", group: "aa", it: "Serie di abbattimenti", en: "Kill streak", unit: "", uit: "senza essere abbattuto", uen: "without being shot down" },
  { id: "agSortie", group: "ag", it: "Più bersagli in una sortita", en: "Most targets in a sortie", unit: "", uit: "bersagli", uen: "targets" },
  { id: "agOp", group: "ag", it: "Più bersagli in un'operazione", en: "Most targets in an operation", unit: "", uit: "bersagli", uen: "targets" },
  { id: "agFar", group: "ag", it: "Bersaglio colpito più lontano", en: "Longest air-to-ground shot", unit: "nm", uit: "allo sgancio", uen: "at release" },
  { id: "seadSortie", group: "ag", it: "Più radar e SAM in una sortita", en: "Most radars and SAMs in a sortie", unit: "", uit: "SEAD", uen: "SEAD" },
  { id: "shipOp", group: "ag", it: "Più navi affondate in un'operazione", en: "Most ships sunk in an operation", unit: "", uit: "navi", uen: "ships" },
  { id: "longest", group: "volo", it: "Sortita più lunga", en: "Longest sortie", unit: "h", uit: "decollo → atterraggio", uen: "take-off → landing" },
  { id: "alt", group: "volo", it: "Quota massima", en: "Highest altitude", unit: "ft" },
  { id: "mach", group: "volo", it: "Velocità massima", en: "Top speed", unit: "Mach" },
  { id: "g", group: "volo", it: "G massimi (stimati)", en: "Most G (estimated)", unit: "G" },
  { id: "sortiesOp", group: "volo", it: "Più sortite in un'operazione", en: "Most sorties in an operation", unit: "", uit: "sortite rientrate", uen: "sorties back at base" },
  { id: "aarSortie", group: "volo", it: "Più rifornimenti in una sortita", en: "Most refuellings in a sortie", unit: "", uit: "rifornimenti", uen: "refuellings" },
  { id: "soft", group: "volo", it: "Atterraggio più morbido", en: "Softest landing", unit: "ft/min", uit: "solo su pista", uen: "runway only", lowerBetter: true },
  { id: "aarLong", group: "volo", it: "Rifornimento più lungo", en: "Longest refuelling", unit: "min", uit: "in contatto con il tanker", uen: "in contact with the tanker" },
  { id: "rtb", group: "surv", it: "RTB di fila", en: "RTB streak", unit: "", uit: "sortite", uen: "sorties" },
  { id: "noShot", group: "surv", it: "Operazioni senza essere abbattuto", en: "Operations without being shot down", unit: "", uit: "di fila", uen: "in a row" },
  { id: "ffFree", group: "surv", it: "Sortite senza fuoco amico", en: "Sorties without friendly fire", unit: "", uit: "di fila", uen: "in a row" },
  { id: "ffTotal", group: "surv", it: "Uccisioni in fuoco amico", en: "Friendly-fire kills", unit: "", uit: "alleati abbattuti · record negativo", uen: "friendlies shot down · negative record", negative: true },
  { id: "year", group: "surv", it: "Presenze annuali", en: "Yearly attendance", unit: "", uit: "ultimi 365 giorni", uen: "last 365 days" },
  { id: "okStreak", group: "app", it: "Serie di OK o meglio", en: "OK-or-better streak", unit: "", uit: "di fila", uen: "in a row" },
  { id: "bestGpa", group: "app", it: "Miglior media voti LSO", en: "Best grade average", unit: "", uit: "ultimi 10 appontaggi", uen: "last 10 traps" },
  { id: "nightClean", group: "app", it: "Appontaggi notturni puliti di fila", en: "Clean night traps in a row", unit: "", uit: "senza bolter né wave-off", uen: "no bolter, no wave-off" },
  { id: "wire3", group: "app", it: "Cavo 3 di fila", en: "3-wire streak", unit: "", uit: "di fila", uen: "in a row" },
];

/** One entry of a record: the value, how it's shown, and where it happened. */
export type RecEntry = { p: number; v: number; e?: number; at?: number; detail?: string; from?: number; to?: number };

const streak = <T,>(xs: T[], ok: (x: T) => boolean) => { let best = 0, cur = 0; for (const x of xs) { cur = ok(x) ? cur + 1 : 0; if (cur > best) best = cur; } return best; };
const sumBy = <T,>(xs: T[], key: (x: T) => string, val: (x: T) => number) => { const m = new Map<string, number>(); for (const x of xs) m.set(key(x), (m.get(key(x)) ?? 0) + val(x)); return m; };
const r = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

/** Every pilot's best for one record (all of them, best first), from the log already filtered. */
export function recordTable(log: FlightLog, id: string, now = Date.now()): RecEntry[] {
  const out: RecEntry[] = [];
  const pilots = [...new Set(log.sorties.map((s) => s.p).concat(log.passes.map((x) => x.p)))];
  const best = <T,>(p: number, xs: T[], v: (x: T) => number, e: (x: T) => number | undefined, at: (x: T) => number | undefined, detail: (x: T) => string, low = false) => {
    let b: T | undefined;
    for (const x of xs) if (b === undefined || (low ? v(x) < v(b) : v(x) > v(b))) b = x;
    if (b !== undefined && (low || v(b) > 0)) out.push({ p, v: v(b), e: e(b), at: at(b), detail: detail(b) });
  };
  for (const p of pilots) {
    const S = log.sorties.filter((s) => s.p === p).sort((a, b) => ord({ e: a.e, at: a.t0 }) - ord({ e: b.e, at: b.t0 }));
    const K = log.kills.filter((k) => k.p === p).sort((a, b) => ord(a) - ord(b));
    const P = log.passes.filter((x) => x.p === p).sort((a, b) => ord(a) - ord(b));
    const ev = (e: number) => e;
    switch (id) {
      case "aaSortie": best(p, S, (s) => r(s.aa), (s) => s.e, (s) => s.t0, (s) => s.ac); break;
      case "agSortie": best(p, S, (s) => r(s.ag), (s) => s.e, (s) => s.t0, (s) => s.ac); break;
      case "seadSortie": best(p, S, (s) => r(s.sead), (s) => s.e, (s) => s.t0, (s) => s.ac); break;
      case "aaFar": best(p, K.filter((k) => k.kind === "aa" && k.dist), (k) => r(k.dist! / 1852, 1), (k) => k.e, (k) => k.at, (k) => `${k.weapon ?? ""} · ${k.target}`); break;
      case "agFar": best(p, K.filter((k) => k.kind !== "aa" && k.dist), (k) => r(k.dist! / 1852, 1), (k) => k.e, (k) => k.at, (k) => `${k.weapon ?? ""} · ${k.target}`); break;
      case "aaHigh": best(p, K.filter((k) => k.kind === "aa" && k.tAlt !== undefined), (k) => Math.round(k.tAlt! * 3.28084), (k) => k.e, (k) => k.at, (k) => `${k.weapon ?? ""} · ${k.target}`); break;
      case "aaLow": best(p, K.filter((k) => k.kind === "aa" && k.tAlt !== undefined), (k) => Math.max(0, Math.round(k.tAlt! * 3.28084)), (k) => k.e, (k) => k.at, (k) => `${k.weapon ?? ""} · ${k.target}`, true); break;
      case "aaOp": case "agOp": case "shipOp": {
        const kind = id === "aaOp" ? "aa" : id === "agOp" ? "ag" : "ship";
        const m = sumBy(K.filter((k) => k.kind === kind), (k) => String(k.e), (k) => k.share);
        best(p, [...m.entries()], ([, v]) => r(v), ([e]) => ev(Number(e)), () => undefined, () => ""); break;
      }
      case "aaStreak": {
        // Kills in a row between two losses.
        const L = log.losses.filter((x) => x.p === p && !x.crash).map((x) => ord(x));
        let cur = 0, b = 0;
        const evs = [...K.filter((k) => k.kind === "aa").map((k) => ({ at: ord(k), v: k.share })), ...L.map((at) => ({ at, v: -1 }))].sort((a, c) => a.at - c.at);
        let start = 0, from = 0, to = 0;
        for (const x of evs) { if (x.v < 0) cur = 0; else { if (!cur) start = x.at; cur += x.v; if (cur > b) { b = cur; from = start; to = x.at; } } }
        if (b > 0) out.push({ p, v: r(b), from, to }); break;
      }
      case "longest": best(p, S, (s) => r(s.dur / 3600), (s) => s.e, (s) => s.t0, (s) => s.ac); break;
      case "alt": best(p, S, (s) => Math.round(s.maxAlt * 3.28084), (s) => s.e, (s) => s.t0, (s) => s.ac); break;
      case "mach": best(p, S, (s) => s.maxMach, (s) => s.e, (s) => s.t0, (s) => s.ac); break;
      case "g": best(p, S, (s) => s.maxG, (s) => s.e, (s) => s.t0, (s) => `${s.ac}${s.gEst ? " · ~" : ""}`); break;
      case "sortiesOp": { const m = sumBy(S.filter((s) => s.end === "landed"), (s) => String(s.e), () => 1); best(p, [...m.entries()], ([, v]) => v, ([e]) => Number(e), () => undefined, () => ""); break; }
      case "aarSortie": best(p, S, (s) => s.aar, (s) => s.e, (s) => s.t0, (s) => s.ac); break;
      case "aarLong": best(p, S.filter((s) => s.aarMax > 0), (s) => r(s.aarMax / 60, 1), (s) => s.e, (s) => s.t0, (s) => s.ac); break;
      case "rtb": { const v = streak(S.filter((s) => s.end !== "open" && s.end !== "disconnected"), (s) => s.end === "landed"); if (v) out.push({ p, v }); break; }
      case "ffFree": { const v = streak(S, (s) => !s.ff); if (v) out.push({ p, v }); break; }
      case "ffTotal": { const v = log.ff.filter((x) => x.p === p).length; if (v) out.push({ p, v }); break; }
      case "noShot": {
        const lostIn = new Set(log.losses.filter((x) => x.p === p && !x.crash && !x.ff).map((x) => x.e));
        const v = streak([...new Set(S.map((s) => s.e))].sort((a, b) => Date.parse(log.events[a].date) - Date.parse(log.events[b].date)), (e) => !lostIn.has(e));
        if (v) out.push({ p, v }); break;
      }
      case "year": { const v = new Set(S.filter((s) => now - Date.parse(log.events[s.e].date) < 365 * 864e5).map((s) => s.e)).size; if (v) out.push({ p, v }); break; }
      case "soft": best(p, S.filter((s) => s.land && !s.land.carrier && s.land.fpm < -20 && !HELO_AC.test(s.ac)), (s) => Math.abs(s.land!.fpm), (s) => s.e, (s) => s.t0, (s) => `${s.ac} · ${s.land!.g} G`, true); break;
      case "okStreak": { const v = streak(P, (x) => ["_OK_", "OK"].includes(x.grade)); if (v) out.push({ p, v }); break; }
      case "bestGpa": {
        if (P.length < 10) break;
        let b = 0; for (let i = 10; i <= P.length; i++) b = Math.max(b, gpa(P.slice(i - 10, i)) ?? 0);
        if (b) out.push({ p, v: b }); break;
      }
      case "nightClean": { const v = streak(P.filter((x) => x.night), (x) => x.result === "trap"); if (v) out.push({ p, v }); break; }
      case "wire3": { const v = streak(P.filter((x) => x.result === "trap"), (x) => x.wire === 3); if (v) out.push({ p, v }); break; }
    }
  }
  const low = RECORDS.find((x) => x.id === id)?.lowerBetter;
  return out.sort((a, b) => (low ? a.v - b.v : b.v - a.v));
}

/** What a record was made with (Tommy 10/12, preview record-aereo-armamento): the aircraft,
 *  the weapons that scored, the targets; only for air-to-air, air-to-surface and flying. */
export type RecInfo = { kind: "sortie" | "kill" | "op" | "streak"; acs: { ac: string; n: number }[]; weapons: { w: string; n: number }[]; targets: { t: string; n: number }[]; dist?: number; alt?: number };
const inSortieOf = (s: LogSortie, x: { e: number; p: number; at: number }) => s.e === x.e && s.p === x.p && x.at >= s.t0 - 5000 && x.at <= s.t0 + s.dur * 1000 + 30_000;
/** The aircraft a kill was made with: the shooter's sortie at that moment. */
export const killAc = (log: FlightLog, k: LogKill) => log.sorties.find((s) => inSortieOf(s, k))?.ac;
const tally = (xs: (string | undefined)[]) => { const m = new Map<string, number>(); for (const x of xs) if (x) m.set(x, (m.get(x) ?? 0) + 1); return [...m.entries()].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n); };
const KILL_KIND: Record<string, (k: LogKill) => boolean> = {
  aaSortie: (k) => k.kind === "aa", aaOp: (k) => k.kind === "aa", aaStreak: (k) => k.kind === "aa",
  agSortie: (k) => k.kind === "ag", seadSortie: (k) => k.kind === "ag" && !!k.sead, agOp: (k) => k.kind === "ag", shipOp: (k) => k.kind === "ship",
};
const KILL_ONE = new Set(["aaFar", "aaHigh", "aaLow", "agFar"]);
const SORTIE_REC = new Set(["aaSortie", "agSortie", "seadSortie", "longest", "alt", "mach", "g", "aarSortie", "aarLong", "soft"]);
export function recordInfo(log: FlightLog, id: string, x: RecEntry): RecInfo | null {
  const def = RECORDS.find((d) => d.id === id);
  if (!def || !["aa", "ag", "volo"].includes(def.group)) return null;
  const pack = (kind: RecInfo["kind"], S: LogSortie[], K: LogKill[], extra: Partial<RecInfo> = {}): RecInfo => ({
    kind, ...extra,
    acs: tally(S.map((s) => s.ac)).map(({ k, n }) => ({ ac: k, n })),
    weapons: tally(K.map((k) => k.weapon)).map(({ k, n }) => ({ w: k, n })),
    targets: tally(K.map((k) => k.target)).map(({ k, n }) => ({ t: k, n })),
  });
  if (KILL_ONE.has(id)) {
    const k = log.kills.find((k) => k.p === x.p && k.e === x.e && k.at === x.at); if (!k) return null;
    const ac = killAc(log, k);
    return { kind: "kill", acs: ac ? [{ ac, n: 1 }] : [], weapons: k.weapon ? [{ w: k.weapon, n: 1 }] : [], targets: k.target ? [{ t: k.target, n: 1 }] : [],
      dist: k.dist !== undefined ? r(k.dist / 1852, 1) : undefined, alt: k.tAlt !== undefined ? Math.max(0, Math.round(k.tAlt * 3.28084)) : undefined };
  }
  if (SORTIE_REC.has(id)) {
    const s = log.sorties.find((s) => s.p === x.p && s.e === x.e && s.t0 === x.at); if (!s) return null;
    const f = KILL_KIND[id];
    return pack("sortie", [s], f ? log.kills.filter((k) => f(k) && inSortieOf(s, k)) : []);
  }
  if (id === "sortiesOp") return x.e === undefined ? null : pack("op", log.sorties.filter((s) => s.p === x.p && s.e === x.e && s.end === "landed"), []);
  const f = KILL_KIND[id]; if (!f) return null;
  const K = log.kills.filter((k) => k.p === x.p && f(k) && (id === "aaStreak" ? x.from !== undefined && ord(k) >= x.from && ord(k) <= x.to! : k.e === x.e));
  if (!K.length) return null;
  const S = log.sorties.filter((s) => K.some((k) => inSortieOf(s, k)));
  return pack(id === "aaStreak" ? "streak" : "op", S, K);
}

/** The pilot's own best three of a record (personal list in the record's window). */
export function personalTop(log: FlightLog, id: string, p: number): RecEntry[] {
  const one = (l: FlightLog) => recordTable(l, id).find((x) => x.p === p);
  // Best three different missions: take the best, drop its mission, again.
  const out: RecEntry[] = [];
  let l = log;
  for (let i = 0; i < 3; i++) {
    const b = one(l); if (!b) break;
    out.push(b);
    if (b.e === undefined) break;
    const e = b.e;
    l = { ...l, sorties: l.sorties.filter((s) => s.e !== e), kills: l.kills.filter((k) => k.e !== e), passes: l.passes.filter((x) => x.e !== e), losses: l.losses };
  }
  return out;
}

/** The ranking window Tommy asked for (8/12): the 1st always on top, then who's ahead of you, you, who's behind; nobody twice. */
export function rankWindow<T extends { p: number }>(table: T[], p: number): { pos: number; row: T }[] {
  const i = table.findIndex((x) => x.p === p);
  if (i < 0) return table.slice(0, 3).map((row, k) => ({ pos: k + 1, row }));
  const idx = [...new Set([0, Math.max(0, i - 1), i, Math.min(table.length - 1, i + 1), ...(i === 0 ? [1, 2] : [])])].filter((k) => k < table.length).sort((a, b) => a - b);
  return idx.map((k) => ({ pos: k + 1, row: table[k] }));
}

/** The shooter as the squadron knows them: the member's callsign when matched, else the Tacview name. */
const byName = (log: FlightLog, x: LogLoss) => (x.byId && log.pilots.find((q) => q.id === x.byId)?.name) || x.by || "?";

/** Who shot you down most often (Tommy 8/12: "Chi ti ha abbattuto"); friendly fire in the same list, marked. */
export function nemesis(log: FlightLog, p: number) {
  const m = sumBy(log.losses.filter((x) => x.p === p && x.by), (x) => `${x.ff ? 1 : 0}|${byName(log, x)}`, () => 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => ({ by: k.slice(2), n, ff: k[0] === "1" }));
}

/** Who you shot down (aircraft: the member or pilot when it was a person, else the type); friendly fire marked. */
export function victims(log: FlightLog, p: number) {
  const name = (x: { victim?: string; victimId?: string; target: string }) => (x.victimId && log.pilots.find((q) => q.id === x.victimId)?.name) || x.victim || acName(x.target);
  const rows = [...log.kills.filter((x) => x.p === p && x.kind === "aa").map((x) => ({ k: `0|${name(x)}`, v: x.share })),
    ...log.ff.filter((x) => x.p === p).map((x) => ({ k: `1|${name(x)}`, v: 1 }))];
  const m = sumBy(rows, (x) => x.k, (x) => x.v);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => ({ who: k.slice(2), n: r(n), ff: k[0] === "1" }));
}

/** Top Hook, one per carrier jet with a tailhook (Tommy 8/12/2026): the Harrier lands vertically, so it has none. */
export const TOP_HOOK_AC: { key: string; re: RegExp }[] = [
  { key: "F/A-18", re: /F\/?A-18|FA-18|Hornet/i },
  { key: "F-14", re: /F-14|Tomcat/i },
  { key: "A-4", re: /A-4/i },
];
/** Best grade average on that aircraft with at least `min` traps on it, by pilot index (null = nobody yet).
 *  The rule says what the average is taken on (Tommy 9/12/2026): last N passes or a period. */
export function topHookOn(log: FlightLog, key: string, rule: TopRule = topRule({}, "th")): { p: number; g: number } | null {
  const re = TOP_HOOK_AC.find((x) => x.key === key)?.re;
  if (!re) return null;
  const evs = eventsIn(log, rule);
  let best: { p: number; g: number } | null = null;
  for (const p of new Set(log.passes.map((x) => x.p))) {
    const P = log.passes.filter((x) => x.p === p && re.test(x.ac) && (!evs || evs.has(x.e)));
    const g = gpa(P, lastOf(rule));
    if (g !== null && P.filter((x) => x.result === "trap").length >= rule.min && (!best || g > best.g)) best = { p, g };
  }
  return best;
}
/** The aircraft each pilot is Top Hook on, by pilot id. */
export function topHooks(log: FlightLog, rule: TopRule = topRule({}, "th")): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const { key } of TOP_HOOK_AC) { const t = topHookOn(log, key, rule); const id = t && log.pilots[t.p]?.id; if (id) (out[id] ??= []).push(key); }
  return out;
}
/** Top Landing (Tommy 9/12/2026): as the Top Hook, on runway landings, one per aircraft type of the landing standards. */
export function topLandings(log: FlightLog, rule: TopRule = topRule({}, "tl")): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const evs = eventsIn(log, rule);
  const ls = (log.landings ?? []).filter((x) => !evs || evs.has(x.e));
  for (const std of LANDING_STD) {
    let best: { p: number; g: number } | null = null;
    for (const p of new Set(ls.map((x) => x.p))) {
      const L = ls.filter((x) => x.p === p && std.re.test(x.ac));
      const g = landingAvg(L, lastOf(rule));
      if (g !== null && L.filter((x) => !x.ga).length >= rule.min && (!best || g > best.g)) best = { p, g };
    }
    const id = best && log.pilots[best.p]?.id;
    if (id) (out[id] ??= []).push(std.key);
  }
  return out;
}

/** Position of pilot p (1 = first) among everyone who flew, for one total; 0 when the value is 0. */
export function totalRank(log: FlightLog, p: number, key: "sorties" | "hours" | "aa" | "ag" | "survivability", last = 10): number {
  const ps = [...new Set(log.sorties.map((s) => s.p))];
  const v = (q: number) => totals(log, q, last)[key];
  const mine = v(p);
  return mine > 0 ? ps.filter((q) => v(q) > mine).length + 1 : 0;
}

/** The visual circuit, small enough for the trends: values and levels of each item, the track every ~4 s. */
function circuitTrend(l: RunwayLanding, P: Params, rw: ReturnType<typeof runwayOf>): LogLanding["ci"] {
  const c = rw && readCircuit(l, P, rw); if (!c) return undefined;
  const step = Math.max(1, Math.round(c.pts.length / 60));
  const rel = (q?: { t: number }) => (q ? Math.round((q.t - c.td.t) * 10) / 10 : undefined);
  const mk: Record<string, number> = {}; for (const [k, q] of [["brk", c.brk], ["abeam", c.abeam], ["perch", c.perch], ["roll", c.roll]] as const) { const v = rel(q); if (v !== undefined) mk[k] = v; }
  return { f: c.fam, ...(c.nobreak ? { nb: true } : {}), v: Object.fromEntries(c.items.map((x) => [x.k, x.v])), l: Object.fromEntries(c.items.map((x) => [x.k, x.level])),
    pts: c.pts.filter((_, i) => i % step === 0 || i === c.pts.length - 1).map((q) => [Math.round(q.a), Math.round(-q.c), Math.round(q.h), Math.round((q.t - c.td.t) * 10) / 10]), mk };
}

/** Case I pattern from the break and Case III straight-in, small enough for the trends. */
function passTrend(x: Pass, angled: number): Pick<LogPass, "trk" | "pk" | "c3"> {
  const out: Pick<LogPass, "trk" | "pk" | "c3"> = {};
  if (x.case === 1 && x.track?.length && x.talt?.length && x.pidx?.break !== undefined) {
    const i0 = x.pidx.break, n = x.track.length, step = Math.max(1, Math.round((n - i0) / 50));
    const keys = new Set(Object.values(x.pidx).filter((v): v is number => v !== undefined));
    const idx: number[] = []; for (let i = i0; i < n; i++) if ((i - i0) % step === 0 || keys.has(i) || i === n - 1) idx.push(i);
    out.trk = idx.map((i) => { const [sx, sy] = toShip(x.track[i], angled); return [Math.round(sy), -Math.round(sx), x.talt![i] ?? 0]; });   // on the ship's course (Tommy 16/12)
    out.pk = Object.fromEntries(Object.entries(x.pidx).flatMap(([k, v]) => { if (v === undefined) return []; const j = idx.findIndex((i) => i >= v); return j < 0 ? (k === "groove" ? [[k, idx.length - 1]] : []) : [[k, j]]; }));
  }
  if (x.case === 3 && x.far?.length) {
    const ps = [...x.far, ...(x.pre ?? []), ...(x.prof ?? [])];
    let k = ps.length - 1; while (k > 0 && ps[k - 1][0] < ps[k][0]) k--;   // the straight-in: after the last turn of the holding
    const a = ps.slice(k), out3: [number, number, number][] = [];
    let last = Infinity; for (const [y, z, s] of a) { const nm = -y / 1852; if (last - nm >= 0.25 || nm < 0.05) { out3.push([Math.round(nm * 100) / 100, Math.round(z), Math.round(s)]); last = nm; } }
    if (out3.length > 3) out.c3 = out3;
  }
  return out;
}
