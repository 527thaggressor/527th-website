import { test } from "node:test";
import assert from "node:assert/strict";
import { toPost } from "./instagram.ts";

test("instagram: a photo keeps its picture and the first line of the caption", () => {
  const p = toPost({ id: "1", caption: "Alba sul Kola\n#dcs #f14", media_type: "IMAGE", media_url: "https://cdn/x.jpg", permalink: "https://instagram.com/p/1", timestamp: "2026-12-01T20:00:00+0000" });
  assert.deepEqual(p, { id: "1", url: "https://instagram.com/p/1", image: "https://cdn/x.jpg", caption: "Alba sul Kola", video: false, at: "2026-12-01T20:00:00+0000" });
});

test("instagram: a reel shows its cover, a post without picture is skipped", () => {
  assert.equal(toPost({ id: "2", media_type: "VIDEO", thumbnail_url: "https://cdn/t.jpg", media_url: "https://cdn/v.mp4", permalink: "https://instagram.com/reel/2", timestamp: "" })?.image, "https://cdn/t.jpg");
  assert.equal(toPost({ id: "3", media_type: "VIDEO", permalink: "https://instagram.com/reel/3", timestamp: "" }), null);
});
