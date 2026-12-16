import { test } from "node:test";
import assert from "node:assert/strict";
import { readPlays, pickPlay, subsetOf, dcsPeople, playKey, type DcsDoc } from "./dcsstats.ts";
import { mergeDcs, carryEdits, dcsGrade } from "./dcs-merge.ts";
import type { MissionStats } from "./tacstats.ts";

const U1 = "a91f00000000000000000000000003c2", U2 = "5d2000000000000000000000000e81a", U3 = "f4e2000000000000000000000000a09b";
// A file like the one HookScript 0.7.2 writes (sections and camelCase keys from the headers).
const doc: DcsDoc = {
  meta: { statsName: "Silent Strait 2026", lastSequence: "S010 R01", theatre: "PersianGulf", hookVersion: "0.7.2", workbook: { plays: ["S009", "S010", "S010 R01"], definitive: { "10": "S010" } } },
  campaign: [{ sequence: "S009", campaign: "YES", missionDate: "2026-12-02", startUtc: "2026-12-02 20:00:00" }, { sequence: "S010", campaign: "YES", missionDate: "2026-12-16", startUtc: "2026-12-16 20:00:00" }, { sequence: "S010 R01", campaign: "NO", missionDate: "2026-12-16", startUtc: "2026-12-16 22:00:00" }],
  sorties: [
    { sequence: "S009", sortieId: "1", player: "ienatom", ucid: U1, role: "PILOT", aircraft: "FA-18C_hornet", coalition: "BLUE", takeoffUtc: "2026-12-02 20:05:00", takeoffPlace: "CVN-73", flightSeconds: 3600, siteEnd: "landed", missionSeconds: 300 },
    { sequence: "S010", sortieId: "7", player: "ienatom", observedName: "141 | iena er beduino", ucid: U1, role: "PILOT", aircraft: "FA-18C_hornet", coalition: "BLUE", takeoffUtc: "2026-12-16 20:05:30", takeoff: "20:05:30", takeoffPlace: "CVN-73", flightSeconds: 6000, siteEnd: "landed", maxAltFt: 32000, maxMach: 1.2, missionSeconds: 330 },
    { sequence: "S010", sortieId: "8", player: "Freccia", ucid: U2, role: "PILOT", aircraft: "F-14B", coalition: "BLUE", takeoffUtc: "2026-12-16 20:06:30", takeoff: "20:06:30", takeoffPlace: "CVN-73", flightSeconds: 5000, siteEnd: "ejected", lostTo: "SA-11 Buk LN 9A310M1", lostToWeapon: "SA9M38M1", lostToControl: "AI", missionSeconds: 390 },
    { sequence: "S010", sortieId: "8", player: "Spin", ucid: "0e3a00000000000000000000000077d1", role: "RIO", aircraft: "F-14B", coalition: "BLUE", takeoffUtc: "2026-12-16 20:06:30", flightSeconds: 5000, siteEnd: "ejected", missionSeconds: 390 },
    { sequence: "S010", sortieId: "9", player: "Pilot #003", ucid: U3, role: "PILOT", aircraft: "F-16C_50", coalition: "BLUE", takeoffUtc: "2026-12-16 20:10:00", takeoff: "20:10:00", takeoffPlace: "Al Dhafra", flightSeconds: 3000, siteEnd: "landed", missionSeconds: 600 },
  ],
  kills: [
    // Same kill as the Tacview, clock 30 s ahead (the DCS server's clock).
    { sequence: "S010", killId: "k1", sortieId: "7", utc: "2026-12-16 20:34:42", missionSeconds: 2082, player: "ienatom", ucid: U1, aircraft: "FA-18C_hornet", weapon: "AIM_120C", weaponSource: "DCS", kind: "aa", victimType: "MiG-29A", victimClass: "AIRCRAFT", killerControl: "PLAYER", share: 1, rangeNm: 18.4 },
    // A static: not in the Tacview at all.
    { sequence: "S010", killId: "k2", sortieId: "7", utc: "2026-12-16 20:50:30", missionSeconds: 3030, player: "ienatom", ucid: U1, aircraft: "FA-18C_hornet", weapon: "GBU_38", weaponSource: "impact", kind: "static", victimType: "Hangar A", victimClass: "STATIC", killerControl: "PLAYER", share: 1 },
    // Doubt: the Tacview says T-72B, DCS BMP-2, same bomb, 26 s apart.
    { sequence: "S010", killId: "k3", sortieId: "7", utc: "2026-12-16 20:52:31", missionSeconds: 3151, player: "ienatom", ucid: U1, aircraft: "FA-18C_hornet", weapon: "GBU_38", weaponSource: "estimated", kind: "ag", victimType: "BMP-2", victimClass: "VEHICLE", killerControl: "PLAYER", share: 1 },
    { sequence: "S010 R01", killId: "k1", sortieId: "1", utc: "2026-12-16 22:20:00", player: "ienatom", ucid: U1, weapon: "AIM_9X", kind: "aa", victimType: "Su-25T", killerControl: "PLAYER" },
  ],
  shots: [{ sequence: "S010", shotId: "s1", sortieId: "7", utc: "2026-12-16 20:34:10", missionSeconds: 2050, player: "ienatom", ucid: U1, aircraft: "FA-18C_hornet", weapon: "AIM_120C", category: "MISSILE", target: "MiG-29A", rangeNm: 22, result: "KILL" }],
  landings: [{ sequence: "S010", landingId: "l1", sortieId: "7", utc: "2026-12-16 21:45:30", missionSeconds: 6330, player: "ienatom", ucid: U1, aircraft: "FA-18C_hornet", place: "CVN-73", placeKind: "CARRIER", result: "TRAP", night: "NO", lsoGrade: "OK", wire: 3, lsoComment: "LSO: GRADE:OK  : WIRE# 3" }],
  refuelling: [
    { sequence: "S010", refuelId: "r1", sortieId: "7", utc: "2026-12-16 21:00:30", missionSeconds: 3330, player: "ienatom", ucid: U1, tankerType: "KC-135", seconds: 60, fuelKg: 1000 },
    { sequence: "S010", refuelId: "r2", sortieId: "7", utc: "2026-12-16 21:02:30", missionSeconds: 3450, player: "ienatom", ucid: U1, tankerType: "KC-135", seconds: 90, fuelKg: 1840 },
  ],
  presence: [{ sequence: "S010", player: "Ned", ucid: "9c1100000000000000000000004b0e", joinedUtc: "2026-12-16 19:55:00", leftUtc: "2026-12-16 21:00:00", connectedSeconds: 3900 }],
  pilotNames: [{ ucid: U1, username: "ienatom", firstName: "ienatom", alias1: "141 | iena er beduino", alias2: "ienatom" }, { ucid: "zzz", username: "other" }],
  pilotsPerSequence: [],
};
const E = Date.UTC(2026, 11, 16, 20, 0, 0);
// The Tacview of S010 (clock 30 s behind DCS).
const tac: MissionStats = { v: 1, files: [{ name: "Tacview-S010.zip.acmi", ref: "x", dur: 7000 }], start: E, pilots: { "141 | iena": { ac: "FA-18C_hornet", coal: "blue" }, Freccia: { ac: "F-14B", coal: "blue" }, Albe: { ac: "F-16C_50", coal: "blue" } },
  sorties: [
    { id: "s:a", pilot: "141 | iena", ac: "FA-18C_hornet", coal: "blue", t0: E + 300_000, t1: E + 6_300_000, dur: 6000, air: false, end: "landed", maxAlt: 9800, maxMach: 1.21, maxG: 6.5, gEst: true, refuels: [] },
    { id: "s:b", pilot: "Freccia", ac: "F-14B", coal: "blue", t0: E + 360_000, t1: E + 5_360_000, dur: 5000, air: false, end: "lost", maxAlt: 9000, maxMach: 1.1, maxG: 5, gEst: true, refuels: [] },
    { id: "s:c", pilot: "Albe", ac: "F-16C_50", coal: "blue", t0: E + 420_000, t1: E + 3_400_000, dur: 2980, air: false, end: "landed", maxAlt: 8000, maxMach: 1, maxG: 7, gEst: true, refuels: [] },
  ],
  moments: [
    { id: "aa:1", at: E + 2_052_000, kind: "aa", pilot: "141 | iena", ac: "FA-18C_hornet", target: "MiG-29A", weapon: "AIM_120C" },
    { id: "ag:2", at: E + 3_095_000, kind: "ag", pilot: "141 | iena", ac: "FA-18C_hornet", target: "T-72B", weapon: "GBU_38" },
    { id: "aa:3", at: E + 4_000_000, kind: "aa", pilot: "141 | iena", ac: "FA-18C_hornet", target: "Su-25T", weapon: "AIM_9X" },
    { id: "loss:4", at: E + 5_360_000, kind: "loss", pilot: "Freccia", ac: "F-14B" },
  ],
  launches: [{ id: "l:1", at: E + 2_020_500, pilot: "141 | iena", ac: "FA-18C_hornet", weapon: "AIM_120C", aa: true, hit: false, dist: 41_000, aspect: 20 }],
  passes: [{ id: "p:1", at: E + 6_300_000, pilot: "141 | iena", ac: "FA-18C_hornet", ship: "CVN-73", case: 1, night: false, result: "trap", grade: "(OK)", wire: 2, auto: true, comment: "", pts: {}, pattern: {}, track: [[0, 0]], prof: [] }],
};
const members: Record<string, string> = { "141 | iena": "ID1", Freccia: "ID2", Albe: "ID5" };
const ucids: Record<string, string> = { [U1]: "ID1", [U2]: "ID2", "0e3a00000000000000000000000077d1": "ID3" };
const who = { tac: (n: string) => members[n] ?? "", ucid: (u: string) => ucids[u] ?? "" };
const stamp = { by: "ienatom", at: "2026-12-17T10:00:00Z" };

