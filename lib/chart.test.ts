import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { THEATRES, theatreOf, toDcs } from "./dcs-maps.ts";
import { cleanBase } from "./intel-map.ts";
import { baseOf, firstLevel, legAlt, noChart, prepare, type Airspace, type ChartFile } from "./chart.ts";
import { gzipSync } from "node:zlib";
import { CHART_FILES, readPack } from "./chart-data.ts";
import { DCS_MAP_IDS, shadeTile } from "./map-tiles.ts";

// Background and chart layers of the Intel map (Tommy 27/12/2026).
const DIR = join(import.meta.dirname, "..", "public/maps"), read = (id: string, f: string) => JSON.parse(readFileSync(join(DIR, id, f), "utf8"));
const pg = theatreOf("Golfo Persico")!, de = theatreOf("Germania")!, no = theatreOf("Normandia")!, si = theatreOf("Sinai")!;

test("the saved choice keeps only known values", () => {
  assert.equal(cleanBase(undefined), undefined); assert.equal(cleanBase({ bg: "x", op: "1", foo: 2 }), undefined);
  assert.deepEqual(cleanBase({ bg: "sat", op: 0, txt: 9, now: true, aw: { on: true, op: 0, z: 1 }, wp: 3 }), { bg: "sat", op: 0.2, txt: 2, now: true, aw: { on: true, op: 0.1 } });
});

test("defaults: relief and nothing over it; the Berlin corridors on Germany 1985; 1944 has no chart", () => {
  const b = baseOf(pg); assert.equal(b.bg, "rel"); assert.ok(![b.city, b.as, b.aw, b.wp, b.tp].some((l) => l.on)); assert.equal(b.now, true);
  assert.equal(baseOf(de).as.on, true); assert.equal(baseOf(de, { now: true }).as.on, false); assert.equal(baseOf(de, { as: { on: false } }).as.on, false);
  assert.equal(noChart(no, {}), true); assert.equal(baseOf(no, { aw: { on: true } }).aw.on, false); assert.equal(baseOf(no, { now: true, aw: { on: true } }).aw.on, true);
  assert.equal(baseOf(si, { bg: "dcs" }).bg, "rel"); assert.equal(baseOf(pg, { bg: "dcs", city: { on: true } }).city.on, false);
});

test("minimum altitude of a leg: first odd or even level above the lower limit", () => {
  assert.equal(firstLevel(15500, "O"), 17000); assert.equal(firstLevel(15500, "E"), 16000); assert.equal(firstLevel(15000, "O"), 15000); assert.equal(firstLevel(null, "O"), null);
  const d = prepare({ pts: {}, tp: {}, cp: [], nv: {}, nav: {}, ss: {}, ap: {}, aw: { A1: [["AA", "BB", 15500, 46000, "AE", 20, 0, 90, 270, "O", "E"]], A2: [["BB", "AA", 9000, 17999, "US", 20, 1, 270, 90, null, null]] } } as ChartFile);
  assert.equal(d.segs.length, 1); assert.equal(d.segs[0].l.length, 2); assert.equal(legAlt(d.segs[0].l[0]), "FL160"); assert.equal(legAlt(d.segs[0].l[1]), "9000"); assert.equal(d.segs[0].l[1].dir, -1);
});

test("the theatres with the DCS map exist", () => { for (const id of DCS_MAP_IDS) assert.ok(THEATRES.some((t) => t.id === id), id); });

test("data file: only the known files, legs between known points", () => {
  const chart = { pts: { AA: [0, 0, 25, 55], BB: [1, 1, 25, 55] }, aw: { A1: [["AA", "BB"]] }, tp: {}, nv: {}, nav: {}, ss: {}, ap: {}, cp: [] }, gz = (v: unknown) => gzipSync(JSON.stringify(v));
  assert.ok(readPack(gz({ "pg/chart": chart, "pg/airspaces": [{ n: "X", p: [0, 0, 1, 1, 2, 2] }] })));
  for (const bad of [{}, [], { "xx/chart": chart }, { "pg/chart": { ...chart, aw: { A1: [["AA", "CC"]] } } }, { "pg/airspaces": [{ n: "X", p: [0] }] }]) assert.equal(readPack(gz(bad)), null);
  assert.equal(readPack(new Uint8Array([1, 2, 3])), null);
});

// The data is not in the repository: CHART_PACK=<file> npm test checks the real one.
const PACK = process.env.CHART_PACK;
test("real data of every theatre: coordinates that match, airfields of the map", { skip: !PACK }, () => {
  const pack = readPack(readFileSync(PACK!))!;
  assert.deepEqual(Object.keys(pack).sort(), [...CHART_FILES].sort());
  for (const t of THEATRES) for (const s of ["", ...(t.id === "germania" ? ["-1985"] : [])]) {
    const c = pack[`${t.id}/chart${s}`] as ChartFile, as = pack[`${t.id}/airspaces${s}`] as Airspace[], ap = (read(t.id, "geo.json") as { ap: [string][] }).ap.map((x) => x[0]);
    for (const [n, legs] of Object.entries(c.aw)) for (const g of legs) assert.ok(c.pts[g[0]] && c.pts[g[1]], `${t.id}${s} ${n} ${g[0]}-${g[1]}`);
    for (const [n, p] of [...Object.entries(c.pts), ...Object.entries(c.tp)]) { const q = toDcs(t, p[2], p[3]); assert.ok(Math.hypot(q.y - p[0], q.x - p[1]) < 30, `${t.id}${s} ${n}: ${Math.hypot(q.y - p[0], q.x - p[1])} m`); }
    for (const n of Object.keys(c.ap)) assert.ok(ap.includes(n), `${t.id}${s} airfield ${n}`);
    for (const o of as) assert.ok(o.p.length >= 6 && o.p.length % 2 === 0, `${t.id}${s} ${o.n}`);
  }
});

test("relief: the depth of the ocean is water, land below sea level stays land", () => {
  const px = (m: number) => { const v = m + 32768, a = new Uint8ClampedArray(16); for (let i = 0; i < 4; i++) a.set([Math.floor(v / 256), Math.floor(v % 256), 0, 255], i * 4); return a; };
  const t = { z: 8, x: 40, y: 101 }, blue = (a: Uint8ClampedArray) => a[2] > a[0] + 30;   // around Death Valley
  assert.equal(blue(shadeTile(px(0), 2, t, {})), true); assert.equal(blue(shadeTile(px(-80), 2, t, {})), false);
  assert.equal(blue(shadeTile(px(-3000), 2, t, {}, undefined, true)), true); assert.equal(blue(shadeTile(px(50), 2, t, {}, undefined, true)), false);
});
