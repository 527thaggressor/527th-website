import { test } from "node:test";
import assert from "node:assert/strict";
import { pendingChanges, applyChanges, dayUpdates, liveEls, fromIntel, type Report } from "./intel-sync.ts";
import { cleanMap, type MEl, type OpMap } from "./intel-map.ts";

const rep = (id: string, day: number, state: Report["state"], type = "SAM"): Report =>
  ({ id, day, state, type, what: id, coal: "blue", photos: [], source: "debrief", byName: "Uzi 1", event: "e", lat: 26, lon: 56 });
const sam = (id: string, iref: string, state: "active" | "destroyed"): MEl => ({ id, vis: "all", t: "threat", at: [26, 56], unit: "", cat: "sam", from: "intel", iref, state });
const tgt = (id: string): MEl => ({ id, vis: "all", t: "target", at: [26, 56], group: "T1", el: id });

test("a Day copied before the previous one was flown: new reports, changed states, editor changes", () => {
  const prevMap: OpMap = { on: true, els: [tgt("A"), tgt("C")] };                  // the Day 10 editor removed B, added C
  const cur: OpMap = { on: true, els: [tgt("A"), tgt("B"), sam("x1", "dep", "active")], base: ["A", "B", "x1"] };
  const reports = [rep("dep", 9, "destroyed"), rep("sa15", 10, "unconfirmed"), rep("old", 8, "active")];
  const ch = pendingChanges(cur, { day: 10, map: prevMap }, reports);
  assert.deepEqual(ch.map((c) => c.key).sort(), ["a:C", "d:B", "r:sa15", "s:dep:destroyed"]);
  const out = applyChanges(cur, ch, new Set(["r:sa15", "s:dep:destroyed", "d:B"]), false);
  assert.ok(out.els.some((e) => e.iref === "sa15"));
  assert.equal((out.els.find((e) => e.id === "x1") as { state?: string }).state, "destroyed");
  assert.ok(!out.els.some((e) => e.id === "B") && !out.els.some((e) => e.id === "C"));
  // answered (taken or not): never offered again
  assert.deepEqual(pendingChanges(out, { day: 10, map: prevMap }, reports), []);
  assert.deepEqual(cleanMap(out)?.seen?.length, 4);
});

test("a Day made after the flight and imported has nothing to answer; no base, no editor changes", () => {
  const reports = [rep("sa15", 10, "unconfirmed")];
  const cur: OpMap = { on: true, els: [fromIntel(reports[0], false)!, tgt("Z")] };
  assert.deepEqual(pendingChanges(cur, { day: 10, map: { on: true, els: [tgt("Y")] } }, reports), []);
});

test("Aggiornamenti Intel: what came out of a Day, against the next Day's map or today's state", () => {
  const reports = [rep("dep", 9, "destroyed"), rep("zsu", 10, "active")];
  const before = [tgt("A"), tgt("B"), sam("x1", "dep", "active")];
  const after = [tgt("A"), tgt("C"), sam("x1", "dep", "destroyed")];
  const u = dayUpdates(10, before, after, reports);
  assert.deepEqual(u.fresh.map((r) => r.id), ["zsu"]);
  assert.deepEqual(u.states.map((s) => [s.report.id, s.from, s.to]), [["dep", "active", "destroyed"]]);
  assert.deepEqual([u.added, u.removed], [["T1C"], ["T1B"]]);
  // no next Day yet: today's state; maps not copied from each other: no editor rows
  assert.equal(dayUpdates(10, before, null, reports).states.length, 1);
  assert.deepEqual(dayUpdates(10, before, [tgt("Q")], reports).added, []);
});

test("the whole campaign shows today's state of the reports on the map", () => {
  const els = liveEls([sam("x1", "dep", "active"), tgt("A")], [rep("dep", 9, "destroyed")]);
  assert.equal((els[0] as { state?: string }).state, "destroyed");
});
