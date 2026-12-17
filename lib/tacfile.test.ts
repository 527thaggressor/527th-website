import { test } from "node:test";
import assert from "node:assert/strict";
import { tacFacts, tacZone, zoneLabel } from "./tacfile.ts";

test("time zone of the recording PC: local time in the name minus RecordingTime", () => {
  // Day 6, recorded in Dubai; D2 Final, recorded in Italy (winter); Broken Spear (FD, Italy).
  assert.equal(tacZone("Tacview-20261102-004755-DCS-Client-Op SilentStrait 2026 PG_S006.zip.acmi", "2026-11-01T20:47:00.000Z"), 240);
  assert.equal(tacZone("Tacview-20261102-205229-DCS-Client-PvE Damascus Shield_D2_Final.zip.acmi", "2026-11-02T19:52:00.000Z"), 60);
  assert.equal(tacZone("Tacview-20261201-212802-DCS-Client-Broken Spear_fin.txt.acmi", "2026-12-01T20:28:02.425Z"), 60);
  assert.equal(tacZone("Broken-Spear-FD.zip.acmi", "2026-12-01T20:28:02.425Z"), null);
  assert.equal(tacZone("Tacview-20261201-212802-x.acmi", undefined), null);
  assert.equal(zoneLabel(240), "UTC+4");
  assert.equal(zoneLabel(-300), "UTC-5");
  assert.equal(zoneLabel(330), "UTC+5:30");
  assert.equal(zoneLabel(0), "UTC");
});

test("tacFacts reads Author and RecordingTime from the header", () => {
  const f = tacFacts("\uFEFFFileType=text/acmi/tacview\nFileVersion=2.2\n0,ReferenceTime=2026-08-11T10:23:06Z\n0,RecordingTime=2026-12-01T20:28:02.425Z\n0,Title=Broken Spear_fin\n0,Author=FORD_1-1 [FD] Meme\n#0.97\n#6746.2\n");
  assert.equal(f.author, "FORD_1-1 [FD] Meme");
  assert.equal(f.rec, "2026-12-01T20:28:02.425Z");
  assert.equal(f.dur, 6746);
  assert.equal(tacFacts("FileType=text/acmi/tacview\n#1\n").author, undefined);
});

test("tacFacts counts the clients only, not the AI (Tommy 17/12/2026)", () => {
  const f = tacFacts("FileType=text/acmi/tacview\n#0\n101,T=1|2|3,Type=Air+FixedWing,Name=FA-18C_hornet,Pilot=Cuda 3-1 {527th} iena,Coalition=Enemies\n103,T=1|2|3,Type=Air+FixedWing,Name=Su-27,Pilot=Enfield 1-1,Coalition=Allies\n#60\n");
  assert.equal(f.pilots, 1);
  assert.equal(f.cl, true);
});
