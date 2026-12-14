import { test } from "node:test";
import assert from "node:assert/strict";
import { splitBook, markChanges, blockTexts, revisionTable, coverTitle } from "./pubs-convert.ts";
import { cadetSees, dirKey, guessCode, canPublish, pairedPdf } from "./pubs.ts";

const DOC = `<p>Cover</p><table><tr><td><p><strong>REV</strong></p></td><td><p>Release Date</p></td><td><p>Edited by</p></td><td><p>Changes</p></td></tr><tr><td><p>01</p></td><td><p>29/08/2024</p></td><td><p>Staff</p></td><td></td></tr><tr><td><p>02</p></td><td><p>06/09/2024</p></td><td><p>Staff</p></td><td><p>Added 4.5</p></td></tr><tr><td></td><td></td><td></td><td></td></tr></table>
<h2><a id="_A"></a>PART A</h2><h3>1 – Intro</h3><p>Intro text, see <a href="#_RTB">10.4.6</a>.</p><h4>1.1 – Scope</h4><p>Scope.</p><h5>1.1.1 – Detail</h5><p>Inside.</p>
<h2>PART B</h2><h3>3 – Carrier</h3><h4><a id="_RTB"></a>3.5 – Return to the ship</h4><p>The hook must be lowered.</p><ul><li>Spin: procedure</li></ul><p><a href="javascript:alert(1)">x</a> <a href="https://example.com">web</a></p>`;

test("a Word manual splits into part, chapter and paragraph pages", () => {
  const s = splitBook(DOC);
  assert.deepEqual(s.map((x) => [x.sid, x.depth, x.parent]), [["front", 0, null], ["part-a", 0, null], ["1-intro", 1, "part-a"], ["1-1-scope", 2, "1-intro"], ["part-b", 0, null], ["3-carrier", 1, "part-b"], ["3-5-return-to-the-ship", 2, "3-carrier"]]);
  // deeper headings stay inside their paragraph
  assert.match(s[3].html, /<h5>1\.1\.1 – Detail<\/h5>/);
  // a link to a bookmark in another page carries that page
  assert.match(s[2].html, /<a href="#_RTB" data-s="3-5-return-to-the-ship">/);
  // only safe links; outside links open in a new tab
  assert.doesNotMatch(s[6].html, /javascript:/);
  assert.match(s[6].html, /href="https:\/\/example.com" target="_blank"/);
});

test("the revision list comes from the manual's table", () => {
  assert.deepEqual(revisionTable(DOC), [{ rev: "01", date: "29/08/2024", note: "" }, { rev: "02", date: "06/09/2024", note: "Added 4.5" }]);
});

test("red bar on what is new or changed since the previous revision", () => {
  const old = blockTexts(DOC.replace("The hook must be lowered.", "The hook shall be lowered."));
  const out = markChanges(splitBook(DOC)[6].html, old);
  assert.match(out, /<p class="chg">The hook must be lowered\.<\/p>/);
  assert.doesNotMatch(out, /<li class="chg">/);
  assert.equal(markChanges("<p>a</p>", new Set()), "<p>a</p>");   // first revision: nothing marked
});

test("cadets see a file only when it or one of its folders is switched on", () => {
  const on = new Set(["f1", dirKey("Training")]);
  assert.equal(cadetSees("f1", "Manuali", (k) => on.has(k)), true);
  assert.equal(cadetSees("f2", "Training/Navy", (k) => on.has(k)), true);
  assert.equal(cadetSees("f2", "Manuali", (k) => on.has(k)), false);
});

test("who publishes, and the code from the file name", () => {
  assert.equal(canPublish("warrant", []), true);
  assert.equal(canPublish("aggressor", ["navy-instructor"]), true);
  assert.equal(canPublish("aggressor", ["navy-expert"]), false);
  assert.equal(canPublish("cadet", ["navy-instructor"]), false);
  assert.equal(guessCode("JATF-OM-R00_ENG.docx").code, "JATF-OM");
});

test("the title from the cover, the PDF next to the manual", () => {
  assert.equal(coverTitle(`<p>JOINT AIR TASK FORCE</p><p><a id="x"></a><strong>OPERATIONS MANUAL</strong></p><p><strong>A / B / C / D</strong></p><p><strong>REVISION 04</strong></p>`), "Operations Manual");
  assert.equal(coverTitle(`<p><strong>REVISION 04</strong></p>`), "");
  assert.equal(guessCode("JATF-OM-R00_ENG.docx").title, "JATF-OM");
  const files = [{ path: "w", name: "JATF-OM-R00_ENG.docx", dir: "Manuali" }, { path: "p", name: "JATF-OM-R04.pdf", dir: "Manuali" }, { path: "q", name: "CV Ops.pdf", dir: "Manuali" }];
  assert.equal(pairedPdf(files, "Manuali", "JATF-OM"), "p");
  assert.equal(pairedPdf(files, "Manuali", "527-IFR"), null);
  assert.equal(pairedPdf(files.slice(0, 2), "Manuali", ""), "p");
});

test("a picture anchored to a heading stays in the page", () => {
  const s = splitBook(`<h2>PART A</h2><h3><a id="x"></a><img src="__IMG0__" />4.1 – Discord event</h3><p>Text</p>`);
  const p = s.find((x) => x.title === "4.1 – Discord event")!;
  assert.match(p.html, /^<a id="x"><\/a><p><img src="__IMG0__" \/><\/p><p>Text/);
});

test("a hidden folder hides everything inside it, a hidden file only itself", async () => {
  const { hiddenIn } = await import("./pubs.ts");
  const hid = (k: string) => k === "dir:Comms" || k === "f9";
  assert.equal(hiddenIn("f1", "Comms", hid), true);
  assert.equal(hiddenIn("f2", "Comms/Radio", hid), true);
  assert.equal(hiddenIn("f3", "Cartine", hid), false);
  assert.equal(hiddenIn("f9", "Cartine", hid), true);
  assert.equal(hiddenIn("", "Comms/Radio", hid), true);
  assert.equal(hiddenIn("", "Commsx", hid), false);
});