test("plays: every sequence, the event's day proposes the campaign one", () => {
  const ps = readPlays(doc);
  assert.deepEqual(ps.map((p) => p.seq), ["S010 R01", "S010", "S009"]);
  assert.equal(pickPlay(ps, "2026-12-16T20:00:00Z")?.seq, "S010");
  assert.equal(pickPlay(ps, "2026-12-02T20:00:00Z")?.seq, "S009");
  const s10 = ps.find((p) => p.seq === "S010")!;
  assert.equal(s10.sorties, 3);
  assert.equal(s10.kills, 3);
  assert.ok(s10.campaign && s10.definitive);
  assert.deepEqual(playKey("S010a R02"), [10, "A", 2]);
});

test("subset: only the sequence, the names of those in it", () => {
  const s = subsetOf(doc, "S010", { name: "x_Stats.json", size: 700_000 });
  assert.equal(s.sorties.length, 4);
  assert.equal(s.kills.length, 3);
  assert.equal(s.names.length, 1);
  assert.equal(s.sorties[0].name, "141 | iena er beduino");
  assert.equal(s.kills[1].kind, "static");
  assert.ok(JSON.stringify(s).length < 6000);
  const people = dcsPeople(s);
  assert.equal(people.find((p) => p.ucid === U1)!.names.includes("ienatom"), true);
  assert.equal(people.at(-1)!.flew, false);
});

