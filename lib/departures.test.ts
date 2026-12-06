import { test } from "node:test";
import assert from "node:assert/strict";
import { departures, levelOf } from "./departures.ts";
import type { Member } from "./discord.ts";

const AGG = "978783760608804894", CDT = "978788184618061904", GUEST = "978796436630159360";
const m = (id: string, roles: string[], nick = `141 | {527th} p${id}`): Member => ({ user: { id, username: `u${id}`, avatar: null }, nick, roles });

test("someone losing every squadron role is a departure, with name and last level", () => {
  const before = [m("1", [AGG]), m("2", [CDT]), m("3", [AGG]), m("4", [GUEST])];
  const after = [m("1", [AGG]), m("2", []), m("4", [])];           // 3 left the server, 2 lost the role
  const { left, back } = departures(before, after, "2026-12-06T10:00:00Z");
  assert.deepEqual(left.map((d) => [d.id, d.level, d.name]).sort(), [["2", "cadet", "p2"], ["3", "aggressor", "p3"]]);
  assert.deepEqual(back, ["1"]);                                    // guests are not squadron members
});

test("level: squadron role, else guest, else none", () => {
  assert.equal(levelOf(m("1", [CDT, AGG])), "aggressor");
  assert.equal(levelOf(m("1", [GUEST])), "guest");
  assert.equal(levelOf(m("1", [])), undefined);
  assert.equal(levelOf(undefined), undefined);
});
