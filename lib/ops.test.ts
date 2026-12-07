import { test } from "node:test";
import assert from "node:assert/strict";
import { seats, seatLabel, canOpen, isOver, noticesFor, flightsTouched, eventFolder, coalRule, missionRule, type OpData, type OpFlight } from "./ops.ts";

const fl = (id: string, coal: "blue" | "red", size = 4): OpFlight => ({ id, coal, aircraft: "F-16C", name: "Colt", number: 1, size, task: "SEAD" });
const base = (p: Partial<OpData> = {}): OpData => ({ v: 2, kind: "operation", coals: ["blue"], fixed: [], dyn: [], support: [], files: [], mods: [], holdMin: 120, debrief: false, changes: [], ...p });

test("seats: fixed, limited dynamic, unlimited dynamic", () => {
  assert.equal(seatLabel(seats(base({ fixed: [fl("a", "blue"), fl("b", "blue", 2)] }), "blue", [], 3)), "3/6");
  assert.equal(seatLabel(seats(base({ fixed: [fl("a", "blue")], dyn: [{ coal: "blue", max: 2, perFlight: 4, aircraft: [] }] }), "blue", [], 5)), "5/12");
  assert.equal(seatLabel(seats(base({ dyn: [{ coal: "blue", max: null, perFlight: 4, aircraft: [] }] }), "blue", [], 7)), "7");
  assert.equal(seats(base({ fixed: [fl("a", "red")] }), "blue", [], 0).total, 0);
});
test("files: coalition files only for that coalition until the end", () => {
  const f = { id: "1", name: "x.pdf", vis: "red" as const, src: "ftp" as const, path: "" };
  assert.equal(canOpen(f, "blue", false, false), false);
  assert.equal(canOpen(f, "red", false, false), true);
  assert.equal(canOpen(f, "blue", true, false), true);
  assert.equal(canOpen(f, null, false, true), true);
  assert.equal(isOver("2026-12-01T20:00Z", null, Date.parse("2026-12-02T01:59Z")), false);
  assert.equal(isOver("2026-12-01T20:00Z", null, Date.parse("2026-12-02T02:00Z")), true);
  assert.equal(isOver("2026-12-01T20:00Z", 2, Date.parse("2026-12-01T22:00Z")), true);
});
test("edits notify briefings, time and flights only", () => {
  const a = { date: "2026-12-09T20:00Z", data: base({ fixed: [fl("a", "blue")], files: [{ id: "f1", name: "b.pdf", vis: "all", slot: "brief", src: "ftp", path: "" }] }) };
  assert.deepEqual(noticesFor(a, { ...a, data: { ...a.data, mods: [{ name: "A-4E" }] } }), []);
  assert.deepEqual(noticesFor(a, { ...a, date: "2026-12-09T21:00Z" }), ["time"]);
  assert.deepEqual(noticesFor(a, { ...a, data: { ...a.data, files: [{ id: "f2", name: "b2.pdf", vis: "all", slot: "brief", src: "ftp", path: "" }] } }), ["brief"]);
  assert.deepEqual(flightsTouched([fl("a", "blue"), fl("b", "blue")], [{ ...fl("a", "blue"), size: 2 }]), ["a", "b"]);
});
test("folders and coalition rules", () => {
  assert.equal(eventFolder("Training: rifornimento"), "Operazioni/Training rifornimento");
  assert.equal(eventFolder("x", { name: "Silent Strait", day: 11 }), "Operazioni/Silent Strait - Day 11");
  assert.deepEqual(coalRule("operation", ["blue", "red"], "PvE"), { coals: ["blue", "red"], missionKind: "PvP", why: "pvp" });
  assert.deepEqual(coalRule("training", ["blue", "red"], "Training"), { coals: ["blue", "red"], missionKind: "Training" });
  assert.deepEqual(missionRule("PvE", ["blue", "red"]), { coals: ["blue"], why: "dropRed" });
  // training keeps PvE/PvP when the coalitions change; red alone is a valid PvE
  assert.deepEqual(coalRule("training", ["blue", "red"], "PvE"), { coals: ["blue", "red"], missionKind: "PvP", why: "pvp" });
  assert.deepEqual(coalRule("operation", ["red"], "PvP"), { coals: ["red"], missionKind: "PvE", why: "pve" });
  assert.deepEqual(missionRule("PvP", ["red"]), { coals: ["blue", "red"], why: "addRed" });
  assert.deepEqual(missionRule("Training", ["blue", "red"]), { coals: ["blue", "red"] });
});

test("owned aircraft across module and DCS names", async () => {
  const { ownsAircraft } = await import("./ops.ts");
  assert.ok(ownsAircraft("MiG-21bis", ["MiG-21"]));
  assert.ok(ownsAircraft("AJS-37 Viggen", ["Viggen"]));
  assert.ok(ownsAircraft("Mirage F1", ["F1"]));
  assert.ok(!ownsAircraft("F-14A", ["F1"]));
  assert.ok(ownsAircraft("F-14B", ["F-14A/B"]));
  assert.ok(ownsAircraft("UH-1H", ["UH-1"]));
  assert.ok(ownsAircraft("M-2000C", ["M2000C"]));
  assert.ok(!ownsAircraft("F-16C", ["F/A-18C"]));
});

test("PvP: both sides only for the editor and who is on «Vede tutto» (Tommy 7/12)", async () => {
  const { seesAll, allFiles } = await import("./ops.ts");
  const op = { editor: "1", coals: ["blue", "red"] as ("blue" | "red")[], seeAll: { users: ["2"], roles: ["R"] } };
  assert.equal(seesAll(op, { id: "1" }), true);
  assert.equal(seesAll(op, { id: "2" }), true);
  assert.equal(seesAll(op, { id: "3", level: "officer" }), false);
  assert.equal(seesAll(op, { id: "4", roles: ["R"] }), true);
  assert.equal(seesAll({ ...op, seeAll: { staff: true } }, { id: "3", level: "warrant" }), true);
  // officers not signed up: everything in PvE, only their side's rules in PvP
  assert.equal(allFiles(op, { id: "3", level: "officer" }, null), false);
  assert.equal(allFiles({ ...op, coals: ["blue"] }, { id: "3", level: "officer" }, null), true);
});

test("a restricted wizard keeps the hidden coalition files and the list", async () => {
  const { forWizard, keepHidden } = await import("./see-all.ts");
  const f = (id: string, vis: "all" | "blue" | "red") => ({ id, name: id, vis, src: "ftp" as const, path: id, folder: "file" as const });
  const op = { v: 2 as const, kind: "campaign" as const, coals: ["blue", "red"] as ("blue" | "red")[], fixed: [], dyn: [], support: [], files: [f("a", "all"), f("b", "blue"), f("r", "red")], mods: [], holdMin: 120, debrief: false, changes: [], editor: "1", seeAll: { users: ["2"] } };
  const e = forWizard({ draft: { files: op.files, seeAll: op.seeAll }, event: { op } }, false);
  assert.deepEqual((e.event.op!.files).map((x) => x.id), ["a"]);
  assert.equal(e.event.op!.seeAll, undefined);
  assert.equal((e.draft as { seeAll?: unknown }).seeAll, undefined);
  const next = { ...op, files: [f("a", "all"), f("n", "all")], seeAll: undefined }, draft: Record<string, unknown> = { files: next.files };
  keepHidden(next, draft, { op, draft: { files: op.files, seeAll: op.seeAll } });
  assert.deepEqual(next.files.map((x) => x.id), ["a", "n", "b", "r"]);
  assert.deepEqual(next.seeAll, { users: ["2"] });
});
