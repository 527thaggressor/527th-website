import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseModuleSheet } from "./module-sheet.ts";
import { readXlsx } from "./xlsx.ts";

test("reads the pilot rows of the module sheet", () => {
  const rows = [
    ["MODERN", "", "TOT MOD", "TOT JETS", "JETS"],
    ["", "PILOTI ATTIVI", "", "", "F/A-18C", "F-14B(U)", "Mirage F1", "SU-27 (J-11A)", "MiG29 FC", "Super Carrier", "Spit LF Mk. IX"],
    ["", "Totale per modulo", "", "", "17/20", "1/20"],
    ["1", "Freccia - 947", "18", "8", "Y", "", "Y", "y", "", "Y", "Y"],
    ["2", "ienatom - 141", "3", "1", "", "Y"],
  ];
  assert.deepEqual(parseModuleSheet(rows), [
    { name: "Freccia", modex: "947", has: ["F/A-18C", "F1", "Su-27 (J-11A)", "Supercarrier", "Spitfire LF Mk. IX"] },
    { name: "ienatom", modex: "141", has: ["F14BU"] },
  ]);
});

test("reads an xlsx file", () => {
  const rows = readXlsx(readFileSync(new URL("./fixtures/moduli.xlsx", import.meta.url)));
  assert.deepEqual(parseModuleSheet(rows).map((r) => [r.name, r.modex, r.has.length]), [["Freccia", "947", 3], ["ienatom", "141", 1]]);
});
