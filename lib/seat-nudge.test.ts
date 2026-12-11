import { test } from "node:test";
import assert from "node:assert/strict";
import { seatExpected, freeSeats, seatDeadline, nudgeDue, seatless } from "./seat-nudge.ts";
import type { OpData } from "./ops.ts";

const op = (p: Partial<OpData> = {}): OpData => ({
  v: 2, kind: "operation", coals: ["blue"], fixed: [{ id: "f1", coal: "blue", aircraft: "F-16C", name: "Viper", number: 1, size: 4, task: "SEAD" }],
  dyn: [], support: [{ id: "a", coal: "blue", role: "AWACS", callsign: "Magic", station: "" }], files: [], mods: [], holdMin: 120, debrief: false, changes: [],
  seatBy: { after: 48, before: 24 }, ...p,
});
const H = 3600_000;
// Saturday 12/12/2026 10:00 in Rome = 09:00Z.
const SAT10 = Date.parse("2026-12-12T09:00:00Z");

test("only with prepared seats", () => {
  assert.equal(seatExpected(op()), true);
  assert.equal(seatExpected(op({ dyn: [{ coal: "blue", max: null, perFlight: 2, aircraft: [] }] })), false);
  assert.equal(seatExpected(op({ fixed: [], support: [] })), false);
  assert.equal(seatExpected(undefined), false);
});

test("free seats and who is seatless", () => {
  const st = { rows: [{ id: "1", name: "a", rsvp: "yes", reserve: false, flight: "f1", slot: 0, aircraft: null }, { id: "2", name: "b", rsvp: "yes", reserve: false, flight: "s:a", slot: 0, aircraft: null }], flights: [] };
  assert.equal(freeSeats(op(), st), 3);
  assert.equal(seatless({ rsvp: "yes", flight: null, reserve: false }), true);
  assert.equal(seatless({ rsvp: "yes", flight: null, reserve: true }), false);
  assert.equal(seatless({ rsvp: "maybe", flight: null, reserve: false }), false);
});

test("deadline: the first of the two wins; off or none = no deadline", () => {
  const start = new Date(SAT10 + 7 * 24 * H).toISOString();
  assert.equal(seatDeadline(op(), start, SAT10), SAT10 + 48 * H);
  const soon = new Date(SAT10 + 30 * H).toISOString();
  assert.equal(seatDeadline(op(), soon, SAT10), SAT10 + 6 * H);
  assert.equal(seatDeadline(op({ seatBy: { off: true, after: 48, before: 24 } }), start, SAT10), null);
  assert.equal(seatDeadline(op({ seatBy: { after: null, before: null } }), start, SAT10), null);
  assert.equal(seatDeadline(op({ seatBy: undefined }), start, SAT10), null);
});

test("reminders every 24 h, never at night, the last one 3 h before", () => {
  const dl = SAT10 + 48 * H;
  assert.equal(nudgeDue(SAT10 + 2 * H, SAT10, dl), null);
  assert.equal(nudgeDue(SAT10 + 24 * H, SAT10, dl), "day");
  assert.equal(nudgeDue(SAT10 + 30 * H, SAT10, dl, { last: new Date(SAT10 + 24 * H).toISOString() }), null);
  // 03:00 in Rome: waits for the morning.
  assert.equal(nudgeDue(Date.parse("2026-12-14T02:00:00Z"), SAT10 - 20 * H, Date.parse("2026-12-15T20:00:00Z")), null);
  assert.equal(nudgeDue(dl - 2 * H, SAT10, dl, { last: new Date(SAT10 + 24 * H).toISOString() }), "final");
  assert.equal(nudgeDue(dl - 1 * H, SAT10, dl, { last: new Date(dl - 2 * H).toISOString(), final: true }), null);
  assert.equal(nudgeDue(dl + H, SAT10, dl), null);
});
