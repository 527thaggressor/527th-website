import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAcmi } from "./acmi.ts";
import { analyzeAcmi, merge, lsoComment, lsoTranslate, aoaDev, tols } from "./tacstats.ts";
import { withDefaults } from "./stats-params.ts";

// A made-up mission written the way DCS writes it: positions in metres turned into lon/lat
// around the reference point, one frame per second (0.5 s near the carrier).
const LAT0 = 26, COS = Math.cos((LAT0 * Math.PI) / 180);
const ll = (x: number, y: number, z: number) => `${(x / (111320 * COS)).toFixed(7)}|${(y / 111320).toFixed(7)}|${z.toFixed(1)}`;
type Track = (t: number) => [number, number, number] | null;
type O = { id: string; props: string; track: Track; t0: number; t1: number; dead?: boolean; step?: number; extra?: (t: number) => string };

function acmi(objs: O[], events: [number, string][], end: number) {
  const lines = ["FileType=text/acmi/tacview", "FileVersion=2.2", `0,ReferenceTime=2026-12-02T20:00:00Z,ReferenceLongitude=56,ReferenceLatitude=${LAT0},Title=Test`];
  const born = new Set<string>(), gone = new Set<string>();
  for (let t = 0; t <= end; t = Math.round((t + 0.5) * 10) / 10) {
    const out: string[] = [];
    for (const o of objs) {
      if (t < o.t0 || gone.has(o.id)) continue;
      if (t > o.t1) { out.push(`-${o.id}`); gone.add(o.id); continue; }
      const step = o.step ?? 1;
      if (born.has(o.id) && Math.abs(t / step - Math.round(t / step)) > 1e-6) continue;
      const p = o.track(t); if (!p) continue;
      out.push(`${o.id},T=${ll(...p)}${born.has(o.id) ? "" : "," + o.props}${o.extra ? o.extra(t) : ""}`);
      born.add(o.id);
    }
    for (const [et, e] of events) if (Math.abs(et - t) < 0.01) out.push(`0,Event=${e}`);
    if (out.length) lines.push(`#${t}`, ...out);
  }
  return lines.join("\n");
}
const lin = (a: [number, number, number], b: [number, number, number], t0: number, t1: number): Track => (t) => { const f = Math.max(0, Math.min(1, (t - t0) / (t1 - t0))); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
const path = (...legs: [number, Track][]): Track => (t) => { for (const [until, tr] of legs) if (t <= until) return tr(t); return legs[legs.length - 1][1](t); };

function mission() {
  // ienatom (F-16C): takes off at 10, climbs east, refuels 400–520, shoots a MiG (AI) at 600, bombs a SA-11 at 800, lands at 1400.
  const viper = path(
    [10, () => [0, 0, 10]],
    [60, lin([0, 0, 10], [0, 6000, 1500], 10, 60)],
    [400, lin([0, 6000, 1500], [0, 6000 + 340 * 200 * 0.68, 7000], 60, 400)],
    [520, (t) => { const k = viper2(t); return [k[0], k[1] - 25, k[2] - 6]; }],
    [900, lin([0, 6000 + 340 * 200 * 0.68 + 120 * 200, 7000], [0, 160000, 6000], 520, 900)],
    [1300, lin([0, 160000, 6000], [0, 3000, 300], 900, 1300)],
    [1400, (t) => { const f = (t - 1300) / 100; return [0, 3000 - 3000 * f, Math.max(10, 300 - 290 * Math.min(1, f * 1.05))]; }],
  );
  // The tanker flies north at 200 m/s; ienatom sits 25 m behind it.
  const k0 = 6000 + 340 * 200 * 0.68;
  function viper2(t: number): [number, number, number] { return [0, k0 + (t - 400) * 200, 7006]; }
  const tanker = (t: number): [number, number, number] => [0, k0 + (t - 400) * 200, 7006];
  // MiG-29 (AI) flying south towards ienatom; killed at 640 by an AIM-120 fired at 600.
  const mig = lin([0, 200000, 7000], [0, 200000 - 300 * 640, 7000], 0, 640);
  const amraam = (t: number): [number, number, number] => { const s = viper(600)!, e = mig(640)!; const f = (t - 600) / 40; return [s[0] + (e[0] - s[0]) * f, s[1] + (e[1] - s[1]) * f, s[2] + (e[2] - s[2]) * f]; };
  // Second MiG shot by ienatom and Spin together (shared kill).
  const mig2 = lin([3000, 150000, 6000], [3000, 150000 - 300 * 720, 6000], 0, 720);
  const m2a = (t: number): [number, number, number] => { const s = viper(690)!, e = mig2(720)!; const f = (t - 690) / 30; return [s[0] + (e[0] - s[0]) * f, s[1] + (e[1] - s[1]) * f, s[2] + (e[2] - s[2]) * f]; };
  const spin = lin([6000, 60000, 6000], [6000, 60000 + 250 * 900, 6000], 0, 900);
  const m2b = (t: number): [number, number, number] => { const s = spin(695)!, e = mig2(720)!; const f = (t - 695) / 25; return [s[0] + (e[0] - s[0]) * f, s[1] + (e[1] - s[1]) * f, s[2] + (e[2] - s[2]) * f]; };
  // SA-11 on the ground, killed at 830 by a GBU dropped at 800.
  const sam: Track = () => [0, 190000, 30];
  const gbu = (t: number): [number, number, number] => { const s = viper(800)!; const f = (t - 800) / 30; return [s[0], s[1] + (190000 - s[1]) * f, s[2] + (30 - s[2]) * f]; };
  // Parro (Su-27, human, red) shot down by ienatom at 760, ejects.
  const flanker = lin([-2000, 175000, 8000], [-2000, 175000 - 280 * 760, 8000], 0, 760);
  const m3 = (t: number): [number, number, number] => { const s = viper(740)!, e = flanker(760)!; const f = (t - 740) / 20; return [s[0] + (e[0] - s[0]) * f, s[1] + (e[1] - s[1]) * f, s[2] + (e[2] - s[2]) * f]; };
  // Ned (F/A-18C) traps on the carrier, ship heading north at 10 m/s; final course = heading − 9,7°
  // (the landing line crosses the ramp 9 m to starboard; a parked jet sits at 22 m).
  const shipPos = (t: number): [number, number, number] => [50000, 20000 + 10 * t, 0];
  const crs = (-9.7 * Math.PI) / 180;
  const ned = (t: number): [number, number, number] => {
    // 2000 m behind the ramp at 1300, on a 3.5° glideslope at 70 m/s relative to the ship, touches down at ~1328.6, stops in 2 s.
    const s = shipPos(t);
    const ramp = [s[0] + 9, s[1] - 160];
    const touch = 80;   // the wheels come within 5 ft of the deck ~25 m before: read as ~55 m
    const d = Math.max(-2000 + 70 * (t - 1300), -2000);   // along the final course, from the ramp
    const along = t < 1300 + (2000 + touch) / 70 ? d : touch + Math.min(30, (t - 1300 - (2000 + touch) / 70) * 15);
    const run = touch - Math.min(along, touch);
    const z = 22 + Math.tan((3.5 * Math.PI) / 180) * run;
    return [ramp[0] + Math.sin(crs) * along, ramp[1] + Math.cos(crs) * along, along >= touch ? 22 : z];
  };
  const chute = lin([-2000, 175000 - 280 * 760, 7900], [-2000, 175000 - 280 * 760, 500], 762, 900);
  const objs: O[] = [
    { id: "101", props: "Type=Air+FixedWing,Name=F-16C_50,Pilot=141 | ienatom,Group=Viper 1,Color=Blue,Coalition=Allies", track: viper, t0: 0, t1: 1450 },
    { id: "102", props: "Type=Air+FixedWing,Name=KC-135,Pilot=Texaco11,Group=Texaco,Color=Blue,Coalition=Allies", track: tanker, t0: 380, t1: 560 },
    { id: "201", props: "Type=Air+FixedWing,Name=MiG-29A,Pilot=Uzi11,Group=Uzi,Color=Red,Coalition=Enemies", track: mig, t0: 0, t1: 640, dead: true },
    { id: "202", props: "Type=Air+FixedWing,Name=MiG-29A,Pilot=Uzi12,Group=Uzi,Color=Red,Coalition=Enemies", track: mig2, t0: 0, t1: 720, dead: true },
    { id: "203", props: "Type=Air+FixedWing,Name=Su-27,Pilot=Parro,Group=Flanker,Color=Red,Coalition=Enemies", track: flanker, t0: 0, t1: 760, dead: true },
    { id: "103", props: "Type=Air+FixedWing,Name=FA-18C_hornet,Pilot=Spin,Group=Hornet,Color=Blue,Coalition=Allies", track: spin, t0: 0, t1: 900 },
    { id: "301", props: "Type=Ground+AntiAircraft,Name=SA-11 Buk LN 9A310M1,Color=Red,Coalition=Enemies", track: sam, t0: 0, t1: 830, dead: true },
    { id: "401", props: "Type=Weapon+Missile,Name=AIM-120C,Color=Blue", track: amraam, t0: 600, t1: 640 },
    { id: "402", props: "Type=Weapon+Missile,Name=AIM-120C,Color=Blue", track: m2a, t0: 690, t1: 720 },
    { id: "403", props: "Type=Weapon+Missile,Name=AIM-9X,Color=Blue", track: m2b, t0: 695, t1: 720 },
    { id: "404", props: "Type=Weapon+Bomb,Name=GBU-12,Color=Blue", track: gbu, t0: 800, t1: 830 },
    { id: "405", props: "Type=Weapon+Missile,Name=AIM-120C,Color=Blue", track: m3, t0: 740, t1: 760 },
    { id: "406", props: "Type=Weapon+Missile,Name=AIM-120C,Color=Blue", track: (t) => { const s = viper(850)!; return [s[0], s[1] + (t - 850) * 900, s[2]]; }, t0: 850, t1: 900 },
    { id: "501", props: "Type=Sea+Watercraft+AircraftCarrier,Name=CVN-74 John C. Stennis,Color=Blue,Coalition=Allies", track: shipPos, t0: 0, t1: 1450},
    { id: "104", props: "Type=Air+FixedWing,Name=FA-18C_hornet,Pilot=Ned,Group=Hornet 2,Color=Blue,Coalition=Allies", track: ned, t0: 1290, t1: 1340, step: 0.5 },
    { id: "601", props: "Type=Ground+Light+Human+Air+Parachutist,Name=Pilot,Color=Red", track: chute, t0: 762, t1: 900 },
  ];
  const events: [number, string][] = [[10, "TakenOff|101|Taken off from Al Dhafra"], [1400, "Landed|101|Landed at Al Dhafra"], [640, "Destroyed|201|"], [720, "Destroyed|202|"], [760, "Destroyed|203|"], [830, "Destroyed|301|"]];
  return acmi(objs, events, 1450);
}

const TEXT = mission();
export const _TEXT = TEXT;

test("parses objects, positions and events", () => {
  const a = parseAcmi(TEXT);
  assert.equal(a.ref, "2026-12-02T20:00:00Z");
  assert.equal(a.objects.get("101")?.pilot, "141 | ienatom");
  assert.equal(a.objects.get("401")?.kind, "weapon");
  assert.equal(a.objects.get("501")?.kind, "ship");
  assert.ok(a.objects.get("201")?.destroyed);
  assert.ok(a.events.some((e) => e.type === "TakenOff" && e.ids[0] === "101"));
});

test("kills A/A, shared kill 1/2, ground target with SEAD, losses and ejection", () => {
  const s = analyzeAcmi(parseAcmi(TEXT), "test.acmi");
  const ie = s.moments.filter((m) => m.pilot === "141 | ienatom");
  const aa = ie.filter((m) => m.kind === "aa");
  assert.equal(aa.length, 3, JSON.stringify(aa));
  const shared = aa.find((m) => m.with);
  assert.equal(shared?.share, 0.5);
  assert.deepEqual(shared?.with?.sort(), ["141 | ienatom", "Spin"]);
  assert.equal(s.moments.find((m) => m.pilot === "Spin" && m.kind === "aa")?.share, 0.5);
  const ag = ie.find((m) => m.kind === "ag");
  assert.ok(ag?.sead);
  assert.equal(ag?.weapon, "GBU-12");
  const loss = s.moments.find((m) => m.kind === "loss" && m.pilot === "Parro");
  assert.equal(loss?.byPilot, "141 | ienatom");
  assert.ok(s.moments.some((m) => m.kind === "eject" && m.pilot === "Parro"));
  assert.equal(s.sorties.find((x) => x.pilot === "Parro")?.end, "ejected");
});

test("sorties: take-off to landing, survivability, flight time, max values", () => {
  const s = analyzeAcmi(parseAcmi(TEXT), "test.acmi");
  const v = s.sorties.filter((x) => x.pilot === "141 | ienatom");
  assert.equal(v.length, 1);
  assert.equal(v[0].end, "landed");
  assert.equal(v[0].dur, 1390);
  assert.ok(v[0].maxAlt >= 6999);
  assert.ok(v[0].land && v[0].land.fpm < 0, JSON.stringify(v[0].land));
  assert.equal(v[0].land?.carrier, false);
});

test("A/A launches with distance, aspect and speeds; a miss counts as a launch", () => {
  const s = analyzeAcmi(parseAcmi(TEXT), "test.acmi");
  const l = s.launches.filter((x) => x.pilot === "141 | ienatom" && x.aa);
  assert.equal(l.length, 4);
  const first = l[0];
  assert.equal(first.hit, true);
  assert.equal(first.target, "MiG-29A");
  assert.ok(first.dist! > 10000);
  assert.ok(first.aspect! > 170, String(first.aspect));   // nose on
  assert.equal(l.filter((x) => !x.hit).length, 1);
  assert.ok(s.launches.some((x) => x.weapon === "GBU-12" && !x.aa && x.hit));
});

test("refuelling: one session with contact, counted once", () => {
  const s = analyzeAcmi(parseAcmi(TEXT), "test.acmi");
  const r = s.sorties.find((x) => x.pilot === "141 | ienatom")!.refuels;
  assert.equal(r.length, 1, JSON.stringify(r));
  assert.equal(r[0].tanker, "KC-135");
  assert.ok(r[0].contact >= 100);
});

test("carrier pass: trap, wire, grade on a clean glideslope", () => {
  const s = analyzeAcmi(parseAcmi(TEXT), "test.acmi");
  const p = s.passes.find((x) => x.pilot === "Ned");
  assert.ok(p, JSON.stringify(s.passes));
  assert.equal(p!.result, "trap");
  assert.ok(["_OK_", "OK", "(OK)"].includes(p!.grade), p!.grade + " " + JSON.stringify(p!.pts));
  assert.ok(p!.wire && p!.wire >= 2 && p!.wire <= 3, String(p!.wire));
  assert.ok(p!.prof.length > 10);
});

test("merging two Tacviews of the same mission never counts an event twice", () => {
  const a = analyzeAcmi(parseAcmi(TEXT), "a.acmi");
  const b = analyzeAcmi(parseAcmi(TEXT), "b.acmi");
  const m = merge(a, b);
  assert.equal(m.moments.length, a.moments.length);
  assert.equal(m.sorties.length, a.sorties.length);
  assert.equal(m.files.length, 2);
});

test("LSO shorthand and its translation", () => {
  const T = tols(withDefaults());
  const c = lsoComment({ X: { gs: 0.9, lu: 0 }, IM: { gs: 0, lu: 2 }, IC: { gs: -0.1, lu: -3.2 } }, "trap", T);
  assert.equal(c, "(HI)X LURIM _LUL_IC");
  assert.equal(lsoTranslate(c, "it"), "un po' alto all'inizio, allineato a destra a metà, molto allineato a sinistra vicino");
});

test("AoA in the groove: fast and slow against the aircraft's on-speed window (12/12)", () => {
  const w: [number, number] = [7.4, 8.8];
  const T = tols(withDefaults());
  // Tommy's pass of 19/12, graded F X by DCS: 6.5° at the start is "fast", 7.1° in the middle is nothing.
  assert.equal(aoaDev(8.1, w, T), 0); assert.equal(aoaDev(7.1, w, T), 0); assert.equal(aoaDev(6.5, w, T), 2); assert.equal(aoaDev(9.4, w, T), 1); assert.equal(aoaDev(5.5, w, T), 3); assert.equal(aoaDev(undefined, w, T), 0);
  assert.equal(lsoComment({ X: { gs: 0, lu: 0, aoa: 6.5 }, IM: { gs: 0, lu: 0, aoa: 7.1 } }, "trap", T, w), "FX");
  assert.equal(lsoComment({ X: { gs: 0, lu: 0, aoa: 9.4 } }, "trap", T), "");
});

test("Landing grade: perfect, off the runway, a big bounce", async () => {
  const { gradeLanding } = await import("./landing.ts");
  const { withDefaults } = await import("./stats-params.ts");
  const P = withDefaults({});
  const base = { at: 0, fpm: -250, g: 1, gEst: true, carrier: false, aoa: 12, pitch: 10, drift: 1, rw: { ab: "X", name: "31", len: 3000, wid: 45, along: 420, cross: 1, aim: 400 } };
  const ok = gradeLanding(base, "F-16C", P);
  assert.equal(ok.pts, 5); assert.ok(ok.star);
  assert.equal(gradeLanding({ ...base, rw: { ...base.rw, along: -20 } }, "F-16C", P).pts, 1);
  const b = gradeLanding({ ...base, bounce: { h: 1.5, s: 2 } }, "F-16C", P);
  assert.equal(b.pts, 4); assert.ok(b.big && !b.star);
  const long = gradeLanding({ ...base, rw: { ...base.rw, along: 1400 } }, "F-16C", P);
  assert.ok(long.long); assert.equal(long.pts, 4);
});

test("Helicopter landing grade: hover, slide and its arrow (Tommy 11/12)", async () => {
  const { gradeLanding } = await import("./landing.ts");
  const { slideDir, slideLevel } = await import("./heli.ts");
  const { withDefaults } = await import("./stats-params.ts");
  const P = withDefaults({});
  const hov = { s: 6, hdg: 3, pts: Array.from({ length: 20 }, (_, i): [number, number, number, number] => [i * 0.3, 4 + Math.sin(i) * 1, Math.sin(i / 3) * 1, 0.5]) };
  const base = { at: 0, fpm: -60, g: 1.05, gEst: true, carrier: false, pitch: 2, hl: { kind: "hover" as const, sl: [0.5, 0.3] as [number, number], roll: 1, hov } };
  const ok = gradeLanding(base, "UH-1H", P);
  assert.equal(ok.pts, 5); assert.ok(ok.star);
  assert.ok(ok.items.every((x) => !["point", "cl", "gs", "loc", "aoa", "drift"].includes(x.k)));
  const left = { ...base.hl, sl: [0.5, -3] as [number, number] };
  const g = gradeLanding({ ...base, hl: left }, "UH-1H", P);
  assert.equal(g.pts, 5); assert.equal(slideLevel(left, P), 1); assert.equal(slideDir(left.sl), 6);
  assert.equal(slideDir([-2, 0]), 4); assert.equal(slideDir([2, 2]), 1);
  // Forward 12 kt is fine without a hover (running landing), well out from a hover.
  assert.equal(slideLevel({ kind: "run", sl: [12, 0], roll: 0 }, P), 0);
  assert.equal(slideLevel({ kind: "hover", sl: [12, 0], roll: 0 }, P), 2);
  // Hard: 400 ft/min is well out of the 100 ft/min window.
  assert.equal(gradeLanding({ ...base, fpm: -400 }, "UH-1H", P).items.find((x) => x.k === "rate")?.level, 2);
});

test("aircraft of a pilot who changed slot: the one flown, not the first one (Day 6, 17/12)", () => {
  // Tommy sits in an F/A-18C for 20 s, leaves the slot and flies the mission in the UH-60L mod.
  const txt = acmi([
    { id: "201", props: "Type=Air+FixedWing,Name=FA-18C_hornet,Pilot=ienatom,Color=Blue,Coalition=Enemies", track: () => [0, 0, 10], t0: 0, t1: 20 },
    { id: "202", props: "Type=Air+Rotorcraft,Name=UH-60L,Pilot=ienatom,Color=Blue,Coalition=Enemies",
      track: path([40, () => [500, 0, 10]], [400, lin([500, 0, 10], [500, 20000, 300], 40, 400)], [600, () => [500, 20000, 300]]), t0: 30, t1: 600 },
  ], [], 600);
  const st = analyzeAcmi(parseAcmi(txt), "day6.acmi");
  assert.equal(st.pilots.ienatom.ac, "UH-60L");
});

test("a missile launched from the ground next to a parked helicopter is not the helicopter's (Day 6, 17/12)", () => {
  const txt = acmi([
    { id: "301", props: "Type=Air+Rotorcraft,Name=UH-60L,Pilot=ienatom,Color=Blue,Coalition=Enemies", track: () => [0, 0, 3], t0: 0, t1: 120 },
    { id: "302", props: "Type=Ground+Vehicle,Name=NASAMS_LN_C,Color=Blue,Coalition=Enemies", track: () => [40, 0, 2], t0: 0, t1: 120 },
    { id: "303", props: "Type=Weapon+Missile,Name=AIM_120C,Color=Blue,Coalition=Enemies", track: lin([45, 0, 4], [45, 20000, 3000], 60, 100), t0: 60, t1: 100 },
  ], [], 120);
  const st = analyzeAcmi(parseAcmi(txt), "day6.acmi");
  assert.equal(st.launches.length, 0);
});

test("helicopter: a slow flight (under 23 kt) is a sortie; a short move into a field is not (Day 6, 17/12)", () => {
  const fly = (dur: number) => {
    const tr: Track = (t) => (t < 100 ? [0, 0, 3] : t > 100 + dur ? [dur * 5, 0, 3] : [(t - 100) * 5, 0, 3 + 27 * Math.sin(((t - 100) / dur) * Math.PI)]);
    const txt = acmi([{ id: "401", props: "Type=Air+Rotorcraft,Name=UH-60L,Pilot=ienatom,Color=Blue,Coalition=Enemies", track: tr, t0: 0, t1: dur + 240,
      extra: (t) => `,AGL=${tr(t)![2].toFixed(2)}` }], [], dur + 240);
    return analyzeAcmi(parseAcmi(txt), "hop.acmi").sorties;
  };
  const long = fly(240);
  assert.equal(long.length, 1);
  assert.equal(long[0].end, "landed");
  assert.equal(fly(60).length, 0);
});

test("groove time marks (CV Ops p.86)", async () => {
  const { grooveMark } = await import("./tacstats.ts");
  assert.equal(grooveMark(10), "NESA"); assert.equal(grooveMark(13), "(NESA)"); assert.equal(grooveMark(16), "");
  assert.equal(grooveMark(20), "(LIG)"); assert.equal(grooveMark(27), "LIG"); assert.equal(grooveMark(27, 3), "");
  assert.equal(lsoTranslate("(LIG)", "it"), "un po' troppo lungo nel groove");
});
