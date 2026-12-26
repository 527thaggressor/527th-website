import test from "node:test";
import assert from "node:assert/strict";
import { picUrl, fullUrl } from "./pic.ts";

const q = (s: string) => new URL(s, "https://x").searchParams.get("url");
test("uploaded pictures: thumbnails from the reduced copy, big views from the original", () => {
  assert.equal(q(picUrl("/api/media/abc123", 828)), "/api/media/abc123/small");
  assert.equal(fullUrl("/api/media/abc123"), "/api/media/abc123");
});
test("pictures of the site keep their own file", () => {
  assert.equal(q(picUrl("/photos/f-16c/a.png", 640)), "/photos/f-16c/a.png");
  assert.equal(picUrl("/photos/a.webp"), "/photos/a.webp");
});
