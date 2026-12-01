import { test } from "node:test";
import assert from "node:assert/strict";
import { readCapped } from "./capped.ts";

const stream = (...chunks: number[]) => new ReadableStream<Uint8Array>({ start(c) { for (const n of chunks) c.enqueue(new Uint8Array(n).fill(1)); c.close(); } });

test("reads small streams whole and gives up on big ones", async () => {
  assert.equal((await readCapped(stream(3, 4), 10))?.length, 7);
  assert.equal(await readCapped(stream(6, 6), 10), null);
  assert.equal((await readCapped(stream(), 10))?.length, 0);
});