test("merge: clocks lined up, sure matches merged, doubts asked, statics kept", () => {
  const s = subsetOf(doc, "S010", { name: "x_Stats.json", size: 700_000 });
  const { stats, people, crew } = mergeDcs(tac, s, who, {}, stamp);
  assert.equal(stats.dcs!.offset, 30);
  // Sorties: ienatom and Freccia matched (DCS end wins), Pilot #003 asked (Albe is near), then on its own.
  const fr = stats.sorties.find((x) => x.pilot === "Freccia")!;
  assert.equal(fr.end, "ejected"); assert.equal(fr.src, "both"); assert.equal(fr.maxG, 5);
  const ie = stats.sorties.find((x) => x.id === "s:a")!;
  assert.equal(ie.refuels.length, 1); assert.equal(ie.refuels[0].hooks, 2); assert.equal(ie.refuels[0].fuel, 2840);
  assert.deepEqual(crew, { Freccia: ["ID3"] });
  const rs = stats.review!;
  const so = rs.find((r) => r.kind === "sortie")!;
  assert.equal(so.def, "none"); assert.equal(so.opts[0].v, "s:c");
  assert.equal(stats.sorties.filter((x) => x.src === "dcs").length, 1);
  // Kills: MiG merged at once (DCS data), BMP-2/T-72B asked (default: the same → T-72B hidden), Su-25T only in the Tacview → asked, hidden.
  const k = stats.moments.filter((m) => m.kind === "aa" || m.kind === "ag");
  assert.ok(!k.some((m) => m.id === "aa:1"));
  assert.equal(k.find((m) => m.target === "MiG-29A")!.src, "both");
  assert.equal(k.find((m) => m.target === "Hangar A")!.cls, "static");
  assert.equal(k.find((m) => m.target === "BMP-2")!.est, true);
  assert.equal(k.find((m) => m.id === "ag:2")!.hidden, true);
  assert.equal(k.find((m) => m.id === "aa:3")!.hidden, true);
  assert.deepEqual(rs.map((r) => r.kind).sort(), ["kill", "sortie", "tackill"]);
  // Losses from DCS (ejected), the Tacview's replaced; launch hit from DCS, geometry kept.
  assert.ok(!stats.moments.some((m) => m.id === "loss:4"));
  assert.equal(stats.moments.filter((m) => m.kind === "eject").length, 1);
  const l = stats.launches.find((x) => x.id === "l:1")!;
  assert.equal(l.hit, true); assert.equal(l.aspect, 20); assert.equal(l.src, "both");
  // Pass: DCS grade and wire on the Tacview pass (track kept).
  assert.equal(stats.passes[0].grade, "OK"); assert.equal(stats.passes[0].wire, 3); assert.equal(stats.passes[0].track.length, 1);
  // Names added to the matching: Pilot #003, Spin (crew), Ned (connected only).
  assert.deepEqual(people.map((p) => p.name).sort(), ["Ned", "Pilot #003", "Spin"]);
});

