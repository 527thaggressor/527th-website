import { test } from "node:test";
import assert from "node:assert/strict";
import { parseNickname } from "./nickname.ts";
import { pickCallsign, formatPosition } from "./callsign.ts";

test("pilot nickname gives modex and callsign", () => {
  assert.deepEqual(parseNickname("141 | {527th} ienatom"), {
    modex: "141", callsign: "ienatom", cadet: false, ok: true,
  });
});

test("pilot nickname tolerates spacing and missing tag", () => {
  assert.equal(parseNickname("  141|{527th}ienatom ").callsign, "ienatom");
  assert.equal(parseNickname("207 | Viper").modex, "207");
  assert.equal(parseNickname("207 | Viper").callsign, "Viper");
});

test("cadet nickname shows CDT", () => {
  assert.deepEqual(parseNickname("527 (C) | Moose"), {
    modex: "CDT", callsign: "Moose", cadet: true, ok: true,
  });
  assert.equal(parseNickname("527(c)|Pixie").callsign, "Pixie");
});

test("unknown format keeps full name and is flagged", () => {
  assert.deepEqual(parseNickname("JustAName"), {
    modex: null, callsign: "JustAName", cadet: false, ok: false,
  });
});

const first = () => 0;

test("standard flights draw only from 1-5", () => {
  for (let i = 0; i < 50; i++) {
    const c = pickCallsign("standard", ["Colt", "Hawg"], []);
    assert.ok(c && c.number >= 1 && c.number <= 5);
  }
});

test("reserved numbers for commander, instructor, rotary", () => {
  assert.equal(pickCallsign("commander", ["Colt"], [], { rng: first })?.number, 6);
  assert.equal(pickCallsign("instructor", ["Colt"], [], { rng: first })?.number, 7);
  assert.equal(pickCallsign("rotary", ["Colt"], [], { rng: first })?.number, 8);
});

test("9 is never drawn", () => {
  for (let i = 0; i < 200; i++) {
    assert.notEqual(pickCallsign("standard", ["Colt"], [])?.number, 9);
  }
});

test("no duplicate name+number in the same event", () => {
  const taken = [1, 2, 3, 4].map((n) => ({ name: "Colt", number: n }));
  assert.deepEqual(pickCallsign("standard", ["Colt"], taken), { name: "Colt", number: 5 });
  taken.push({ name: "colt", number: 5 });
  assert.equal(pickCallsign("standard", ["Colt"], taken), null);
});

test("editor's fixed name wins over the list", () => {
  assert.equal(pickCallsign("standard", ["Colt"], [], { preferredName: "Uzi", rng: first })?.name, "Uzi");
});

test("position format", () => {
  assert.equal(formatPosition("Colt", 3, 2), "Colt 3-2");
});
