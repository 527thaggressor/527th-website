import { test } from "node:test";
import assert from "node:assert/strict";
import { planFlightEdit } from "./flight-edit.ts";
import type { OpData } from "./ops.ts";
import type { SignupState } from "./db/signups.ts";

const op = { v: 2, kind: "operation", coals: ["blue"], fixed: [{ id: "f1", coal: "blue", aircraft: "F-16C", name: "Viper", number: 1, size: 4, task: "SEAD" }],
  dyn: [{ coal: "blue", aircraft: ["F/A-18C", "F-16C"], perFlight: 4 }], support: [], files: [], mods: [], holdMin: 120, debrief: false, changes: [] } as unknown as OpData;
const row = (id: string, slot: number) => ({ id, name: id, rsvp: "yes", reserve: false, flight: "o1", slot, aircraft: null, coal: "blue" });
const st = (rows = [row("tom", 0)]): SignupState => ({ rows, flights: [{ key: "o1", name: "Novel", number: 6, aircraft: "F/A-18C", task: "CAP", size: 4, by: "tom", coal: "blue" }] });

test("alone in the flight: everything changes at once", () => {
  const r = planFlightEdit(op, st(), "tom", false, "o1", { aircraft: "F-16C", task: "SEAD", objective: "Bandar" });
  assert.ok(r.ok);
  assert.deepEqual(r.now, { objective: "Bandar", aircraft: "F-16C", task: "SEAD" });
  assert.equal(r.ask, undefined);
});

test("others in the flight: aircraft and task become a request, the rest changes", () => {
  const r = planFlightEdit(op, st([row("tom", 0), row("ghost", 1)]), "tom", false, "o1", { aircraft: "F-16C", task: "SEAD", number: 7 });
  assert.ok(r.ok);
  assert.deepEqual(r.now, { number: 7 });
  assert.deepEqual(r.ask, { aircraft: "F-16C", task: "SEAD" });
});

test("staff change at once and the others are told", () => {
  const r = planFlightEdit(op, st([row("tom", 0), row("ghost", 1)]), "ned", true, "o1", { aircraft: "F-16C" });
  assert.ok(r.ok);
  assert.equal(r.now.aircraft, "F-16C");
  assert.deepEqual(r.told, ["tom", "ghost"]);
});

test("not the opener, not staff: refused; seats never below the ones taken; callsign not twice", () => {
  assert.deepEqual(planFlightEdit(op, st(), "ghost", false, "o1", { objective: "x" }), { ok: false, error: "forbidden" });
  assert.deepEqual(planFlightEdit(op, st([row("tom", 0), row("ghost", 2)]), "tom", false, "o1", { size: 2 }), { ok: false, error: "size" });
  assert.deepEqual(planFlightEdit(op, st(), "tom", false, "o1", { name: "Viper", number: 1 }), { ok: false, error: "taken" });
  assert.deepEqual(planFlightEdit(op, st(), "tom", false, "o1", { aircraft: "A-10C II" }), { ok: false, error: "bad" });
});

test("secondary task (Tommy 21/12): set alone, asked with others, equal to the primary = none", () => {
  const a = planFlightEdit(op, st(), "tom", false, "o1", { task2: "SEAD" });
  assert.ok(a.ok);
  assert.deepEqual(a.now, { task2: "SEAD" });
  const b = planFlightEdit(op, st([row("tom", 0), row("ghost", 1)]), "tom", false, "o1", { task2: "SEAD" });
  assert.ok(b.ok);
  assert.deepEqual(b.ask, { aircraft: "F/A-18C", task: "CAP", task2: "SEAD" });
  const c = planFlightEdit(op, st(), "tom", false, "o1", { task2: "CAP" });
  assert.ok(c.ok);
  assert.deepEqual(c.now, {});
});
