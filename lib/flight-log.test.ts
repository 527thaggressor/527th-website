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
  assert.deepEqual(nemesis(log, log.pilots.findIndex((x) => x.id === "3")), [{ by: "141 | ienatom", n: 1 }]);
});
