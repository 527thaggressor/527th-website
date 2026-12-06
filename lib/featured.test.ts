import { test } from "node:test";
import assert from "node:assert/strict";
import { featuredFirst } from "./featured.ts";

const c = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, { caption: null, rank: v }]));

test("featured first in their order, then all the others", () => {
  assert.deepEqual(featuredFirst(["a", "b", "c", "d", "e"], (x) => x, c({ d: 1, b: 2 })), ["d", "b", "a", "c", "e"]);
});
test("two ticked never means only two", () => {
  assert.equal(featuredFirst(["a", "b", "c", "d"], (x) => x, c({ c: 1, a: 2 })).length, 4);
});
test("nothing ticked keeps the usual order", () => {
  assert.deepEqual(featuredFirst(["a", "b", "c"], (x) => x, c({ b: 0 })), ["a", "b", "c"]);
});
