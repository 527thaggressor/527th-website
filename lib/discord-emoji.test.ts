import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aircraftIcon } from "./discord-emoji.ts";
import { ALL_AIRCRAFT } from "./dcs.ts";

const built = JSON.parse(readFileSync(new URL("../public/discord-emoji/index.json", import.meta.url), "utf8")) as Record<string, string>;
// No drawing yet (the name is written alone).
const NONE = ["Hawk T.1A", "Christen Eagle II", "Yak-52", "La-7", "F-100D", "F-104G"];

test("every module has a silhouette that exists, except the ones without a drawing", () => {
  for (const a of ALL_AIRCRAFT) {
    const k = aircraftIcon(a);
    if (NONE.includes(a)) { assert.equal(k, undefined, a); continue; }
    assert.ok(k, `${a} senza sagoma`);
    assert.ok(built[`ac_${k}`], `${a}: ac_${k} non costruita`);
  }
});

test("variants share a drawing, near ones don't mix", () => {
  assert.equal(aircraftIcon("A-10C II"), "a10");
  assert.equal(aircraftIcon("J-11A"), "su27");
  assert.equal(aircraftIcon("Su-30 (mod)"), "su33");
  assert.equal(aircraftIcon("F/A-18C"), "f18c");
  assert.equal(aircraftIcon("EA-18G (mod)"), "f18e");
  assert.equal(aircraftIcon("AH-64D"), "ah64");
  assert.equal(aircraftIcon("MH-6J (mod)"), "ah6");
  assert.equal(aircraftIcon("UH-60L (mod)"), "uh60");
  assert.equal(aircraftIcon("UH-1H"), "uh1");
  assert.equal(aircraftIcon("Fw 190 D-9"), "fw190d");
  assert.equal(aircraftIcon("TF-51D"), "p51");
});

test("field icons are built", () => {
  for (const k of ["when", "dur", "mission", "flights", "support", "mods", "yes", "maybe", "no"]) assert.match(built[`f_${k}`], /^f_[a-z]+_[0-9a-f]{4}$/);
  for (const n of Object.values(built)) assert.ok(n.length <= 32 && /^\w+$/.test(n), n);
});