test("decisions: answers change the result and are kept", () => {
  const s = subsetOf(doc, "S010", { name: "x", size: 1 });
  const first = mergeDcs(tac, s, who, {}, stamp).stats;
  const kill = first.review!.find((r) => r.kind === "kill")!, sortie = first.review!.find((r) => r.kind === "sortie")!, tk = first.review!.find((r) => r.kind === "tackill")!;
  const st = mergeDcs(tac, s, who, { [kill.id]: { v: "both" }, [sortie.id]: { v: "s:c", by: "Ned" }, [tk.id]: { v: "keep" } }, stamp).stats;
  assert.ok(!st.moments.find((m) => m.id === "ag:2")!.hidden);
  assert.ok(!st.moments.find((m) => m.id === "aa:3")!.hidden);
  assert.equal(st.sorties.find((x) => x.id === "s:c")!.src, "both");
  assert.equal(st.review!.find((r) => r.kind === "sortie")!.by, "Ned");
});

test("without a Tacview the DCS file is enough", () => {
  const { stats } = mergeDcs(null, subsetOf(doc, "S010", { name: "x", size: 1 }), who, {}, stamp);
  assert.equal(stats.sorties.length, 3);
  assert.equal(stats.moments.filter((m) => m.kind === "aa" || m.kind === "ag").length, 3);
  assert.equal(stats.passes[0].grade, "OK"); assert.equal(stats.passes[0].src, "dcs");
  assert.equal(stats.review!.length, 0);
  assert.equal(stats.dcs!.tac, false);
});

test("edits survive a new merge; grades read", () => {
  const s = subsetOf(doc, "S010", { name: "x", size: 1 });
  const a = mergeDcs(tac, s, who, {}, stamp).stats;
  a.passes[0] = { ...a.passes[0], grade: "_OK_", auto: false, by: "LSO" };
  a.moments.push({ id: "m:manual", at: E, kind: "manual", manual: true, text: "nota" });
  const b = carryEdits(a, mergeDcs(tac, s, who, {}, stamp).stats);
  assert.equal(b.passes[0].grade, "_OK_");
  assert.ok(b.moments.some((m) => m.id === "m:manual"));
  assert.equal(dcsGrade("LSO: GRADE:(OK)  : LUL"), "(OK)");
  assert.equal(dcsGrade("_OK_"), "_OK_");
  assert.equal(dcsGrade("NC"), undefined);
});

test("LSO comment: only the calls stay", async () => {
  const { lsoCalls } = await import("./dcs-merge.ts");
  assert.equal(lsoCalls("LSO: GRADE:OK  : WIRE# 3"), "");
  assert.equal(lsoCalls("LSO: GRADE:(OK)  _LUL_X  (F)IM  WIRE# 2"), "_LUL_X (F)IM");
});

