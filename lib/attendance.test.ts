import { test } from "node:test";
import assert from "node:assert/strict";
import { monthsIn, autoAwards, awardsFor, awardDiff, suggest, plainName, sheetRows, inExcel } from "./attendance.ts";
import { gridToPilots, serialDate } from "./sheet-import.ts";
import { parseSheet } from "./awards.ts";

test("months like DATEDIF(…;\"M\")", () => {
  assert.equal(monthsIn("2020-12-02", "2026-12-07"), 72);
  assert.equal(monthsIn("2020-12-21", "2026-12-07"), 71);
  assert.equal(monthsIn("2020-12-21", "2026-12-21"), 72);
  assert.equal(monthsIn("2025-03-28", "2026-12-07"), 20);
  assert.equal(monthsIn("2026-12", "2026-12-07"), 0);
});

test("the sheet formulas", () => {
  const a = autoAwards("2020-12-02", { squadron: 50, jatf: 48, food: 1 }, "2026-12-07");
  assert.ok(a.includes("aggressor-year-6") && !a.includes("aggressor-year-7"));
  assert.ok(a.includes("presenza-x50plus") && a.includes("jatf-x45") && !a.includes("jatf-x50plus"));
  assert.ok(a.includes("food-meets") && !a.includes("food-meets-x2"));
  // Cadetto from the day of the promotion, Aggressor at six months (Tommy 17/12/2026).
  assert.deepEqual(autoAwards("2026-11-20", { squadron: 0, jatf: 0, food: 0 }, "2026-12-07"), ["cadet-2"]);
  // No "Membro da" = still a cadet: attendance is kept, no medals.
  assert.deepEqual(autoAwards("", { squadron: 12, jatf: 5, food: 2 }, "2026-12-07"), []);
  assert.deepEqual(autoAwards("2026-10-20", { squadron: 4, jatf: 0, food: 0 }, "2026-12-07"), ["cadet-2"]);
  assert.ok(autoAwards("2026-05-01", { squadron: 0, jatf: 0, food: 10 }, "2026-12-07").includes("food-meets-x10plus"));
});

test("worn rack: hand-given + computed, one level per series", () => {
  const w = awardsFor(["founder", "presenza-x5", "master-aa"], "2025-03-28", { squadron: 25, jatf: 5, food: 0 }, "2026-12-07");
  assert.equal(w[0], "founder");
  assert.ok(w.includes("presenza-x25") && !w.includes("presenza-x5") && w.includes("aggressor-year-1") && w.includes("jatf-x5"));
  const d = awardDiff(["presenza-x20"], ["presenza-x25"]);
  assert.equal(d[0].id, "presenza-x25");
});

test("Tacview names: database first, then callsign, then modex", () => {
  const users = [{ id: "1", name: "Spin", modex: "939" }, { id: "2", name: "Pimo", modex: "025" }];
  assert.deepEqual(suggest("Ghostrider", users, [{ name: "Ghostrider", id: "1" }]), { id: "1", why: "db" });
  assert.deepEqual(suggest("025 | Pimo", users, []), { id: "2", why: "name" });
  assert.deepEqual(suggest("939 Viper", users, []), { id: "1", why: "modex" });
  assert.deepEqual(suggest("Bandit Lead", users, [{ name: "Bandit Lead", id: null, ignored: true }]), { id: "", why: "ai" });
  assert.ok(plainName("{527th} ElGri", "ElGri") && !plainName("Ghostrider", "Spin"));
});

test("raw grid with date serials keeps the day; backup sheet reads back the same", () => {
  assert.equal(serialDate(44167), "02/12/2020");
  const grid = [
    ["", "", "Presenze", "", "", "", "", "", "Founder", "Cadetto", "Aggressor", "Presenza x5", "Master AA"],
    ["Aggressor", "Modex", "527th", "JATF", "Food Meets", "Membro da", "Mesi", "Anni"],
    ["Freccia", 947, 50, 48, 1, 44167, 72, 6, "AWARDED", "AWARDED", "AWARDED", "AWARDED", "AWARDED"],
  ];
  const [p] = gridToPilots(grid);
  assert.equal(p.since, "2020-12-02");
  assert.equal(p.attendance.squadron, 50);
  const back = parseSheet(sheetRows([{ ...p, awards: awardsFor(p.awards, p.since, p.attendance) }], "07/12/2026 03:00").map((r) => r.map(String)));
  assert.equal(back[0].name, "Freccia");
  assert.equal(back[0].since, "2020-12-02");
  assert.ok(back[0].awards.includes("master-aa") && back[0].awards.includes("presenza-x50plus"));
});

test("missions before 15/9/2026 are already in the Excel sheet (Tommy 17/12)", () => {
  assert.equal(inExcel("2026-09-14T18:30:00.000Z"), true);
  assert.equal(inExcel("2026-09-14T22:30:00.000Z"), false);   // 15/9 00:30 in Italy
  assert.equal(inExcel("2026-09-15T19:00:00.000Z"), false);
  assert.equal(inExcel("2026-06-01"), true);
  assert.equal(inExcel("2026-12-16T19:00:00.000Z"), false);
});
