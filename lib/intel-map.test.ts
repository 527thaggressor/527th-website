import { test } from "node:test";
import assert from "node:assert/strict";
import { visibleEls, mapFor, keepSide, nextTarget, nextGroup, brgDist, dest, cleanMap, forFlight, type MEl, type OpMap } from "./intel-map.ts";
import { parseLua, fromMission, dcsColor } from "./map-import.ts";
import { THEATRES, toDcs } from "./dcs-maps.ts";

const el = (id: string, vis: "all" | "blue" | "red", flight?: string): MEl => ({ id, vis, t: "point", at: [25, 55], kind: "pt", flight });
const els = [el("a", "all"), el("b", "blue", "f1"), el("r", "red")];

test("PvP: each side receives the shared elements and its own", () => {
  assert.deepEqual(visibleEls(els, "blue", false).map((e) => e.id), ["a", "b"]);
  assert.deepEqual(visibleEls(els, "red", false).map((e) => e.id), ["a", "r"]);
  assert.deepEqual(visibleEls(els, null, false).map((e) => e.id), ["a"]);
  assert.equal(visibleEls(els, null, true).length, 3);
  assert.equal(mapFor({ on: false, els }, "blue", true), undefined);
});
test("a restricted editor saves without touching the other side", () => {
  const before: OpMap = { on: true, els };
  const after: OpMap = { on: true, els: [el("a2", "all")] };
  assert.deepEqual(keepSide(after, before, (v) => v === "all")!.els.map((e) => e.id), ["a2", "b", "r"]);
});
test("my flight only keeps what belongs to no flight", () => {
  assert.deepEqual(forFlight(els, "f2").map((e) => e.id), ["a", "r"]);
  assert.equal(forFlight(els, null).length, 3);
});
test("target names: T1A, T1B… and the next group", () => {
  const t = (g: string, l: string): MEl => ({ id: g + l, vis: "all", t: "target", at: [0, 0], group: g, el: l });
  assert.equal(nextTarget([t("T1", "A"), t("T1", "B")], "T1"), "C");
  assert.equal(nextTarget([t("T1", "A")], "T2"), "A");
  assert.equal(nextGroup([t("T1", "A"), t("T3", "A")]), "T4");
  assert.equal(nextGroup([]), "T1");
});
test("bearing and distance", () => {
  const r = brgDist([25, 55], [26, 55]);
  assert.ok(Math.abs(r.nm - 60) < 0.5 && (r.brg < 0.5 || r.brg > 359.5));
  const p = dest([25, 55], 90, 30), b = brgDist([25, 55], p);
  assert.ok(Math.abs(b.nm - 30) < 0.01 && Math.abs(b.brg - 90) < 0.5);
});
test("cleanMap drops broken elements and unknown fields", () => {
  const m = cleanMap({ on: true, els: [{ t: "line", id: "x", pts: [[1, 2]] }, { t: "bogus" }, { t: "target", id: "t", vis: "red", at: [25, 55], group: "T1", el: "A", evil: 1 }], view: { op: 5 } })!;
  assert.equal(m.els.length, 1);
  assert.equal(m.els[0].vis, "red");
  assert.equal((m.els[0] as unknown as Record<string, unknown>).evil, undefined);
  assert.equal(m.view!.op, 1);
});
test(".miz drawings: lua tables, layers to coalitions, colours", () => {
  const T = THEATRES[0], c = toDcs(T, 25, 55);
  const lua = `mission = { ["drawings"] = { ["layers"] = { [1] = { ["name"] = "Red", ["objects"] = {
    [1] = { ["primitiveType"] = "Line", ["mapX"] = ${c.x}, ["mapY"] = ${c.y}, ["colorString"] = "0xff0000ff", ["closed"] = false, ["name"] = "Route", ["points"] = { [1] = { ["x"] = 0, ["y"] = 0 }, [2] = { ["x"] = 10000, ["y"] = 0 } } },
    [2] = { ["primitiveType"] = "Polygon", ["polygonMode"] = "circle", ["mapX"] = ${c.x}, ["mapY"] = ${c.y}, ["radius"] = 18520, ["fillColorString"] = "0x00ff0040" },
  } }, [2] = { ["name"] = "Common", ["objects"] = { [1] = { ["primitiveType"] = "TextBox", ["text"] = "Hello -- not a comment", ["mapX"] = ${c.x}, ["mapY"] = ${c.y} } } } } }, ["date"] = { Day = 1, } } -- end`;
  const t = parseLua(lua);
  const out = fromMission(T, t, "x.miz");
  assert.equal(out.length, 3);
  assert.equal(out[0].t, "line"); assert.equal(out[0].vis, "red"); assert.equal(out[0].color, "#ff0000");
  const line = out[0] as Extract<MEl, { t: "line" }>;
  assert.ok(Math.abs(line.pts[0][0] - 25) < 1e-6 && Math.abs(line.pts[1][0] - 25.09) < 0.01);
  assert.equal(out[1].t, "area"); assert.equal((out[1] as Extract<MEl, { t: "area" }>).r, 10);
  assert.equal(out[2].t, "note"); assert.equal(out[2].vis, "all");
  assert.deepEqual(dcsColor("0x11223380"), { c: "#112233", a: 128 / 255 });
});
