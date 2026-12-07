import { test } from "node:test";
import assert from "node:assert/strict";
import { MIGRATIONS } from "./migrations.ts";

// Kysely runs migrations in name order and refuses a new one that sorts before the last one
// already run (7/12: "2026-12-07-01-last-seen" after "2026-12-07-01-presenze" stopped every sync).
// Names must be written in order, each after the previous one.
test("migration names grow in the order they are written", () => {
  const names = Object.keys(MIGRATIONS);
  assert.deepEqual(names, [...names].sort());
  assert.equal(new Set(names).size, names.length);
});