test("merge: Tacview on the mission's own date (months and hours away from the real UTC) still lines up", () => {
  // Day 10 (16/12): the Tacview counted from 2026-05-08 06:17 (the editor's date), DCS from 2026-12-16 20:22 UTC.
  const D = Date.parse("2026-12-16T20:00:00Z") - Date.parse("2026-05-08T05:55:00Z");
  const sh = <T extends { at?: number; t0?: number; t1?: number }>(x: T) => ({ ...x, ...(x.at !== undefined ? { at: x.at - D } : {}), ...(x.t0 !== undefined ? { t0: x.t0 - D, t1: x.t1! - D } : {}) });
  const old: MissionStats = { ...tac, start: tac.start - D, sorties: tac.sorties.map(sh), moments: tac.moments.map(sh), launches: tac.launches.map(sh), passes: tac.passes.map(sh) };
  const s = subsetOf(doc, "S010", { name: "x_Stats.json", size: 700_000 });
  const a = mergeDcs(tac, s, who, {}, stamp).stats, b = mergeDcs(old, s, who, {}, stamp).stats;
  assert.equal(b.dcs!.offset, a.dcs!.offset + D / 1000);
  assert.deepEqual(b.sorties.map((x) => [x.id, x.src]), a.sorties.map((x) => [x.id, x.src]));
  const mo = (st: MissionStats) => st.moments.map((x) => [x.id.replace(/:\d{10,}$/, ""), x.src, !!x.hidden]);
  assert.deepEqual(mo(b), mo(a));
  assert.deepEqual(b.launches.map((x) => x.src), a.launches.map((x) => x.src));
  assert.equal(b.review!.length, a.review!.length);
});

test("merge: offset refined on the launches, a carrier full stop is a trap (Day 10)", () => {
  // DCS stamps the take-off ~15 s after the Tacview: the take-offs say 45 s, the launches the true 30 s.
  const d2 = structuredClone(doc) as typeof doc;
  d2.shots.push(
    { ...d2.shots[0], shotId: "s2", utc: "2026-12-16 20:40:10", missionSeconds: 2410, weapon: "GBU_38", category: "BOMB", target: "", rangeNm: 3, result: "MISS" },
    { ...d2.shots[0], shotId: "s3", utc: "2026-12-16 20:44:10", missionSeconds: 2650, weapon: "GBU_38", category: "BOMB", target: "", rangeNm: 3, result: "MISS" });
  d2.landings[0] = { ...d2.landings[0], placeKind: "", result: "FULL_STOP", lsoGrade: "", wire: undefined as unknown as number, lsoComment: "" };
  const t2: MissionStats = { ...tac, sorties: tac.sorties.map((x) => ({ ...x, t0: x.t0 - 15_000 })),
    launches: [...tac.launches, { ...tac.launches[0], id: "l:2", at: E + 2_380_000, weapon: "GBU_38", aa: false }, { ...tac.launches[0], id: "l:3", at: E + 2_620_000, weapon: "GBU_38", aa: false }] };
  const { stats } = mergeDcs(t2, subsetOf(d2, "S010", { name: "x_Stats.json", size: 700_000 }), who, {}, stamp);
  assert.equal(stats.dcs!.offset, 30);
  assert.deepEqual(stats.launches.map((x) => x.src), ["both", "both", "both"]);
  const p = stats.passes.find((x) => x.id === "p:1")!;
  assert.equal(p.src, "both"); assert.equal(p.result, "trap"); assert.equal(p.grade, "(OK)"); assert.equal(p.wire, 2);
  assert.equal(stats.passes.length, 1);
  assert.ok(stats.moments.some((m) => m.kind === "trap" && m.text === "(OK) · 2"));
  assert.ok(!stats.moments.some((m) => m.kind === "landing" && m.pilot === "141 | iena"));
});

test("merge: a launch left alone pairs with the only one of the same pilot and weapon within 30 s", () => {
  const d2 = structuredClone(doc) as typeof doc;
  const t2: MissionStats = { ...tac, launches: [{ ...tac.launches[0], at: tac.launches[0].at + 13_000 }] };
  const { stats } = mergeDcs(t2, subsetOf(d2, "S010", { name: "x_Stats.json", size: 700_000 }), who, {}, stamp);
  assert.deepEqual(stats.launches.map((x) => [x.id, x.src]), [["l:1", "both"]]);
});
