import { test } from "node:test";
import assert from "node:assert/strict";
import { dksSlug, dksFlight, dksDraft, dksWeather, dksTod } from "./dks.ts";

const SLUG = "62d30b4b-d96e-4be1-94bf-14a5a17384a9";
const empty = (n: number, aircraft: string) => Array.from({ length: n }, () => ({ callsign: null, crew: null, modex: null, aircraft }));

test("the slug comes from a DKS view link or the bare id, never from another site", () => {
  assert.equal(dksSlug(`https://www.digitalkneeboardsimulator.com/view/${SLUG}`), SLUG);
  assert.equal(dksSlug(`https://digitalkneeboardsimulator.com/view/${SLUG}?x=1`), SLUG);
  assert.equal(dksSlug(SLUG.toUpperCase()), SLUG);
  assert.equal(dksSlug(`https://evil.example/view/${SLUG}`), null);
  assert.equal(dksSlug("https://www.digitalkneeboardsimulator.com/?ato=abc"), null);
});

test("a DKS flight becomes name, number, task, aircraft, seats and crew", () => {
  const f = dksFlight({ callsign: "STRIKE_STING_F18", aircraft: "FA18C", missionType: null, members: [
    { callsign: "STING_1-1", crew: null }, { callsign: "STING_1-2", crew: "ienatom" }, { callsign: "STING_1-3", crew: "angel9836" }, { callsign: "STING_1-4", crew: "elgri" }, ...empty(4, "FA18C")] });
  assert.deepEqual(f, { name: "Sting", number: 1, aircraft: "F/A-18C", task: "Strike", size: 4, pilots: ["", "ienatom", "angel9836", "elgri"] });
  const h = dksFlight({ callsign: "CSAR_PEDRO_1_1", aircraft: "UH1H", missionType: null, members: [{ callsign: "PEDRO_1_1", crew: "=GHOST=" }, ...empty(7, "UH1H")] });
  assert.deepEqual([h.name, h.number, h.task, h.aircraft, h.size], ["Pedro", 1, "CSAR", "UH-1H", 1]);
  const s = dksFlight({ callsign: "SEAD_VIPER_F16", aircraft: "F16C", missionType: null, members: [] });
  assert.deepEqual([s.name, s.task, s.aircraft, s.size], ["Viper", "SEAD", "F-16C", 4]);
});

test("weather and time of day read like the wizard expects", () => {
  const w = { qnh: 30.1, wind: { atGround: { dir: 158, speed: 7 } }, clouds: { base: 16404, preset: "Preset7", density: 0 }, temperature: 27.6, fog: { enabled: false } };
  assert.equal(dksWeather(w), "28 °C · nubi a 16400 ft · vento 158°/14 kt · QNH 30.10");
  assert.equal(dksWeather(w, "en"), "28 °C · clouds at 16400 ft · wind 158°/14 kt · QNH 30.10");
  assert.equal(dksTod("13:23:03"), "day");
  assert.equal(dksTod("06:10:00"), "dawn");
  assert.equal(dksTod("23:00:00"), "night");
});

test("the whole kneeboard maps to a draft with map, flights, SRS and AWACS", () => {
  const d = dksDraft({ name: "Broken Spear_fin", theater: "Syria", formData: { "dt-time": "13:23:03",
    supportAssets: [{ type: "awacs", callsign: "Overlord 1-1", frequency: "271.550" }, { type: "tanker", callsign: "Shell 1-1", frequency: "282.000", tacan: "82Y" }] } },
  { flights: [{ callsign: "CAP_FORD_F15", aircraft: "F15E", missionType: null, members: [{ callsign: "FORD_1-1", crew: null }, { callsign: "FORD_1-2", crew: null }, ...empty(6, "F15E")] }] });
  assert.equal(d.title, "Broken Spear fin");
  assert.equal(d.theatre, "Siria");
  assert.equal(d.srs, "271.550 Overlord 1-1, 282.000 Shell 1-1 (TCN 82Y)");
  assert.deepEqual(d.controllers, [{ role: "AWACS", callsign: "Overlord 1-1", base: "", position: "Picture" }]);
  assert.deepEqual(d.flights.map((f) => [f.name, f.task, f.aircraft, f.size]), [["Ford", "CAP", "F-15E", 2]]);
});
