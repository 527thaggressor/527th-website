import { test } from "node:test";
import assert from "node:assert/strict";
import { patchPairs, boxCols } from "./patches.ts";

test("everyone gets the 527th patch, the coin evens it out", () => {
  assert.deepEqual(patchPairs("pimo", ["aggressor"], []), [["p527", "coin"]]);
});

test("pairs follow the fixed order", () => {
  assert.deepEqual(patchPairs("ienatom", ["founder", "expert-airforce-instructor", "expert-wwii", "jatf"], ["airforce-instructor"], { lw: true, al: true }),
    [["p527", "school"], ["lw", "al"], ["jatf", "council"]]);
});

test("helicopter experts get ITSOAC, Parro gets Cyber Ops", () => {
  assert.deepEqual(patchPairs("parro", ["expert-helo-instructor", "jatf"], ["helo-instructor"]),
    [["p527", "school"], ["helo", "jatf"], ["cyber", "coin"]]);
});

test("medal rows", () => {
  assert.deepEqual([1, 6, 7, 10, 14, 18].map(boxCols), [1, 6, 4, 6, 8, 9]);
});

test("WWII patches need the Expert ribbon and a module of that side", () => {
  const ww2 = (lw: boolean, al: boolean) => patchPairs("x", ["expert-wwii"], [], { lw, al }).flat();
  assert.deepEqual(ww2(true, false), ["p527", "lw"]);
  assert.deepEqual(ww2(false, true), ["p527", "al"]);
  assert.deepEqual(ww2(false, false), ["p527", "coin"]);
  assert.deepEqual(patchPairs("x", [], [], { lw: true, al: true }).flat(), ["p527", "coin"]);
});
