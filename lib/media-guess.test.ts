import { test } from "node:test";
import assert from "node:assert/strict";
import { guessModule } from "./media-guess.ts";
import { MEDIA_MODULES as MODS } from "./media-guess.ts";

test("module from the file name", () => {
  assert.equal(guessModule("f16c-refueling-uae-dawn.png", MODS), "F-16C");
  assert.equal(guessModule("2x-fa18c-catapult.png", MODS), "F/A-18");
  assert.equal(guessModule("fa18e-turning.png", MODS), "F/A-18E (mod)");
  assert.equal(guessModule("f14b-zoom.jpg", MODS), "F-14B");
  assert.equal(guessModule("uh1-crate-drop.png", MODS), "UH-1H");
  assert.equal(guessModule("Screen_261202_064512.png", MODS), null);
  // The aircraft of a flight, as the wizard writes it
  assert.equal(guessModule("A-10C II", MODS), "A-10C II");
  assert.equal(guessModule("F/A-18C", MODS), "F/A-18");
  assert.equal(new Set(MODS).size, MODS.length);
});
