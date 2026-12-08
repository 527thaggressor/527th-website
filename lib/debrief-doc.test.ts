import { test } from "node:test";
import assert from "node:assert/strict";
import { debriefHtml, summaryHtml, debriefPath, docName, summaryName } from "./debrief-doc.ts";
import { flownBy, pilotView, editedBy, exportRows, type FlightRow } from "./debrief-index.ts";
import type { Debrief, BravoZulu } from "./debrief.ts";

const ev = { id: "ev1", title: "Silent Strait", date: "2026-12-16T19:30:00Z", campaign: { name: "Operation Silent Strait", day: 10 } };
const d: Debrief = { flight: "f1", label: "Viper 1", aircraft: "F-16C", task: "SEAD", outcome: "success", stats: { aa: 1, ag: 2, losses: 0, ejections: 0 }, recon: "Tutto <bene>", points: [], files: [], byName: "ienatom" };
const bz: BravoZulu[] = [
  { to: "1", toName: "Ned", kind: "pos", reason: "ottimo lancio", byName: "Freccia", flight: "f1" },
  { to: "2", toName: "Spin", kind: "neg", reason: "SEGRETO-NEGATIVO", byName: "Parro", flight: "f1" },
];

test("Drive folder and names follow the Hangar", () => {
  assert.deepEqual(debriefPath(ev), ["Operazioni", "Operation Silent Strait - Day 10", "Debrief"]);
  assert.equal(docName({ label: "Viper 1", byName: "ien/atom" }), "Viper 1 - ien-atom");
  assert.equal(summaryName(ev), "Riepilogo Day 10");
  assert.equal(summaryName({ title: "Red Flag" }), "Riepilogo Red Flag");
});

test("the document never carries negative Bravo Zulu, and escapes the text", () => {
  const h = debriefHtml({ ev, d, at: ev.date, flight: { pilots: ["ienatom", "Ned"] }, bz, intel: [], files: [], site: "https://527th.it" });
  assert.match(h, /ottimo lancio/);
  assert.doesNotMatch(h, /SEGRETO-NEGATIVO/);
  assert.match(h, /Tutto &lt;bene&gt;/);
  const s = summaryHtml({ ev, debriefs: [{ d, at: ev.date, flight: { pilots: ["ienatom"] }, files: [] }], missing: ["Viper 2"], bz, intel: [], site: "https://527th.it" });
  assert.doesNotMatch(s, /SEGRETO-NEGATIVO/);
  assert.match(s, /Viper 2/);
});

const row = (o: Partial<FlightRow>): FlightRow => ({ event: "ev1", title: "Silent Strait", date: ev.date, kind: "campaign", flight: "f1", label: "Viper 1", aircraft: "F-16C", task: "SEAD", pilots: [{ id: "a", name: "A" }], ...o });

test("missions flown include the flight-mates' debriefs, never the vote", () => {
  const rows = [row({ debrief: { id: "i1", owner: "b", byName: "B", at: ev.date, outcome: "success", recon: "" }, pilots: [{ id: "a", name: "A" }, { id: "b", name: "B" }], vote: { vote: 4 }, drive: { url: "x" } }), row({ flight: "f2", pilots: [{ id: "c", name: "C" }] })];
  const mine = flownBy(rows, "a").map(pilotView);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].vote, undefined);
  assert.equal(mine[0].drive, undefined);
});

test("missions as editor: one line per event with missing flights and average vote", () => {
  const rows = [row({ editor: "e", debrief: { id: "i1", owner: "a", byName: "A", at: ev.date, outcome: "success", recon: "" }, vote: { vote: 4, comment: "ok" } }), row({ editor: "e", flight: "f2", label: "Viper 2", vote: undefined })];
  const [e] = editedBy(rows, "e", new Set(["ev1"]));
  assert.equal(e.flights, 2); assert.equal(e.done, 1); assert.deepEqual(e.missing, ["Viper 2"]); assert.equal(e.avg, 4); assert.equal(e.comments, 1); assert.equal(e.confirmed, true);
  assert.equal(exportRows(rows).length, 3);
});
