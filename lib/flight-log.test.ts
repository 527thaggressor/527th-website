import { test } from "node:test";
import assert from "node:assert/strict";
import { _TEXT } from "./tacstats.test.ts";
import { analyze } from "./tacstats.ts";
import { buildLog, filterLog, totals, byKey, recordTable, rankWindow, gpa, nemesis, personalTop, weapons } from "./flight-log.ts";

const stats = analyze(_TEXT, "t.acmi");
const members = [{ id: "1", name: "ienatom", modex: "141" }, { id: "2", name: "Spin" }, { id: "3", name: "Parro" }, { id: "4", name: "Ned" }];
const map = { "141 | ienatom": "1", Spin: "2", Parro: "3", Ned: "4" };
const log = buildLog([{ event: { id: "ev1", title: "Day 1", date: "2026-12-02T20:00:00Z", kind: "campaign", campaign: "Silent Strait" }, stats, map, task: (id) => (id === "1" ? "SEAD" : "CAP") }], members);

test("totals per pilot: shared kill counts a half", () => {
  const p = log.pilots.findIndex((x) => x.id === "1");
  const t = totals(log, p);
  assert.equal(t.sorties, 1);
  assert.equal(t.aa, 2.5);
  assert.equal(t.ag, 1);
  assert.equal(t.sead, 1);
  assert.equal(t.survivability, 100);
  assert.equal(t.aar, 1);
  assert.equal(totals(log, log.pilots.findIndex((x) => x.id === "2")).aa, 0.5);
  assert.equal(totals(log, log.pilots.findIndex((x) => x.id === "3")).survivability, 0);
});

test("by mission type and weapons", () => {
  const p = log.pilots.findIndex((x) => x.id === "1");
  assert.equal(byKey(log, p, "task")[0].key, "SEAD");
  const w = weapons(log, p);
  assert.equal(w.find((x) => x.weapon === "AIM-120C")?.n, 4);
  assert.equal(w.find((x) => x.weapon === "AIM-120C")?.hits, 3);
});

test("filters: training only leaves nothing of a campaign", () => {
  assert.equal(filterLog(log, { kind: "training" }).sorties.length, 0);
  assert.equal(filterLog(log, { campaign: "Silent Strait" }).sorties.length, log.sorties.length);
  assert.equal(filterLog(log, { ac: "F-16C_50" }).kills.every((k) => log.pilots[k.p].id === "1"), true);
});

test("records and the ranking window", () => {
  const far = recordTable(log, "aaFar");
  const mine = far.find((x) => log.pilots[x.p].id === "1")!;
  assert.ok(mine.v > 5 && mine.detail?.startsWith("AIM-120C"));
  const t = [{ p: 0 }, { p: 1 }, { p: 2 }, { p: 3 }, { p: 4 }, { p: 5 }];
  assert.deepEqual(rankWindow(t, 4).map((x) => x.pos), [1, 4, 5, 6]);
  assert.deepEqual(rankWindow(t, 1).map((x) => x.pos), [1, 2, 3]);
  assert.deepEqual(rankWindow(t, 0).map((x) => x.pos), [1, 2, 3]);
  assert.deepEqual(rankWindow(t, 2).map((x) => x.pos), [1, 2, 3, 4]);
  assert.equal(personalTop(log, "aaFar", mine.p).length, 1);
});

test("grade average: DKS scale, FD and NH don't count, shit hot +1", () => {
  const P = (grade: string, at: number, shitHot = false) => ({ e: 0, p: 0, id: String(at), at, ac: "F/A-18C", grade, night: false, case: 1, auto: true, result: "trap", shitHot }) as never;
  assert.equal(gpa([P("OK", 1), P("(OK)", 2), P("FD", 3)]), 3.5);
  assert.equal(gpa([P("(OK)", 1, true)]), 4);
});

test("who shot you down", () => {
  assert.deepEqual(nemesis(log, log.pilots.findIndex((x) => x.id === "3")), [{ by: "ienatom", n: 1, ff: false }]);
});

test("friendly fire is kept apart; crash and disconnect are not 'shot down'", async () => {
  const { victims } = await import("./flight-log.ts");
  const base = { coal: "blue", air: false, maxAlt: 1000, maxMach: 0.8, maxG: 4, gEst: true, refuels: [] as never[] };
  const st = { v: 1 as const, files: [], start: 0, pilots: { A: { ac: "F-16C_50", coal: "blue" }, B: { ac: "F-16C_50", coal: "blue" } },
    sorties: [
      { ...base, id: "s1", pilot: "A", ac: "F-16C_50", t0: 0, t1: 3600_000, dur: 3600, end: "landed" as const },
      { ...base, id: "s2", pilot: "B", ac: "F-16C_50", t0: 0, t1: 1800_000, dur: 1800, end: "lost" as const },
      { ...base, id: "s3", pilot: "B", ac: "F-16C_50", t0: 2000_000, t1: 2600_000, dur: 600, end: "disconnected" as const },
      { ...base, id: "s4", pilot: "A", ac: "F-16C_50", t0: 4000_000, t1: 5000_000, dur: 1000, end: "crash" as const },
    ],
    moments: [
      { id: "k", at: 1800_000, kind: "aa" as const, pilot: "A", target: "F-16C_50", targetPilot: "B", weapon: "AIM_9X", tk: true },
      { id: "l", at: 1800_000, kind: "loss" as const, pilot: "B", by: "F-16C_50", byPilot: "A", tk: true },
      { id: "c", at: 5000_000, kind: "loss" as const, pilot: "A", text: "crash" },
    ], launches: [], passes: [] };
  const l = buildLog([{ event: { id: "e", title: "X", date: "2026-12-02T20:00:00Z", kind: "training" }, stats: st, map: { A: "1", B: "2" }, task: () => "CAP" }], members);
  const a = l.pilots.findIndex((x) => x.id === "1"), b = l.pilots.findIndex((x) => x.id === "2");
  assert.equal(totals(l, a).aa, 0);
  assert.equal(totals(l, a).ff, 1);
  assert.equal(totals(l, a).crash, 1);
  assert.equal(totals(l, a).survivability, 50);
  assert.equal(totals(l, b).survivability, 0);            // the disconnect doesn't count
  assert.equal(totals(l, b).disconnected, 1);
  assert.deepEqual(nemesis(l, b), [{ by: "ienatom", n: 1, ff: true }]);   // in the list, marked
  assert.deepEqual(victims(l, a), [{ who: "Spin", n: 1, ff: true }]);
  assert.equal(recordTable(l, "ffTotal")[0].v, 1);
  assert.equal(recordTable(l, "ffFree").find((x) => x.p === b)?.v, 2);
});

