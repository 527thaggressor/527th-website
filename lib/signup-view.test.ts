import { test } from "node:test";
import assert from "node:assert/strict";
import { compose } from "./signup-view.ts";
import type { SquadEvent } from "./data.ts";

const ev = { id: "x", title: "X", type: "operation", date: "2026-12-02T20:00:00Z", theatre: "Sinai", mode: "dynamic",
  flights: [{ name: "Colt", number: 1, aircraft: "F-16C", task: "SEAD", size: 2, pilots: ["Spin"] }],
  rsvp: { yes: ["Spin", "Ned"], maybe: [], no: [] } } as SquadEvent;

test("site sign-ups fill free slots and extra flights", () => {
  const v = compose(ev, {
    rows: [{ id: "1", name: "ienatom", rsvp: "yes", reserve: false, flight: "b0", slot: 1, aircraft: null },
      { id: "2", name: "Parro", rsvp: "yes", reserve: false, flight: "k1", slot: 0, aircraft: null }],
    flights: [{ key: "k1", name: "Uzi", number: 3, aircraft: "F/A-18C", task: "Strike", size: 2, by: "2" }],
  }, { id: "1", name: "ienatom" });
  assert.deepEqual(v.flights[0].slots.map((s) => s.pilot), ["Spin", "ienatom"]);
  assert.equal(v.flights[0].slots[1].mine, true);
  assert.deepEqual(v.flights[1].slots.map((s) => s.pilot), ["Parro", null]);
  assert.deepEqual(v.rsvp.yes, ["Spin", "Ned", "ienatom", "Parro"]);
});

test("a preset pilot who signed up on the site moves", () => {
  const v = compose(ev, { rows: [{ id: "9", name: "spin", rsvp: "no", reserve: false, flight: null, slot: null, aircraft: null }], flights: [] });
  assert.deepEqual(v.flights[0].slots.map((s) => s.pilot), [null, null]);
  assert.deepEqual(v.rsvp, { yes: ["Ned"], maybe: [], no: ["spin"] });
});
