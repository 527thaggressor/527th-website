import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCsv, parseSheet, wornRibbons, CATALOG } from "./awards.ts";
import { SNAPSHOT_CSV } from "./awards-snapshot.ts";

const rows = parseCsv(SNAPSHOT_CSV);
const pilots = parseSheet(rows);
const by = (n: string) => pilots.find((p) => p.name === n)!;

test("every sheet column maps to a ribbon", () => {
  const headers = rows.find((r) => r.includes("Cadetto"))!.slice(8);
  // Desert Shield columns are still empty: their ribbons come later.
  const miss = headers.filter((h) => h && !/^desert shield/i.test(h) && !CATALOG.some((m) => m.match.test(h)));
  assert.deepEqual(miss, []);
});
test("Food Meets Host is a golden frame on the Food Meets ribbon", () => {
  assert.deepEqual(by("Andrewalbus").overlays, ["bordo-oro"]);
});
test("Instructor ribbon replaces the Expert one of the same branch", () => {
  const a = by("ienatom").awards;
  assert.ok(a.includes("expert-airforce-instructor") && !a.includes("expert-airforce"));
});
test("reads all 20 pilots with modex and join date", () => {
  assert.equal(pilots.length, 20);
  assert.equal(by("ienatom").modex, "141");
  assert.equal(by("ienatom").since, "2020-12");
  assert.deepEqual(by("Spin").attendance, { squadron: 55, jatf: 55, food: 5 });
});
test("series show only the highest level", () => {
  const a = by("ienatom").awards;
  assert.ok(a.includes("aggressor-year-5") && !a.includes("aggressor") && !a.includes("cadet-2"));
  assert.ok(a.includes("presenza-x50plus") && !a.includes("presenza-x5"));
  assert.ok(a.includes("jatf-x50plus") && !a.includes("jatf-x45"));
  assert.ok(a.includes("food-meets-x4") && !a.includes("food-meets"));
});
test("honors replace the plain campaign ribbon", () => {
  assert.deepEqual(wornRibbons(["iniochos2025", "iniochos2025-honors"]), ["iniochos2025-honors"]);
});
test("precedence follows the sheet's column order", () => {
  assert.deepEqual(wornRibbons(["shadow", "pussyspike", "expert-wwii", "founder", "aggressor-year-3"]), ["founder", "aggressor-year-3", "expert-wwii", "pussyspike", "shadow"]);
  const a = by("ienatom").awards;
  assert.deepEqual(a.slice(0, 2), ["founder", "aggressor-year-5"]);
  assert.equal(a[a.length - 1], "jatf-x50plus");
});
test("catalogue fallback order matches the sheet columns", () => {
  const headers = rows.find((r) => r.includes("Cadetto"))!;
  const fromSheet = [...new Set(headers.map((h) => CATALOG.find((m) => h && m.match.test(h))?.id).filter(Boolean))];
  // Founder is the one exception: always worn before the Aggressor series.
  const noF = (ids: (string | undefined)[]) => ids.filter((id) => id !== "founder");
  assert.deepEqual(noF(CATALOG.map((m) => m.id).filter((id) => fromSheet.includes(id))), noF(fromSheet));
  assert.equal(CATALOG[0].id, "founder");
});
test("every catalogue ribbon has an image", () => {
  for (const m of CATALOG) assert.ok(readFileSync(new URL(`../public/medals/ribbons/${m.id}.webp`, import.meta.url)).length > 0, m.id);
});

import { MEDALS } from "./data.ts";
test("every medal has its full medal and case image", () => {
  for (const m of MEDALS) for (const f of [m.medal, m.case].filter((x): x is string => !!x)) assert.ok(readFileSync(new URL(`../public${f}`, import.meta.url)).length > 0, f);
});

import { pilotFromSheet } from "./data.ts";
test("Angel wears the Iron Cross last in the rack (last sheet column)", () => {
  const a = pilotFromSheet(by("Angel")).medals.map((m) => m.medal);
  assert.equal(a[a.length - 1], "iron-cross");
  assert.ok(!MEDALS.find((m) => m.id === "iron-cross")!.medal);
});

test("headers tolerate small renames (ID/Modex, x10/x10+)", () => {
  const head = ["", "", "", "", "", "", "", "", "Cadetto", "Food Meets x10", "Food Meets x10+", "Presenza x50"];
  const sub = ["Aggressor", "Modex", "527th", "JATF", "Food Meets", "Membro da", "Mesi", "Anni"];
  const r = ["Test", "123", "1", "2", "3", "01/2025", "", "", "AWARDED", "AWARDED", "", "AWARDED"];
  const [p] = parseSheet([head, sub, r]);
  assert.equal(p.modex, "123");
  assert.ok(p.awards.includes("food-meets-x10plus") && p.awards.includes("presenza-x50plus"));
});

test("founder is worn before the aggressor series even if its column comes later", () => {
  for (const p of pilots.filter((p) => p.awards.includes("founder"))) assert.equal(p.awards[0], "founder", p.name);
});

test("Food Meets Host is a golden frame on the Food Meets ribbon, not a ribbon of its own", () => {
  const csv = ",,,,,,,,Cadetto,Food Meets,Food Meets x2,Food Meets Host\nAggressor,Modex,527th,JATF,Food Meets,Membro da,Mesi,Anni,,,,\nHost,001,1,0,2,01/2024,1,0,AWARDED,AWARDED,AWARDED,AWARDED\nGuest,002,1,0,1,01/2024,1,0,AWARDED,AWARDED,,\n";
  const [host, guest] = parseSheet(parseCsv(csv));
  assert.deepEqual(host.awards, ["cadet-2", "food-meets-x2"]);
  assert.deepEqual(host.overlays, ["bordo-oro"]);
  assert.deepEqual(guest.overlays, []);
});

test("attendance survives gviz blanking the text headers of numeric columns", () => {
  const head = ["", "", "", "", "", "", "", "", "Cadetto"];
  const sub = ["Aggressor", "", "", "", "", "Membro da", "", ""];
  const r = ["Test", "947", "50", "48", "1", "12/2020", "71", "5,9", "AWARDED"];
  const [p] = parseSheet([head, sub, r]);
  assert.equal(p.modex, "947");
  assert.deepEqual(p.attendance, { squadron: 50, jatf: 48, food: 1 });
});

test("every medal has an English description and an English name", () => {
  for (const m of CATALOG) {
    assert.ok(m.en, m.id);
    assert.notEqual(m.en!.description, m.description, `${m.id} description not translated`);
    assert.doesNotMatch(m.en!.name, /\b(Presenza|Esperto|Istruttore|Maestro|Fondatore|Cadetto|anno|con onori|Pilota)\b/, m.id);
  }
  assert.equal(CATALOG.find((m) => m.id === "presenza-x50plus")?.en?.name, "527th Aggressor Attendance x50+");
  assert.equal(CATALOG.find((m) => m.id === "iniochos2025-honors")?.en?.name, "Iniochos 2025 with honours");
});
