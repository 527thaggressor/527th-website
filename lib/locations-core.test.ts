import { test } from "node:test";
import assert from "node:assert/strict";
import { toPlace, fromGeocoding, setOwn, setBy, approve, dropPending, remove, mapCity, placeLabel } from "./locations-core.ts";
import { locate } from "./cities.ts";

const mi = { name: "Milano", area: "Lombardia", country: "Italia", lat: 45.4643, lon: 9.1895 };

test("posizione arrotondata a 0,1°", () => {
  assert.deepEqual(toPlace(mi), { name: "Milano", area: "Lombardia", country: "Italia", lat: 45.5, lon: 9.2 });
  assert.equal(toPlace({ name: "", lat: 1, lon: 1 }), null);
  assert.equal(toPlace({ name: "X", lat: 91, lon: 1 }), null);
  assert.equal(toPlace({ name: "<b>X</b>", lat: 1, lon: 1 })?.name, "bX/b");
});

test("risposta Open-Meteo", () => {
  const r = fromGeocoding({ results: [{ name: "Bucarest", admin1: "Bucarest", country: "Romania", latitude: 44.43225, longitude: 26.10626 }, { name: "Bucarest", admin1: "Bucarest", country: "Romania", latitude: 44.4, longitude: 26.1 }] });
  assert.equal(r.length, 1);
  assert.equal(placeLabel(r[0]), "Bucarest, Romania");
  assert.deepEqual(fromGeocoding({}), []);
});

test("aggressor in attesa, officer e warrant subito", () => {
  const p = toPlace(mi)!, r = toPlace({ name: "Roma", lat: 41.9, lon: 12.5 })!;
  let s = setBy({}, "1", r, "t0");
  s = setOwn(s, "1", p, "aggressor", "t1");
  assert.equal(s["1"].place?.name, "Roma");
  assert.equal(s["1"].pending?.name, "Milano");
  assert.equal(approve(s, "1", "t2")["1"].place?.name, "Milano");
  assert.equal(approve(s, "1", "t2")["1"].pending, undefined);
  assert.equal(dropPending(s, "1")["1"].place?.name, "Roma");
  assert.equal(setOwn({}, "2", p, "warrant", "t1")["2"].place?.name, "Milano");
  assert.deepEqual(dropPending(setOwn({}, "3", p, "cadet", "t"), "3"), {});
  assert.deepEqual(remove(setBy({}, "4", p, "t"), "4"), {});
});

test("la mappa legge la posizione salvata", () => {
  const c = locate(mapCity(toPlace(mi)!));
  assert.deepEqual(c, { name: "Milano", lat: 45.5, lon: 9.2 });
});
