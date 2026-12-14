import { test } from "node:test";
import assert from "node:assert/strict";
import { notamNo, dtg, bare, heading, notamText, nextNo, inForce, likelyReplace, notamMessage, cancelledMessage, openUrl, type Notam } from "./notam-text.ts";

const base: Notam = { n: 26, y: 26, sec: "Manuali Operativi", at: "2026-12-14T11:40:00Z", temp: false, must: true, tag: "none", notes: "leggere la parte D prima del Day 11", by: "ienatom",
  files: [{ id: "d1", name: "JATF-OM Operations Manual", kind: "rev", rev: "05", changes: "nuova parte D (ATC/GCI/AWACS), aggiornate le frequenze del cap. B-3.", key: "k1", sid: "s9" }] };

test("number, date and time", () => {
  assert.equal(notamNo(26, 26), "527/0026/26");
  assert.equal(notamNo(3, 2027), "527/0003/27");
  assert.equal(dtg("2026-12-14T11:40:00Z"), "261214 1140Z");
});

test("never the extension", () => {
  assert.equal(bare("UGKO Kutaisi.pdf"), "UGKO Kutaisi");
  assert.equal(bare("527th_Moduli.xlsx"), "527th Moduli");
});

test("titles by kind of files", () => {
  assert.equal(heading([{ kind: "rev" }]), "NUOVA REVISIONE");
  assert.equal(heading([{ kind: "pub" }]), "NUOVA PUBBLICAZIONE");
  assert.equal(heading([{ kind: "file" }]), "NUOVO FILE");
  assert.equal(heading([{ kind: "pub" }, { kind: "rev" }, { kind: "pub" }]), "2 NUOVE PUBBLICAZIONI · 1 REVISIONE");
});

test("one file: E, changes, notes, mandatory reading, all capitals", () => {
  assert.equal(notamText(base), [
    "527/0026/26 NOTAMN", "A) MANUALI OPERATIVI", "B) 261214 1140Z", "C) PERM", "E) JATF-OM OPERATIONS MANUAL REV 05", "",
    "   NUOVA PARTE D (ATC/GCI/AWACS), AGGIORNATE LE FREQUENZE DEL CAP. B-3.", "",
    "   NOTE: LEGGERE LA PARTE D PRIMA DEL DAY 11.", "", "   LETTURA OBBLIGATORIA.",
  ].join("\n"));
  const t = notamText({ ...base, temp: true, must: false, notes: "", files: [{ id: "x", name: "Procedure CAS", kind: "pub" }] });
  assert.match(t, /C\) TEMPO\nE\) PROCEDURE CAS$/);
});

test("many files: how many, then a list with dashes in alphabetical order (v10)", () => {
  const t = notamText({ ...base, sec: "Carte", must: true, notes: "carte aggiornate ad APR 2026", files: [
    { id: "a", name: "UG24 Tbilisi Soganlug", kind: "pub" }, { id: "b", name: "UGKO Kutaisi", kind: "rev", changes: "aggiornate le frequenze ATIS e TWR" }, { id: "c", name: "Kneeboard Senaki", kind: "pub" }] });
  assert.match(t, /E\) 2 NUOVE PUBBLICAZIONI · 1 REVISIONE\n   - KNEEBOARD SENAKI\n   - UG24 TBILISI SOGANLUG\n   - UGKO KUTAISI · NUOVA REVISIONE\n     AGGIORNATE LE FREQUENZE ATIS E TWR\.\n\n   NOTE: CARTE AGGIORNATE AD APR 2026\.\n\n   LETTURA OBBLIGATORIA\.$/);
  const same = notamText({ ...base, must: false, notes: "", files: [{ id: "a", name: "527 COMPLN B R01", kind: "pub" }, { id: "b", name: "527 COMPLN A R01", kind: "pub" }] });
  assert.match(same, /E\) 2 NUOVE PUBBLICAZIONI\n   - 527 COMPLN A R01\n   - 527 COMPLN B R01$/);
  const two = { ...base, sec: "Comms", files: [{ id: "a", name: "A", kind: "pub" as const }, { id: "b", name: "B", kind: "pub" as const }] };
  assert.equal(notamMessage(two, "https://527th.it").embeds[0].title, "Comms · 2 file");
  assert.equal(openUrl(two, "https://527th.it"), "https://527th.it/it/zona/pubblicazioni?notam=527%2F0026%2F26");
  const g = notamMessage(two, "https://527th.it", undefined, true);
  assert.equal(g.embeds[0].image?.url, "attachment://galleria.png");
  assert.deepEqual(g.attachments, [{ id: 0, filename: "galleria.png" }]);
});

