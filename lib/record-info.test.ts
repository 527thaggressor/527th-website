// Record details (Tommy 10/12): aircraft and weapons behind each record value.
import { test } from "node:test";
import assert from "node:assert/strict";
import { recordTable, recordInfo, type FlightLog, type LogSortie } from "./flight-log.ts";

const so = (ac: string, t0: number, dur: number, aa: number): LogSortie => ({ e: 0, p: 0, ac, task: "CAP", t0, dur, end: "landed", aa, ff: 0, ag: 0, ship: 0, helo: 0, sead: 0, maxAlt: 9000, maxMach: 1.4, maxG: 7, gEst: false, aar: 0, aarMax: 0 });
const log: FlightLog = { events: [{ id: "e", title: "Day 3", date: "2026-12-02T19:00:00Z", kind: "op" }], pilots: [{ id: "1", name: "ienatom" }],
  sorties: [so("F-14B Upgrade", 1000, 3600, 3), so("F/A-18C", 5_000_000, 1800, 1)],
  kills: [{ e: 0, p: 0, at: 100_000, kind: "aa", share: 1, target: "MiG-29A", weapon: "AIM-54C", dist: 90000, tAlt: 9000 },
    { e: 0, p: 0, at: 200_000, kind: "aa", share: 1, target: "MiG-29A", weapon: "AIM-54C", dist: 50000, tAlt: 3000 },
    { e: 0, p: 0, at: 300_000, kind: "aa", share: 1, target: "Su-27", weapon: "AIM-9M", dist: 3000, tAlt: 2000 },
    { e: 0, p: 0, at: 5_100_000, kind: "aa", share: 1, target: "Mi-8", weapon: "M61A1", dist: 600, tAlt: 50 }],
  ff: [], losses: [], shots: [], passes: [], landings: [] };
const info = (id: string) => recordInfo(log, id, recordTable(log, id)[0]);

test("a sortie record: its aircraft and the weapons that scored in it", () => {
  const i = info("aaSortie")!;
  assert.deepEqual(i.acs, [{ ac: "F-14B Upgrade", n: 1 }]);
  assert.deepEqual(i.weapons, [{ w: "AIM-54C", n: 2 }, { w: "AIM-9M", n: 1 }]);
});
test("a single kill: the shooter's aircraft from the sortie, weapon, distance", () => {
  const i = info("aaFar")!;
  assert.equal(i.acs[0].ac, "F-14B Upgrade"); assert.equal(i.weapons[0].w, "AIM-54C"); assert.equal(i.dist, 48.6);
});
test("an operation and a streak add up every aircraft and weapon", () => {
  for (const id of ["aaOp", "aaStreak"]) { const i = info(id)!; assert.equal(i.acs.length, 2); assert.equal(i.weapons.length, 3); }
});
test("flying records: aircraft only; other groups: nothing", () => {
  assert.deepEqual(info("mach")!.weapons, []);
  assert.equal(info("rtb"), null);
});
