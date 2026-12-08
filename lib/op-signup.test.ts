import { test } from "node:test";
import assert from "node:assert/strict";
import { planOp, holdUntil, mayJoin, type OpState } from "./op-signup.ts";
import type { SquadEvent } from "./data.ts";

const start = new Date(Date.now() + 3 * 864e5).toISOString();
const ev = (coals: ("blue" | "red")[] = ["blue", "red"]): SquadEvent => ({ id: "e", title: "t", type: "operation", date: start, theatre: "", mode: "fixed", flights: [], access: [],
  op: { v: 2, kind: "operation", coals, fixed: [{ id: "b1", coal: "blue", aircraft: "F-16C", name: "Viper", number: 1, size: 2, task: "SWEEP" }, { id: "r1", coal: "red", aircraft: "MiG-29A", name: "Shark", number: 1, size: 2, task: "INTERCEPT" }],
    dyn: [{ coal: "red", max: 1, perFlight: 2, aircraft: [] }], support: [], files: [], mods: [], holdMin: 120, debrief: false, changes: [] } });
const empty: OpState = { rows: [], flights: [], reserves: [], holds: [] };
const me = { id: "1", name: "ienatom" };

test("PvP: the coalition is for good", () => {
  const p = planOp(ev(), empty, me, { act: "take", flight: "b1", slot: 0 });
  assert.ok(p.ok && p.row.coal === "blue");
  const st: OpState = { ...empty, rows: [{ ...(p.ok ? p.row : ({} as never)) }] };
  const q = planOp(ev(), st, me, { act: "take", flight: "r1", slot: 0 });
  assert.deepEqual(q, { ok: false, error: "coal" });
});
test("a freed seat with a reserve is held, and only the reserve can take it", () => {
  const st: OpState = { ...empty, rows: [{ id: "1", name: "ienatom", rsvp: "yes", reserve: false, flight: "b1", slot: 0, aircraft: null, coal: "blue" }], reserves: [{ target: "b1", user: "2", name: "Parro", at: "x" }] };
  const p = planOp(ev(), st, me, { act: "leave" });
  assert.ok(p.ok && p.freed?.target === "b1");
  const until = holdUntil(ev().op!, start)!;
  const held: OpState = { ...empty, holds: [{ target: "b1", slot: 0, user: "2", until }] };
  assert.deepEqual(planOp(ev(), held, { id: "3", name: "x" }, { act: "take", flight: "b1", slot: 0 }), { ok: false, error: "held" });
  assert.ok(planOp(ev(), held, { id: "2", name: "Parro" }, { act: "take", flight: "b1", slot: 0 }).ok);
});
test("hold never past 15 minutes before the start", () => {
  const soon = new Date(Date.now() + 30 * 60_000).toISOString();
  const u = Date.parse(holdUntil(ev().op!, soon)!);
  assert.ok(Math.abs(u - (Date.parse(soon) - 15 * 60_000)) < 1000);
  assert.equal(holdUntil(ev().op!, new Date(Date.now() + 10 * 60_000).toISOString()), null);
});
test("dynamic flights: limit and allowed coalition", () => {
  const open = { aircraft: "MiG-29A", name: "Bear", number: 2, size: 2, pos: 1 };
  const p = planOp(ev(), empty, me, { act: "open", coal: "red", open });
  assert.ok(p.ok && p.flight?.coal === "red");
  const full: OpState = { ...empty, flights: [{ key: "o1", name: "Bear", number: 3, aircraft: "MiG-29A", task: "x", size: 2, by: "9", coal: "red" }] };
  assert.deepEqual(planOp(ev(), full, me, { act: "open", coal: "red", open }), { ok: false, error: "full" });
  assert.deepEqual(planOp(ev(), empty, me, { act: "open", coal: "blue", open }), { ok: false, error: "bad" });
});
test("who may join", () => {
  assert.ok(mayJoin(ev(), "aggressor"));
  assert.ok(!mayJoin(ev(), "guest"));
  assert.ok(!mayJoin({ ...ev(), access: ["978788184618061904"] }, "aggressor"));
  // Guests only where one of their groups is invited (Tommy 8/12: before, a guest could join anything).
  assert.ok(!mayJoin({ ...ev(), access: ["1067424482890891344"] }, "guest"));
  assert.ok(!mayJoin({ ...ev(), access: ["1067424482890891344"] }, "guest", ["1245443080304463935"]));
  assert.ok(mayJoin({ ...ev(), access: ["1067424482890891344"] }, "guest", ["1067424482890891344"]));
});
test("seats kept for the squadron or one group", () => {
  const FD = "1067424482890891344";
  const e = ev(["blue"]);
  e.op!.fixed = [{ ...e.op!.fixed[0], for: FD }, { ...e.op!.fixed[0], id: "b2", for: "527" }];
  const guest = { id: "5", name: "donkey", level: "guest", roles: [FD] };
  const agg = { id: "6", name: "spin", level: "aggressor", roles: [] };
  assert.ok(planOp(e, empty, guest, { act: "take", flight: "b1", slot: 0 }).ok);
  assert.deepEqual(planOp(e, empty, guest, { act: "take", flight: "b2", slot: 0 }), { ok: false, error: "reserved" });
  assert.deepEqual(planOp(e, empty, agg, { act: "take", flight: "b1", slot: 0 }), { ok: false, error: "reserved" });
  assert.deepEqual(planOp(e, empty, guest, { act: "reserve", target: "b2", on: true }), { ok: false, error: "reserved" });
  assert.ok(planOp(e, empty, agg, { act: "take", flight: "b2", slot: 0 }).ok);
});

test("editor/admin move: may change coalition and ignore holds", () => {
  const st = { ...empty, rows: [{ id: "1", name: "Freccia", rsvp: "yes", reserve: false, flight: "b1", slot: 0, aircraft: null, coal: "blue" }] } as typeof empty;
  assert.deepEqual(planOp(ev(), st, me, { act: "take", flight: "r1", slot: 0 }), { ok: false, error: "coal" });
  const p = planOp(ev(), st, me, { act: "take", flight: "r1", slot: 0 }, Date.now(), true);
  assert.ok(p.ok && p.row.coal === "red" && p.row.flight === "r1");
});
