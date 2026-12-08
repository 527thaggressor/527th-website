import { test } from "node:test";
import assert from "node:assert/strict";
import { demoMissions } from "./demo-stats.ts";
import { buildLog, totals, recordTable } from "./flight-log.ts";

const members = Array.from({ length: 12 }, (_, i) => ({ id: String(100 + i), name: `Pilota${i}`, modex: String(500 + i) }));

test("demo statistics: everyone flies, the Greenie Board fills, same numbers every time", () => {
  const a = demoMissions(members, Date.UTC(2026, 11, 8)), b = demoMissions(members, Date.UTC(2026, 11, 8));
  assert.deepEqual(a.map((m) => m.stats.sorties.length), b.map((m) => m.stats.sorties.length));
  const log = buildLog(a, members);
  for (let p = 0; p < log.pilots.length; p++) assert.ok(totals(log, p).sorties > 0);
  assert.equal(log.pilots.length, members.length);
  assert.ok(log.passes.length > 10);
  assert.ok(recordTable(log, "aaFar").length > 0 && recordTable(log, "soft").length > 0);
});