test("Landing Board: runway landings graded 5 → 1, go-arounds apart (Tommy 8/12)", async () => {
  const { demoMissions } = await import("./demo-stats.ts");
  const members = [{ id: "a", name: "Alpha" }, { id: "b", name: "Bravo" }, { id: "c", name: "Charlie" }];
  const l = buildLog(demoMissions(members, Date.parse("2026-12-08T00:00:00Z")), members);
  assert.ok(l.landings.length > 5);
  for (const x of l.landings) {
    if (x.ga) assert.equal(x.pts, null);
    else assert.ok(x.pts !== null && x.pts >= 0 && x.pts <= 5, JSON.stringify(x));
  }
});

test("multicrew: the RIO gets sortie, kills and loss, never the carrier passes; squadron totals don't count the kill twice", () => {
  const base = { coal: "blue", air: false, maxAlt: 1000, maxMach: 0.8, maxG: 4, gEst: true, refuels: [] as never[] };
  const st = { v: 1 as const, files: [], start: 0, pilots: { A: { ac: "F-14BU", coal: "blue" } },
    sorties: [{ ...base, id: "s1", pilot: "A", ac: "F-14BU", t0: 0, t1: 3600_000, dur: 3600, end: "lost" as const }],
    moments: [{ id: "k", at: 1800_000, kind: "aa" as const, pilot: "A", target: "MiG-29A", weapon: "AIM_54C_Mk47" }, { id: "l", at: 3000_000, kind: "loss" as const, pilot: "A", by: "SA-11" }],
    launches: [], passes: [] };
  const l = buildLog([{ event: { id: "e", title: "X", date: "2026-12-02T20:00:00Z", kind: "training" }, stats: st, map: { A: "1" }, crew: { A: ["2", "1"] }, task: () => "CAP" }], members);
  const a = l.pilots.findIndex((x) => x.id === "1"), b = l.pilots.findIndex((x) => x.id === "2");
  assert.equal(totals(l, a).sorties, 1);          // the pilot isn't added again as his own RIO
  assert.equal(totals(l, b).sorties, 1);
  assert.equal(totals(l, b).aa, 1);
  assert.equal(totals(l, b).lost, 1);
  const rio = l.sorties.find((s) => s.p === b)!;
  assert.equal(rio.seat, "RIO"); assert.equal(rio.with, a);
  assert.equal(l.kills.filter((k) => !k.crew).length, 1);
});

test("into the ground from above is a crash, not a landing (Tommy 17/12)", async () => {
  const { demoMissions } = await import("./demo-stats.ts");
  const members = [{ id: "a", name: "Alpha" }, { id: "b", name: "Bravo" }, { id: "c", name: "Charlie" }];
  const ms = demoMissions(members, Date.parse("2026-12-08T00:00:00Z"));
  const s = ms.flatMap((m) => m.stats.sorties).find((x) => x.land && !x.land.carrier && x.land.path)!;
  const id = s.id, before = buildLog(ms, members).landings.filter((x) => x.id === id).length;
  s.land!.fpm = -24000;
  const l = buildLog(ms, members);
  assert.equal(before, 1);
  assert.equal(l.landings.filter((x) => x.id === id).length, 0);
  assert.ok(l.sorties.some((x) => x.end === "crash" && x.t0 === s.t0 && !x.land));
});

test("a plane stopping away from any runway or airport didn't land (Tommy 17/12)", async () => {
  const { demoMissions } = await import("./demo-stats.ts");
  const members = [{ id: "a", name: "Alpha" }, { id: "b", name: "Bravo" }, { id: "c", name: "Charlie" }];
  const ms = demoMissions(members, Date.parse("2026-12-08T00:00:00Z"));
  const s = ms.flatMap((m) => m.stats.sorties).find((x) => x.land && !x.land.carrier && x.land.path && !x.land.hl)!;
  delete s.land!.rw; s.land!.u = 5e6; s.land!.v = 5e6; s.land!.ll = [0, 0];
  const l = buildLog(ms, members);
  assert.equal(l.landings.filter((x) => x.id === s.id).length, 0);
});
