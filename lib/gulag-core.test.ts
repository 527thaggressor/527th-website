import { test } from "node:test";
import assert from "node:assert/strict";
import { arrestsFrom, nextState, due, releaseAt, daysLeft, countdown, plateDate, releaseText } from "./gulag-core.ts";

test("arrests come from MEE6's announcements, latest one wins", () => {
  const msgs = [
    { timestamp: "2026-09-20T16:23:00.000Z", embeds: [{ description: "<@!401367927003283468> e' stato spedito nel Gulag! ⛓️<:VVS:1066842879756079104>" }], author: { bot: true } },
    { timestamp: "2026-07-09T10:00:00.000Z", embeds: [{ description: "<@!401367927003283468> e' stato spedito nel Gulag! ⛓️" }], author: { bot: true } },
    { timestamp: "2026-09-20T17:00:00.000Z", embeds: [{ description: "<@!401367927003283468> e' stato liberato dal Gulag! 🆓🔓" }], author: { bot: true } },
    { timestamp: "2026-10-02T09:43:00.000Z", content: "<@222458002056282112> e' stato spedito nel Gulag", author: { bot: false } },
  ];
  assert.deepEqual(arrestsFrom(msgs), { "401367927003283468": "2026-09-20T16:23:00.000Z" });
});

test("state keeps the old arrest time, uses the announcement for new ones, else now", () => {
  const now = "2026-12-10T12:00:00.000Z";
  const s = nextState({ a: { since: "2026-12-01T00:00:00.000Z" }, gone: { since: "2026-11-01T00:00:00.000Z" } }, ["a", "b", "c", "d"], { b: "2026-12-10T08:00:00.000Z", a: "2026-12-09T00:00:00.000Z", d: "2026-10-05T08:00:00.000Z" }, now);
  // d: an announcement from an earlier arrest does not count (else released on sight)
  assert.deepEqual(s, { a: { since: "2026-12-01T00:00:00.000Z" }, b: { since: "2026-12-10T08:00:00.000Z" }, c: { since: now }, d: { since: now } });
});

test("release after the set days", () => {
  const s = { a: { since: "2026-11-01T00:00:00.000Z" }, b: { since: "2026-12-01T00:00:00.000Z" } };
  assert.equal(releaseAt(s.a.since, 30), "2026-12-01T00:00:00.000Z");
  assert.deepEqual(due(s, 30, "2026-12-10T00:00:00.000Z"), ["a"]);
  assert.equal(daysLeft("2026-12-31T00:00:00.000Z", Date.parse("2026-12-10T12:00:00.000Z")), 20);
  assert.equal(releaseText("2026-12-31T00:00:00.000Z", Date.parse("2026-12-10T12:00:00.000Z"), false), "Rilascio tra 20 giorni");
  assert.equal(releaseText("2026-12-11T13:00:00.000Z", Date.parse("2026-12-10T12:00:00.000Z"), false), "Rilascio tra 1 giorno");
  assert.equal(releaseText("2026-12-10T20:00:00.000Z", Date.parse("2026-12-10T12:00:00.000Z"), true), "Release within a day");
  assert.deepEqual(countdown("2026-12-11T01:02:03.000Z", Date.parse("2026-12-10T00:00:00.000Z")), { d: 1, h: 1, m: 2, s: 3 });
  assert.equal(plateDate("2026-12-09T23:30:00.000Z"), "10.12.2026");
});
