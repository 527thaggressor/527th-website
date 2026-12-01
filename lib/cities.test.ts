import { test } from "node:test";
import assert from "node:assert/strict";
import { locate } from "./cities.ts";

test("cities are found without accents, case or province, or set by hand", () => {
  assert.deepEqual(locate("Timișoara"), { name: "Timișoara", lon: 21.23, lat: 45.75 });
  assert.equal(locate("ROMA, RM")?.lat, 41.9);
  assert.deepEqual(locate("Frascati (41.81, 12.68)"), { name: "Frascati", lat: 41.81, lon: 12.68 });
  assert.equal(locate("Atlantide"), null);
});
