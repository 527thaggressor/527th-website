import { test } from "node:test";
import assert from "node:assert/strict";
import { squawks, seatSquawk, flightMask, packMask, flightCodes, modes1, freeFlightCodes } from "./squawk.ts";
import { atoLines, seatInfo } from "./ato.ts";
import { sideOpen, unlockAt, seats, type OpData, type OpFlight } from "./ops.ts";

const fl = (id: string, p: Partial<OpFlight> = {}): OpFlight => ({ id, coal: "blue", aircraft: "F/A-18C", name: "Enfield", number: 1, size: 4, task: "BARCAP", ...p });
const base = (p: Partial<OpData> = {}): OpData => ({ v: 2, kind: "operation", coals: ["blue"], fixed: [], dyn: [], support: [], files: [], mods: [], holdMin: 120, debrief: false, changes: [], ...p });

test("squawk: packages take digits in order, flights from 01, seat = position", () => {
  const op = base({ packs: [{ id: "A", coal: "blue", name: "Alpha" }, { id: "B", coal: "blue", name: "Bravo" }],
    fixed: [fl("e", { pack: "A" }), fl("c", { pack: "A", name: "Colt" }), fl("h", { pack: "B", name: "Hawg" })] });
  const m = squawks(op, [{ key: "o1", coal: "blue", pack: "A" }]);
  assert.equal(seatSquawk(m, "e", 0), "1011");
  assert.equal(seatSquawk(m, "c", 3), "1024");
  assert.equal(flightMask(m, "o1"), "103X");
  assert.equal(packMask(m, "B"), "2XXX");
  assert.equal(seatSquawk(m, "h", 1), "2012");
});
test("squawk: manual package digit and manual flight digits", () => {
  const op = base({ packs: [{ id: "A", coal: "blue", name: "Alpha" }, { id: "B", coal: "blue", name: "Bravo", p: 3 }],
    fixed: [fl("e", { pack: "A", sq: "05" }), fl("c", { pack: "A" }), fl("h", { pack: "B" })] });
  const m = squawks(op);
  assert.equal(m.flight.e, "105");
  assert.equal(m.flight.c, "101");
  assert.equal(m.pack.B, "3");
  assert.equal(m.flight.h, "301");
  assert.ok(!freeFlightCodes(op, "c").includes("05"));
});
test("squawk: reserved ranges never come out", () => {
  assert.ok(!flightCodes(1, false).some((c) => c.startsWith("2")));      // 12xx
  assert.equal(flightCodes(0, false)[0], "10");                           // 0001-0077
  assert.ok(!flightCodes(4, true).some((c) => c.startsWith("4")));        // 44xx
  assert.deepEqual(flightCodes(7, true), []);                             // 74xx-77xx
  assert.equal(flightCodes(1, false).length, 23);
  for (let p = 0; p < 8; p++) for (const hi of [false, true]) for (const c of flightCodes(p, hi)) {
    for (let n = 1; n <= 7; n++) {
      const code = `${p}${c}${n}`;
      assert.ok(!["7500", "7600", "7700", "7777", "7776", "7601", "7400", "1200", "2000", "1000", "7000"].includes(code), code);
    }
  }
});
test("squawk: flights outside packages get their own digit; second half after eight packages", () => {
  const packs = Array.from({ length: 9 }, (_, i) => ({ id: `p${i}`, coal: "blue" as const, name: `P${i}` }));
  const m = squawks(base({ packs, fixed: [fl("x"), fl("y", { pack: "p8" })] }));
  assert.equal(m.pack.p7, "0");
  assert.equal(m.pack.p8, "1");
  assert.equal(m.flight.y, "141");
  assert.equal(m.pack._blue, "2");
});
test("mode 1: from the primary task, typed tasks get the spare codes", () => {
  const op = base({ fixed: [fl("a"), fl("b", { task: "SEAD" }), fl("c", { task: "Pattuglia mare" }), fl("d", { task: "pattuglia mare" }), fl("e", { task: "AWACS" })] });
  const m = modes1(op, [{ key: "o", task: "CAS" }], (t) => t === "AWACS");
  assert.deepEqual(m, { a: "10", b: "21", c: "60", d: "60", e: "03", o: "22" });
});
test("ATO line and seat info", () => {
  const start = Date.UTC(2026, 11, 17, 20, 0);
  const lines = atoLines({ oper: "Silent Strait 2026", day: 10, unit: "527th Aggressor Sqn", start, end: start + 3 * 3600_000, pack: "Alpha", callsign: "Enfield 1", slot: 0, aircraft: "F/A-18C", size: 4, task: "BARCAP", mode1: "10", squawk: "1011" });
  assert.equal(lines[0], "OPER/SILENT STRAIT 2026//");
  assert.equal(lines[2], "PERIOD/FROM:172000ZDEC2026/TO:172300ZDEC2026//");
  assert.equal(lines[5], "MSNACFT/4/ACTYP:FA18C/ENFIELD11/-/-/1:10/3:1011/4:ON//");
  const op = base({ packs: [{ id: "A", coal: "blue", name: "Alpha", mc: "e" }], fixed: [fl("e", { pack: "A" })], hours: 3 });
  const s = seatInfo({ title: "x", date: new Date(start).toISOString(), op }, [], "e", 0)!;
  assert.equal(s.squawk, "1011");
  assert.equal(s.mode1, "10");
  assert.equal(s.mc, "Enfield 1-1");
  assert.ok(s.mcMe);
});
test("PvP unlock: mission end, campaign closed, date, never, whole campaign", () => {
  const d = "2026-12-17T20:00:00Z", end = Date.parse(d) + 2 * 3600_000;
  assert.equal(unlockAt(base({ hours: 2 }), d), end);
  assert.equal(unlockAt(base({ unlock: { when: "never" } }), d), null);
  const camp = { name: "SS", day: 1 };
  assert.equal(unlockAt(base({ campaign: camp, unlock: { when: "campaign" } }), d), null);
  assert.equal(unlockAt(base({ campaign: camp, unlock: { when: "campaign" }, campaignClosed: "2026-12-20T00:00:00Z" }), d), Date.parse("2026-12-20T00:00:00Z"));
  const day1 = base({ campaign: camp, unlock: { when: "date", at: "2026-12-18T00:00:00Z", scope: "campaign" } });
  const day2 = base({ campaign: { name: "SS", day: 2 }, unlock: { when: "never" } });
  assert.equal(sideOpen(day2, d, [{ date: d, op: day1 }], Date.parse("2026-12-19T00:00:00Z")), true);
  assert.equal(sideOpen(day2, d, [{ date: d, op: day1 }], Date.parse("2026-12-17T00:00:00Z")), false);
});
test("seats: dynamic rules per package add up", () => {
  const op = base({ dyn: [{ coal: "blue", max: 2, perFlight: 2, aircraft: [], pack: "A" }, { coal: "blue", max: 1, perFlight: 4, aircraft: [] }] });
  assert.equal(seats(op, "blue", [], 0).total, 8);
});
