import { test } from "node:test";
import assert from "node:assert/strict";
import { rackRows } from "./rack.ts";

const n = (k: number) => Array.from({ length: k }, (_, i) => i + 1);
const shape = (k: number, c?: number) => rackRows(n(k), c).map((r) => r.length);

test("full rack of 15 is five rows of 3", () => assert.deepEqual(shape(15), [3, 3, 3, 3, 3]));
test("13 ribbons: one on top, the rest full", () => {
  assert.deepEqual(shape(13), [1, 3, 3, 3, 3]);
  assert.deepEqual(rackRows(n(13))[0], [1]);
});
test("14 ribbons: two on top", () => assert.deepEqual(shape(14), [2, 3, 3, 3, 3]));
test("small racks", () => {
  assert.deepEqual(shape(1), [1]);
  assert.deepEqual(shape(2), [2]);
  assert.deepEqual(shape(4), [1, 3]);
  assert.deepEqual(shape(0), []);
});
test("precedence reads top to bottom, left to right", () => assert.deepEqual(rackRows(n(5)), [[1, 2], [3, 4, 5]]));
test("custom column count", () => assert.deepEqual(shape(5, 2), [1, 2, 2]));

import { drapeSpan } from "./drape.ts";
test("drape span finds the opaque ribbon at the top of the medal", () => {
  const row = (x: number) => (x >= 15 && x <= 244 ? 255 : 0);
  const d = drapeSpan(row, 260);
  assert.equal(Math.round(d.left * 260), 15);
  assert.equal(Math.round(d.width * 260), 230);
  assert.deepEqual(drapeSpan(() => 0, 10), { left: 0, width: 1 });
});
