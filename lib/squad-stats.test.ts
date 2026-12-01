import { test } from "node:test";
import assert from "node:assert/strict";
import { joinsByYear, levels, sectionStats } from "./squad-stats.ts";

const m = (roles: string[], joined: string) => ({ user: { id: joined, username: "x", avatar: null }, roles, joined_at: joined });
const AGG = "978783760608804894", OFF = "978784437670137946";

test("joins by year: only squadron members, empty years kept, running total", () => {
  const rows = joinsByYear([m([AGG], "2022-05-01T00:00:00Z"), m([OFF], "2022-09-01T00:00:00Z"), m([AGG], "2024-01-02T00:00:00Z"), m([], "2023-01-01T00:00:00Z")]);
  assert.deepEqual(rows, [{ year: 2022, joined: 2, total: 2 }, { year: 2023, joined: 0, total: 2 }, { year: 2024, joined: 1, total: 3 }]);
  assert.deepEqual(joinsByYear([]), []);
});

test("levels count the highest level of each member", () => {
  assert.deepEqual(levels([m([AGG, OFF], "2022-01-01"), m([AGG], "2022-01-01"), m([], "2022-01-01")]), { officer: 1, warrant: 0, aggressor: 1, cadet: 0 });
});

test("section stats: totals, average per pilot, modules sorted by owners", () => {
  const s = sectionStats([{ id: "helo", it: "Elicotteri", en: "Helicopters", cols: ["Ka-50", "UH-1", "Mi-8"] }], [
    { name: "a", modex: "1", has: ["UH-1", "Ka-50"] }, { name: "b", modex: "2", has: ["UH-1"] },
  ]);
  assert.deepEqual(s[0], { id: "helo", it: "Elicotteri", en: "Helicopters", owned: 3, avg: 1.5, top: [{ name: "UH-1", owners: 2 }, { name: "Ka-50", owners: 1 }] });
});
