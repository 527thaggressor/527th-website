import { test } from "node:test";
import assert from "node:assert/strict";
import { localTime, offsetLabel, zulu, zonedIso } from "./time.ts";

test("local time carries its UTC offset, Zulu stands alone at UTC+0", () => {
  const iso = "2026-12-02T21:00+01:00";
  assert.equal(offsetLabel(iso, "Asia/Dubai"), "UTC+4");
  assert.match(localTime(iso, "it", "Europe/Rome"), /21:00 \(UTC\+1\)$/);
  assert.equal(localTime(iso, "it", "Europe/London", false), "");
  assert.equal(zulu(iso), "2000Z");
});

test("zonedIso reads wall time in a zone, across DST", () => {
  assert.equal(zonedIso("2026-12-02", "21:00", "Europe/Rome"), "2026-12-02T20:00:00.000Z");
  assert.equal(zonedIso("2026-07-01", "21:00", "Europe/Rome"), "2026-07-01T19:00:00.000Z");
  assert.equal(zonedIso("2026-12-02", "23:30", "Asia/Dubai"), "2026-12-02T19:30:00.000Z");
});

test("Rome first, then the zones by offset", async () => {
  const { ZONES, tzOffsetMin } = await import("./time.ts");
  assert.equal(ZONES[0][0], "Europe/Rome");
  const offs = ZONES.slice(1).map((z) => tzOffsetMin(new Date(), z[0]));
  assert.deepEqual(offs, [...offs].sort((a, b) => a - b));
});
