import { test } from "node:test";
import assert from "node:assert/strict";
import { avatarIndex, avatarsByCallsign, avatarUrl, type Member } from "./discord.ts";

const m = (nick: string, avatar: string | null, guildAvatar?: string): Member => ({ user: { id: "42", username: "u", avatar }, nick, avatar: guildAvatar });

test("server avatar wins over the account avatar", () => {
  assert.match(avatarUrl(m("x", "a1", "g1"), "9")!, /guilds\/9\/users\/42\/avatars\/g1/);
  assert.match(avatarUrl(m("x", "a1"), "9")!, /avatars\/42\/a1/);
  assert.equal(avatarUrl(m("x", null), "9"), undefined);
});

test("avatars are keyed by the callsign in the nickname", () => {
  const map = avatarsByCallsign([m("141 | {527th} ienatom", "a1"), m("CDT | {527th} Nuovo", null)], "9");
  assert.ok(map.get("ienatom"));
  assert.equal(map.size, 1);
});

test("modex wins when the Discord callsign differs from the sheet", () => {
  const idx = avatarIndex([m("141 | {527th} iena er beduino", "a1"), m("947 | {527th} Freccia", "f1")], "9");
  assert.match(idx.find("141", "ienatom")!, /a1/);
  assert.match(idx.find("974", "Freccia")!, /f1/); // wrong modex: falls back to the callsign
  assert.equal(idx.find("999", "nessuno"), undefined);
});

test("roles give the highest level and the Expert badges", async () => {
  const { fromRoles } = await import("./discord.ts");
  assert.deepEqual(fromRoles(["978783760608804894", "978784437670137946", "985487322713817121"]), { level: "officer", quals: ["navy-expert"] });
  assert.deepEqual(fromRoles([]), { level: undefined, quals: [] });
});
