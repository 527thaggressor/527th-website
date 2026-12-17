import { test } from "node:test";
import assert from "node:assert/strict";
import { hasSiteImage, STORED_IMAGE } from "./event-image.ts";

test("the event's own picture: kept apart (stored) or still inline (older rows)", () => {
  assert.equal(hasSiteImage(STORED_IMAGE), true);
  assert.equal(hasSiteImage("data:image/png;base64,AAAA"), true);
  assert.equal(hasSiteImage("https://dks.example/cover.png"), false);
  assert.equal(hasSiteImage(""), false);
  assert.equal(hasSiteImage(undefined), false);
});
