import { test } from "node:test";
import assert from "node:assert/strict";
import { RUNWAYS, runwayFor, onAxis, aimDist } from "./runways.ts";
import { parseLua, staticsOf, measure } from "../scripts/miz-aim.ts";

const inc = RUNWAYS.find((r) => r.map === "Syria" && r.ab === "Incirlik" && r.name === "23")!;

test("Runways: every map's runways in the table, picked by place (Tommy 8/12)", () => {
  assert.ok(RUNWAYS.length > 500);
  assert.ok(inc && inc.len > 2900 && inc.wid > 40);
  // a real touchdown at Incirlik 23 (Broken Spear, Spin): on the runway, near the centreline
  const r = runwayFor(-34210, 221908, 234.6, RUNWAYS, [36.99, 35.42])!;
  assert.equal(r.ab, "Incirlik");
  const p = onAxis(r, -34210, 221908);
  assert.ok(Math.abs(p.cross) < 30 && p.along > 0 && p.along < 600);
  // the same x/z on another map is not Incirlik
  assert.notEqual(runwayFor(-34210, 221908, 234.6, RUNWAYS, [25.1, 56.3])?.ab, "Incirlik");
});

test("Runways: aiming points from the statics of a .miz", () => {
  const h = (inc.hdg * Math.PI) / 180;
  // a static 380 m past the threshold, 6 m right of the centreline; one in the desert
  const sx = inc.thr.x + 380 * Math.cos(h) - 6 * Math.sin(h), sz = inc.thr.z + 380 * Math.sin(h) + 6 * Math.cos(h);
  const lua = `mission = { ["theatre"] = "Syria", ["coalition"] = { ["blue"] = { ["country"] = { [1] = { ["static"] = { ["group"] = {
    [1] = { ["units"] = { [1] = { ["type"] = "Windsock", ["x"] = ${sx}, ["y"] = ${sz}, ["heading"] = 0, }, }, },
    [2] = { ["units"] = { [1] = { ["type"] = "Windsock", ["x"] = 1000, ["y"] = 1000, }, }, }, -- far away
  }, }, }, }, }, }, }`;
  const m = parseLua(lua);
  assert.equal((m as { theatre: string }).theatre, "Syria");
  const st = staticsOf(m);
  assert.equal(st.length, 2);
  const { aim, lost } = measure("Syria", st);
  const e = aim["Syria|Incirlik|23"];
  assert.equal(e.aim, 380);
  assert.ok(e.thr && Math.abs(onAxis({ ...inc, ...e }, sz, sx).cross) < 0.5);
  assert.equal(lost.length, 1);
  assert.equal(aimDist({ len: inc.len, aim: e.aim }), 380 + 25);   // centre: start + half its 50 m
  // with a static on the threshold too, 120 m before the real one: threshold, length and aim from it
  const tx = inc.thr.x - 120 * Math.cos(h), tz = inc.thr.z - 120 * Math.sin(h);
  const t = measure("Syria", [{ x: sx, z: sz }, { x: tx, z: tz }]).aim["Syria|Incirlik|23"];
  assert.deepEqual(t.thr, { x: Math.round(tx), z: Math.round(tz) });
  assert.equal(t.aim, 500);
  assert.equal(t.len, inc.len + 120);
});