test("the square gallery: where the pictures go", async () => {
  const { layout, plan } = await import("./notam-gallery.ts");
  assert.equal(layout(1, false).length, 1);
  assert.deepEqual(layout(1, false)[0], { x: 0, y: 0, w: 800, h: 800 });
  assert.equal(layout(2, false)[0].h, 800);
  assert.equal(layout(3, false).length, 3);
  assert.equal(layout(3, true).length, 4);
  const p = plan(Array.from({ length: 8 }, (_, i) => ({ id: `${i}`, name: `F${8 - i}` })));
  assert.equal(p.want, 3); assert.ok(p.more); assert.equal(p.sorted[0].name, "F1");
});

test("numbers restart in January", () => {
  assert.deepEqual(nextNo([{ n: 25, y: 26 }, { n: 3, y: 25 }], "2026-12-14T00:00:00Z"), { n: 26, y: 26 });
  assert.deepEqual(nextNo([{ n: 25, y: 26 }], "2027-01-01T08:00:00Z"), { n: 1, y: 27 });
});

test("in force: TEMPO until cancelled, PERM for 30 days", () => {
  const now = Date.parse("2026-12-14T12:00:00Z");
  assert.ok(inForce({ at: "2026-11-01T00:00:00Z", temp: true }, now));
  assert.ok(!inForce({ at: "2026-11-01T00:00:00Z", temp: false }, now));
  assert.ok(inForce({ at: "2026-12-01T00:00:00Z", temp: false }, now));
  assert.ok(!inForce({ at: "2026-12-13T00:00:00Z", temp: true, cancelled: "527/0029/26" }, now));
});

test("a new file that looks like an old one is proposed as its replacement", () => {
  const old = [{ id: "1", name: "UGKO Kutaisi.pdf" }, { id: "2", name: "UGKS Kobuleti.pdf" }];
  assert.equal(likelyReplace("UGKO Kutaisi APR2026.pdf", old)?.id, "1");
  assert.equal(likelyReplace("UGKO_Kutaisi_R02.pdf", old)?.id, "1");
  assert.equal(likelyReplace("UG24 Tbilisi.pdf", old), null);
});

test("the message: tag, button to the changed paragraph, cancelled version", () => {
  const m = notamMessage({ ...base, tag: "cad" }, "https://527th.it");
  assert.equal(m.content, "<@&978783760608804894> <@&978788184618061904>");
  assert.equal(m.embeds[0].author.name, "NOTAM 527/0026/26 · NUOVA REVISIONE");
  assert.equal(openUrl(base, "https://527th.it"), "https://527th.it/it/zona/pubblicazioni/k1/s9?hl=1");
  const c = cancelledMessage(base, { n: 29, y: 26, cancels: "527/0026/26", at: "2026-12-14T14:10:00Z", by: "Spin" }, "https://527th.it");
  assert.match(c.embeds[0].description, /527\/0029\/26 NOTAMC 527\/0026\/26\nB\) 261214 1410Z\nE\) NOTAM ANNULLATO\./);
  assert.deepEqual(c.components, []);
});

test("CLASSIFIED opens and closes the code (option A), the NOTAMC too", () => {
  const t = notamText({ ...base, classified: true }).split("\n");
  assert.equal(t[0], "//// CLASSIFIED ////");
  assert.equal(t[2], "527/0026/26 NOTAMN");
  assert.equal(t[t.length - 1], "//// CLASSIFIED ////");
  assert.ok(!notamText(base).includes("CLASSIFIED"));
  const c = cancelledMessage({ ...base, classified: true }, { n: 27, y: 26, cancels: "527/0026/26", at: "2026-12-15T08:00:00Z", by: "ienatom" }, "https://527th.it");
  assert.match(c.embeds[0].description, /```\n\/\/\/\/ CLASSIFIED \/\/\/\/\n\n527\/0027\/26 NOTAMC/);
});
