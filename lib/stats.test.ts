import { test } from "node:test";
import assert from "node:assert/strict";
import { capped, serviceSpan, serviceTime } from "./stats.ts";

test("attendance at or above 50 shows 50+", () => {
  assert.equal(capped(49), "49");
  assert.equal(capped(50), "50+");
  assert.equal(capped(60), "50+");
});

test("service time from month of joining", () => {
  const now = new Date("2026-11-30T08:00:00Z");
  assert.deepEqual(serviceSpan("2020-12", now), { years: 5, months: 11, weeks: 4, days: 1 });
  assert.equal(serviceTime("2020-12", "it", now), "5 anni, 11 mesi");
  assert.equal(serviceTime("2025-11", "en", now), "1 year");
  assert.equal(serviceTime("2026-11", "it", new Date("2026-11-01T10:00:00Z")), "meno di un mese");
  assert.equal(serviceTime("", "it", now), "-");
  assert.equal(serviceTime("2026-09", "en", now), "2 months");
});
