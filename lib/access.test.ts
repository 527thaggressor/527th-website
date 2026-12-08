import { test } from "node:test";
import assert from "node:assert/strict";
import { groupsOf, guestsOf, GROUP_ORDER } from "./access.ts";

const FD = "1067424482890891344", PHX = "1245443080304463935", ALL = "978796436630159360", AGG = "978783760608804894", OFF = "978784437670137946";
const m = (id: string, roles: string[], nick = id) => ({ user: { id, username: nick, avatar: null }, nick, roles });

test("the specific group comes before Alleati", () => {
  assert.deepEqual(groupsOf([ALL, FD]), [FD, ALL]);
  assert.deepEqual(groupsOf([ALL, PHX, FD]), [FD, PHX, ALL]);
  assert.equal(GROUP_ORDER.at(-1), ALL);
});

test("the highest role wins: an Aggressor with a guest role is not a guest", () => {
  const g = guestsOf([m("1", [AGG, FD]), m("2", [FD, ALL]), m("3", [OFF, ALL]), m("4", [])], {}, () => null);
  assert.deepEqual(g.map((x) => [x.id, x.groups]), [["2", [FD, ALL]]]);
});

test("a level by hand wins over Discord, blocked people are left out", () => {
  const g = guestsOf([m("1", [AGG]), m("2", [FD]), m("3", [])], { "1": { level: "guest", blocked: false }, "2": { level: null, blocked: true }, "9": { level: "guest", blocked: false } }, () => null);
  assert.deepEqual(g.map((x) => [x.id, x.byHand]), [["1", true], ["9", true]]);
});
