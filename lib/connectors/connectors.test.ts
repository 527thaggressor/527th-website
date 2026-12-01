import { test } from "node:test";
import assert from "node:assert/strict";
import { missingEnv, probe } from "./types.ts";

test("missingEnv lists only the variables that are not set", () => {
  assert.deepEqual(missingEnv({ env: ["A", "B", "C"] }, { A: "1", C: "" }), ["B", "C"]);
});

test("probe reports success, failure and timeout without throwing", async () => {
  assert.equal((await probe(async () => "fine")).detail, "fine");
  const bad = await probe(async () => { throw new Error("boom"); });
  assert.equal(bad.ok, false); assert.equal(bad.detail, "boom");
  const slow = await probe(() => new Promise((r) => setTimeout(r, 200)), 20);
  assert.equal(slow.ok, false); assert.equal(slow.detail, "timeout");
});
