import { test } from "node:test";
import assert from "node:assert/strict";
import { guessModule } from "./media-guess.ts";
import { MEDIA_MODULES as MODS } from "./media-guess.ts";

test("module from the file name", () => {
  assert.equal(guessModule("f16c-refueling-uae-dawn.png", MODS), "F-16C");
  assert.equal(guessModule("2x-fa18c-catapult.png", MODS), "F/A-18C");
  assert.equal(guessModule("fa18e-turning.png", MODS), "F/A-18E/F/G (mod)");
  assert.equal(guessModule("f14b-zoom.jpg", MODS), "F-14A/B");
  assert.equal(guessModule("uh1-crate-drop.png", MODS), "UH-1H");
  assert.equal(guessModule("Screen_261202_064512.png", MODS), null);
  // The aircraft of a flight, as the wizard writes it
  assert.equal(guessModule("A-10C II", MODS), "A-10C II");
  assert.equal(guessModule("F/A-18C", MODS), "F/A-18C");
  assert.equal(guessModule("m2000c-tanker.png", MODS), "M-2000C");
  assert.equal(guessModule("j11a-cap.png", MODS), "J-11A");
  assert.equal(new Set(MODS).size, MODS.length);
});

test("photos and liveries share one name per aircraft (Tommy, 11/12/2026)", async () => {
  const { LIVERY_MODULES } = await import("./liveries.ts");
  const { mediaName } = await import("./module-names.ts");
  for (const m of LIVERY_MODULES) if (!["Assets", "C-130J"].includes(m)) assert.ok(MODS.includes(m), `${m} manca tra i moduli delle foto`);
  assert.equal(mediaName("M2000C"), "M-2000C");
  assert.equal(mediaName("Bf-109 K-4"), "Bf 109 K-4");
});
