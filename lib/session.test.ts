import { test } from "node:test";
import assert from "node:assert/strict";
import { sign, verify } from "./session.ts";

const s = { id: "1", name: "ienatom", level: "officer", exp: Date.now() + 60_000 };
test("a signed session verifies with the same secret only", () => {
  const t = sign(s, "k1");
  assert.equal(verify(t, "k1")?.name, "ienatom");
  assert.equal(verify(t, "k2"), null);
  assert.equal(verify(t.replace(/^./, "x"), "k1"), null);
});
test("expired sessions are refused", () => {
  assert.equal(verify(sign({ ...s, exp: 1 }, "k1"), "k1"), null);
});

test("flight numbers follow the squadron rules", async () => {
  const { flightNumber } = await import("./data.ts");
  assert.equal(flightNumber({ commander: true, used: [] }), 6);
  assert.equal(flightNumber({ training: true, used: [] }), 7);
  assert.equal(flightNumber({ helo: true, used: [] }), 8);
  for (let i = 0; i < 20; i++) { const n = flightNumber({ used: [1, 2] }); assert.ok(n >= 3 && n <= 5); }
});
