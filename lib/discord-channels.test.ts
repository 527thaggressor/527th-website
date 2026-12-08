import { test } from "node:test";
import assert from "node:assert/strict";
import { channelPerms, missingPerms, targetsOf, grouped, P, type DChannel } from "./discord-channels.ts";
import { postsOf, pendingPost } from "./discord-events.ts";

const G = "100000000000000001", BOT = "200000000000000002", ROLE = "300000000000000003";
const base = { guild: G, everyone: G, member: BOT, memberRoles: [ROLE] };

test("bot permissions: roles, then the channel's overwrites", () => {
  const roles = [{ id: G, permissions: String(P.VIEW | P.HISTORY) }, { id: ROLE, permissions: String(P.SEND | P.EMBED) }];
  assert.deepEqual(missingPerms(channelPerms({ ...base, roles, overwrites: [] })), []);
  // A private channel: @everyone can't see it, the bot's role can.
  const priv = [{ id: G, type: 0 as const, allow: "0", deny: String(P.VIEW) }];
  assert.deepEqual(missingPerms(channelPerms({ ...base, roles, overwrites: priv })), ["View Channel"]);
  assert.deepEqual(missingPerms(channelPerms({ ...base, roles, overwrites: [...priv, { id: ROLE, type: 0, allow: String(P.VIEW), deny: "0" }] })), []);
  assert.deepEqual(missingPerms(channelPerms({ ...base, roles, overwrites: [{ id: BOT, type: 1, allow: "0", deny: String(P.SEND) }] })), ["Send Messages"]);
  assert.deepEqual(missingPerms(channelPerms({ ...base, roles: [{ id: ROLE, permissions: String(P.ADMIN) }], overwrites: priv })), []);
});

test("the event's channels, else the defaults, else the first", () => {
  const list = [{ id: "a", def: true }, { id: "b", def: false }, { id: "c", def: true }];
  assert.deepEqual(targetsOf(undefined, list), ["a", "c"]);
  assert.deepEqual(targetsOf(["b", "gone"], list), ["b"]);
  assert.deepEqual(targetsOf(["gone"], list), ["a", "c"]);
  assert.deepEqual(targetsOf([], [{ id: "a", def: false }]), ["a"]);
});

test("servers: ours first, then by name; channels by section", () => {
  const ch = (id: string, guild: string, guildName: string, name: string, categoryName?: string, env?: boolean): DChannel => ({ id, guild, guildName, name, categoryName, env, def: false, ok: true });
  const g = grouped([ch("1", "fd", "Flying Donkeys", "joint"), ch("2", "527", "527th", "eventi", "Operazioni", true), ch("3", "527", "527th", "silent-strait", "Campagne"), ch("4", "ab", "Alpha", "x")]);
  assert.deepEqual(g.map((x) => x.guildName), ["527th", "Alpha", "Flying Donkeys"]);
  assert.deepEqual(g[0].channels.map((c) => c.name), ["silent-strait", "eventi"]);
});

test("older events keep their post; a channel waits for its post unless deleted by hand", () => {
  assert.deepEqual(postsOf({ channel: "a", message: "m" }), { a: { message: "m", removed: undefined } });
  assert.deepEqual(postsOf({ channel: "a", removed: true }), { a: { message: undefined, removed: true } });
  assert.equal(pendingPost({ channel: "a", message: "m" }, ["a"]), false);
  assert.equal(pendingPost({ channel: "a", message: "m" }, ["a", "b"]), true);
  assert.equal(pendingPost({ posts: { a: { removed: true } } }, ["a"]), false);
});

test("medal channels are not offered for events", async () => {
  const { eventChannels, eventServers, targetsOf } = await import("./discord-channels.ts");
  const list = [{ id: "a", def: false }, { id: "m", def: true, medals: true }];
  assert.deepEqual(eventChannels(list).map((c) => c.id), ["a"]);
  assert.deepEqual(targetsOf(undefined, eventChannels(list)), ["a"]);
  assert.deepEqual(eventServers([{ guild: "g", channels: [{ id: "m", medals: true }] }]), []);
});
