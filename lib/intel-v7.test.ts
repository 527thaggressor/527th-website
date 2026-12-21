import { test } from "node:test";
import assert from "node:assert/strict";
import { affOf, cleanMap, fcatOf, mapFor, homesOf, type MEl } from "./intel-map.ts";
import { fleetCode, groundSym, seaSym, airSym } from "./nato.ts";
import { parseLua, groupsFromMission, groupEls, groupCat, realign, tickedByDefault } from "./map-import.ts";
import { fleetClusters } from "./map-draw.ts";
import { THEATRES } from "./dcs-maps.ts";
import { DEFAULT_VIEW } from "./intel-map.ts";

test("frame by viewer: blue for one side is hostile for the other; neutral stays neutral", () => {
  const sam: MEl = { id: "s", vis: "all", t: "threat", at: [25, 55], unit: "", cat: "sam", own: "red" };
  assert.equal(affOf(sam, "blue"), "h");
  assert.equal(affOf(sam, "red"), "f");
  assert.equal(affOf({ ...sam, own: "neutral" }, "blue"), "n");
  assert.equal(affOf({ ...sam, own: undefined }, "red"), "h");   // older maps: units are hostile
});

test("fleet codes from what the fleet holds", () => {
  assert.equal(fleetCode(["CVN", "CG", "DD"]), "CSG");
  assert.equal(fleetCode(["LHA", "DD"]), "ARG");
  assert.equal(fleetCode(["DD", "FF"]), "SAG");
  assert.equal(fleetCode(["MER", "MER"]), "CONV");
  assert.equal(fleetCode(["SS", "SS"]), "SUB");
});

test("symbols draw for every frame", () => {
  for (const a of ["f", "h", "n"] as const) {
    assert.match(groundSym("sam", a, "#f00"), /<path/);
    assert.match(seaSym("CVN", a, "#f00", {}, { crs: 90 }), /CVN/);
    assert.match(airSym("K", a, "#f00"), />K</);
  }
});

test("cleanMap keeps the new fields and migrates home / alt", () => {
  const m = cleanMap({ on: true, home: "Al Dhafra", alt: "Al Minhad", off: ["miz", "x"], fleets: [{ id: "f1", code: "CSG" }],
    view: { size: 9, style: "sand", dark: 0.3, fleet: 1, colors: "std" },
    els: [{ id: "a", t: "asset", vis: "all", at: [25, 55], kind: "ship", cls: "CVN", fleet: "f1", own: "blue", bo: 0.5, co: 0.2, sz: 1.5, hide: ["t", "z"], chan: "Black 45", brc: 45, from: "miz", miz: "CSG-1", dcs: "CVN-71" },
      { id: "b", t: "asset", vis: "all", at: [25, 55], kind: "air", role: "K", orbit: { side: "L", crs: 270, leg: 25 } },
      { id: "c", t: "threat", vis: "all", at: [25, 55], unit: "", cat: "armor", units: [{ type: "T-72B", n: 4 }] }] })!;
  assert.deepEqual(homesOf(m), ["Al Dhafra"]);
  assert.deepEqual(m.alts, ["Al Minhad"]);
  assert.deepEqual(m.off, ["miz"]);
  assert.equal(m.view?.size, 2); assert.equal(m.view?.style, "sand"); assert.equal(m.view?.colors, "std");
  const a = m.els[0] as Extract<MEl, { t: "asset" }>;
  assert.deepEqual([a.cls, a.fleet, a.own, a.bo, a.co, a.sz, a.chan, a.brc, a.from, a.miz, a.dcs], ["CVN", "f1", "blue", 0.5, 0.2, 1.5, "Black 45", 45, "miz", "CSG-1", "CVN-71"]);
  assert.deepEqual(a.hide, ["t"]);
  assert.deepEqual((m.els[1] as Extract<MEl, { t: "asset" }>).orbit, { side: "L", crs: 270, leg: 25 });
  assert.equal(fcatOf(m.els[2]), "ground");
  assert.equal(fcatOf(m.els[0]), "naval");
  // hidden sections don't reach the pilots
  assert.deepEqual(mapFor(m, "blue", true)!.els.map((e) => e.id), ["b", "c"]);
});

test("ships of a fleet merge when close on screen, never with fleet spread 0", () => {
  const ship = (id: string, lon: number): MEl => ({ id, vis: "all", t: "asset", at: [25, lon], kind: "ship", cls: "DD", fleet: "f", callsign: "" });
  const els = [ship("a", 55), ship("b", 55.001), ship("c", 56)];
  const px = (la: number, lo: number) => [lo * 1000, -la * 1000];
  const c = { px, s: 1, view: { ...DEFAULT_VIEW } };
  const cl = fleetClusters(els, c);
  assert.equal(cl.length, 1); assert.deepEqual(cl[0].ids.sort(), ["a", "b"]);
  assert.equal(fleetClusters(els, { ...c, view: { ...DEFAULT_VIEW, fleet: 0 } }).length, 0);
});

