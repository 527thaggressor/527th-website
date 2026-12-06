import { test } from "node:test";
import assert from "node:assert/strict";
import { toMgrs, parseCoord, formatCoord } from "./coords.ts";

test("MGRS both ways", () => {
  assert.equal(toMgrs({ lat: 40.6892, lon: -74.0445 }).replace(/ /g, ""), "18TWL8073504695");
  const p = parseCoord("18T WL 80735 04695")!;
  assert.ok(Math.abs(p.lat - 40.6892) < 1e-4 && Math.abs(p.lon + 74.0445) < 1e-4);
  const g = { lat: 27.2183, lon: 56.3667 };   // Bandar Abbas
  const back = parseCoord(toMgrs(g))!;
  assert.ok(Math.abs(back.lat - g.lat) < 1e-4 && Math.abs(back.lon - g.lon) < 1e-4);
});
test("DMS, DDM, DD and hemisphere after", () => {
  const g = { lat: 27.2183, lon: 56.3667 };
  for (const f of ["dms", "dmsp", "ddm", "dd"] as const) {
    const p = parseCoord(formatCoord(g, f))!;
    assert.ok(Math.abs(p.lat - g.lat) < 3e-4 && Math.abs(p.lon - g.lon) < 3e-4, f);
  }
  const q = parseCoord("27 13 05 N 56 22 00 E")!;
  assert.ok(Math.abs(q.lat - 27.218) < 1e-3 && Math.abs(q.lon - 56.3667) < 1e-3);
  assert.equal(parseCoord("ciao"), null);
});
