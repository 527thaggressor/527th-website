import { test } from "node:test";
import assert from "node:assert/strict";
import { frame, plain } from "./mail.ts";

test("the mail frame escapes what members typed and keeps **bold**", () => {
  const html = frame({ kicker: "k", title: "T", lines: ["**<b>x</b>** ciao"], facts: [["Pilota", "a&b"]], buttons: [{ label: "Apri", url: "https://527th.it/x?t=1&y=2", main: true }] }, "https://527th.it");
  assert.match(html, /<b>&lt;b&gt;x&lt;\/b&gt;<\/b> ciao/);
  assert.match(html, /a&amp;b/);
  assert.match(html, /href="https:\/\/527th.it\/x\?t=1&amp;y=2"/);
  assert.match(html, /In arduis intrepidus/);
  assert.match(plain({ kicker: "k", title: "T", lines: ["**a**"] }), /^T\n\na/);
});
