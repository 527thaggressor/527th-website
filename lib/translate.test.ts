import { test } from "node:test";
import assert from "node:assert/strict";
import { eventTexts, googleTranslateUrl } from "./translate.ts";
import type { SquadEvent } from "./data.ts";

const ev = { id: "x", title: "Training: volo in formazione", brief: "Due ore di formazione.", flights: [] } as unknown as SquadEvent;

test("only the texts the organiser wrote, without empty ones", () => {
  assert.deepEqual(eventTexts(ev), { title: "Training: volo in formazione", brief: "Due ore di formazione." });
});

test("Google Translate link carries the texts from Italian to English", () => {
  const u = new URL(googleTranslateUrl(eventTexts(ev)));
  assert.equal(u.hostname, "translate.google.com");
  assert.equal(u.searchParams.get("sl"), "it");
  assert.equal(u.searchParams.get("tl"), "en");
  assert.equal(u.searchParams.get("text"), "Training: volo in formazione\n\nDue ore di formazione.");
});
