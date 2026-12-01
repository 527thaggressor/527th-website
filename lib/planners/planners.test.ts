import { test } from "node:test";
import assert from "node:assert/strict";
import { plannerFor } from "./index.ts";
import type { Planner } from "./types.ts";

const id = "0b7f2d1e-1234-4abc-9def-0123456789ab";

test("a DKS kneeboard link goes to the DKS planner", () => {
  const hit = plannerFor(`https://www.digitalkneeboardsimulator.com/view/${id}`);
  assert.equal(hit?.planner.id, "dks");
  assert.equal(hit?.ref, id);
});

test("a link no planner knows gives null", () => {
  assert.equal(plannerFor("https://example.com/plan/42"), null);
});

test("a second planner is tried when the first doesn't match", () => {
  const other: Planner = { id: "x", label: "X", origin: "https://x.test", match: (l) => (l.startsWith("https://x.test/") ? "42" : null), importDraft: async () => { throw new Error(); } };
  const dks: Planner = { id: "d", label: "D", origin: "", match: () => null, importDraft: async () => { throw new Error(); } };
  assert.equal(plannerFor("https://x.test/p", [dks, other])?.planner.id, "x");
});