const MIZ = `mission = { ["coalition"] = { ["red"] = { ["country"] = { [1] = {
  ["vehicle"] = { ["group"] = { [1] = { ["name"] = "SA-6 North", ["units"] = {
      [1] = { ["type"] = "Kub 1S91 str", ["x"] = -100000, ["y"] = 0, ["name"] = "u1" },
      [2] = { ["type"] = "Kub 2P25 ln", ["x"] = -100200, ["y"] = 100, ["name"] = "u2" },
      [3] = { ["type"] = "Kub 2P25 ln", ["x"] = -100400, ["y"] = 200, ["name"] = "u3" } } },
    [2] = { ["name"] = "Trucks", ["lateActivation"] = true, ["units"] = { [1] = { ["type"] = "Ural-375", ["x"] = -90000, ["y"] = 0 } } } } },
  ["ship"] = { ["group"] = { [1] = { ["name"] = "SAG 1", ["units"] = { [1] = { ["type"] = "MOSCOW", ["x"] = -150000, ["y"] = 50000, ["name"] = "s1" }, [2] = { ["type"] = "REZKY", ["x"] = -150500, ["y"] = 50500, ["name"] = "s2" } },
      ["route"] = { ["points"] = { [1] = { ["x"] = -150000, ["y"] = 50000 }, [2] = { ["x"] = -150000, ["y"] = 60000 } } } } } },
  ["plane"] = { ["group"] = { [1] = { ["name"] = "Shell", ["units"] = { [1] = { ["type"] = "IL-78M", ["x"] = 0, ["y"] = 0 } },
      ["route"] = { ["points"] = { [1] = { ["x"] = 0, ["y"] = 0 }, [2] = { ["x"] = 10000, ["y"] = 0, ["task"] = { ["id"] = "Orbit" } }, [3] = { ["x"] = 47040, ["y"] = 0 } } } },
    [2] = { ["name"] = "Flanker", ["units"] = { [1] = { ["type"] = "Su-27", ["x"] = 0, ["y"] = 0 } } } } } } } } } }`;

test(".miz groups: one marker per group, category, ships in a fleet, tanker on its orbit", () => {
  const T = THEATRES.find((t) => t.id === "pg")!;
  const g = groupsFromMission(T, parseLua(MIZ));
  assert.deepEqual(g.map((x) => x.name), ["SA-6 North", "Trucks", "SAG 1", "Shell"]);   // the fighter stays out
  assert.equal(g[0].cat, "sam"); assert.deepEqual(g[0].units.map((u) => u.n), [1, 2]);
  assert.equal(tickedByDefault(g[0]), true); assert.equal(tickedByDefault(g[1]), false);
  assert.equal(g[2].hdg, 90);
  assert.equal(g[3].role, "K"); assert.deepEqual(g[3].orbit, { crs: 0, leg: 20 });
  const sam = groupEls(g[0], { file: "m.miz", vis: "all", viewer: "blue", unconfirmed: true });
  assert.equal(sam.length, 1); assert.equal((sam[0] as Extract<MEl, { t: "threat" }>).state, "unconfirmed");
  const ships = groupEls(g[2], { file: "m.miz", vis: "all", viewer: "blue", unconfirmed: false });
  assert.equal(ships.length, 2); assert.ok(ships.every((e) => e.t === "asset" && e.fleet && e.fleet === (ships[0] as { fleet?: string }).fleet));
  assert.equal(groupCat(["Ural-375", "ZSU-23-4 Shilka", "T-72B"]), "aaa");
  // realign: same group name, new position, no duplicates
  const moved = { ...g[0], at: [26, 56] as [number, number] };
  const r = realign(sam, [moved]);
  assert.equal(r.n, 1); assert.deepEqual((r.els[0] as { at: number[] }).at, [26, 56]);
});

test("an element hidden with the eye stays in the editor's map but never reaches the pilots", () => {
  const m = cleanMap({ on: true, els: [
    { id: "a", vis: "all", t: "point", at: [25, 55], kind: "pt", hid: true },
    { id: "b", vis: "all", t: "point", at: [25.1, 55], kind: "pt", hid: "yes" },
  ] })!;
  assert.equal(m.els.find((e) => e.id === "a")?.hid, true);
  assert.equal(m.els.find((e) => e.id === "b")?.hid, undefined);
  assert.deepEqual(mapFor(m, "blue", true)!.els.map((e) => e.id), ["b"]);
});

test("mod units are recognised by name (Tommy 20/12: Shahed)", async () => {
  const { modGroundCat, modAirRole, groupCat } = await import("./map-import.ts");
  assert.equal(modAirRole("Shahed-136"), "UAV");
  assert.equal(modAirRole("MQ-9 Reaper mod"), "UAV");
  assert.equal(modAirRole("F-16C_50"), undefined);
  assert.equal(modGroundCat("Shahed_136_Launcher"), "ssm");
  assert.equal(modGroundCat("Bavar-373 LN"), "sam");
  assert.equal(modGroundCat("Some_mod_thing"), "log");
  assert.equal(groupCat(["Shahed_136_Launcher", "KAMAZ Truck"]), "ssm");
});
