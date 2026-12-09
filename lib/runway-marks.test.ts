import { test } from "node:test";
import assert from "node:assert/strict";
import { tdzPairs, aimCentre, rwClass } from "./runway-marks.ts";

test("Runway marks: touchdown zone pairs on fixed 150 m steps, the aiming point's step left empty", () => {
  const steps = (len: number) => tdzPairs(len, aimCentre(len)).map((p) => [p.at + 12.5, p.n]);
  assert.deepEqual(steps(3000), [[150, 3], [300, 3], [600, 2], [750, 1], [900, 1]]);   // aiming point at 450
  assert.deepEqual(steps(2000), [[150, 3], [450, 2], [600, 2]]);                          // aiming point at 300
  assert.deepEqual(tdzPairs(1000, aimCentre(1000)).map((p) => p.at + 11.25), [150]);      // pattern A, aiming point at 300
  assert.deepEqual(tdzPairs(700, aimCentre(700)), []);                                    // the only pair is under the aiming point
  assert.equal(rwClass(2399), "c"); assert.equal(rwClass(2400), "d");
  assert.equal(aimCentre(3000, 400), 425);
});
