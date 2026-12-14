import { test } from "node:test";
import assert from "node:assert/strict";
import { htmlSegs, findIn, around, type FindOpts } from "./pubs-find.ts";

const o = (x: Partial<FindOpts> = {}): FindOpts => ({ mode: "all", whole: false, cased: false, fmt: "any", ...x });
const html = '<p>The flight will contact <strong>Marshal</strong>. The <em>Marshal stack</em> is stacked.</p><p>CASE III approach &amp; case I.</p><table><tr><td>marshal</td></tr></table>';
const segs = htmlSegs(html);
const text = segs.map((s) => s.t).join("");
const hits = (q: string, x: Partial<FindOpts> = {}) => findIn(segs, q, o(x)).map((r) => text.slice(r.s, r.e));

test("text of the page: blocks apart, entities decoded", () => {
  assert.match(text, /is stacked\. +CASE III approach & case I\. +marshal/);
});

test("a word, whole words, capitals", () => {
  assert.deepEqual(hits("marshal"), ["Marshal", "Marshal", "marshal"]);
  assert.deepEqual(hits("stack"), ["stack", "stack"]);
  assert.deepEqual(hits("stack", { whole: true }), ["stack"]);
  assert.deepEqual(hits("CASE", { cased: true }), ["CASE"]);
  assert.deepEqual(hits("case"), ["CASE", "case"]);
});

test("more words: all of them, the phrase, near each other", () => {
  assert.deepEqual(hits("marshal approach"), ["Marshal", "Marshal", "approach", "marshal"]);
  assert.deepEqual(hits("marshal zulu"), []);
  assert.deepEqual(hits("marshal stack", { mode: "phrase" }), ["Marshal stack"]);
  assert.deepEqual(hits("stack marshal", { mode: "phrase" }), []);
  assert.deepEqual(hits("contact stack", { mode: "near" }), ["contact Marshal. The Marshal stack"]);
  assert.deepEqual(hits("flight approach", { mode: "near" }), []);
});

test("only with a formatting", () => {
  assert.deepEqual(hits("marshal", { fmt: "b" }), ["Marshal"]);
  assert.deepEqual(hits("marshal", { fmt: "i" }), ["Marshal"]);
  assert.deepEqual(hits("marshal", { fmt: "table" }), ["marshal"]);
});

test("a bit of text around the hit", () => {
  const r = findIn(segs, "stacked", o())[0];
  const a = around(text, r, 10, 5);
  assert.equal(a.hit, "stacked");
  assert.ok(a.pre.startsWith("…"));
});
