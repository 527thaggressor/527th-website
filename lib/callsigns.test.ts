import { test } from "node:test";
import assert from "node:assert/strict";
import { CALLSIGN_LISTS, listsFor, randomCallsign } from "./callsigns.ts";

test("JATF lists are parsed, two-word callsigns kept whole", () => {
  const f14 = CALLSIGN_LISTS.find((l) => l.key === "F-14")!.names;
  assert.ok(f14.includes("Black Knight") && f14.includes("Devil Dog") && f14.includes("Devil"));
  assert.ok(CALLSIGN_LISTS.find((l) => l.key === "RU")!.names.includes("Medved"));
});
test("the aircraft's own list comes first and random picks skip used ones", () => {
  assert.equal(listsFor("F/A-18C")[0].key, "F/A-18C");
  assert.equal(listsFor("AH-64D")[0].key, "AH-64D");
  const ah = CALLSIGN_LISTS.find((l) => l.key === "AH-64D")!.names;
  const pick = randomCallsign("AH-64D", ah.slice(1));
  assert.equal(pick, ah[0]);
});
test("callsign menu: DCS, 527th, suggested, all; allies only when they join", async () => {
  const { callsignTabs, searchCallsigns, SQUAD_527 } = await import("./callsigns.ts");
  const tabs = callsignTabs("F-16C");
  assert.deepEqual(tabs.map((t) => t.id), ["dcs", "527", "sugg", "all"]);
  assert.ok(tabs[0].groups[0].names.includes("Viper"));
  assert.deepEqual(tabs[1].groups[0].names, SQUAD_527);
  // one list per aircraft: the 527th GENERAL names are merged into the OM list, no duplicates
  assert.deepEqual(tabs[2].groups.map((g) => g.label), ["F-16 Falcon"]);
  const f16 = tabs[2].groups[0].names;
  assert.ok(f16.includes("Maple") && f16.includes("Acer"));
  assert.equal(new Set(f16.map((n) => n.toLowerCase())).size, f16.length);
  assert.ok(!tabs[3].groups.some((g) => g.label.includes("Flying Donkeys")));
  assert.ok(callsignTabs("F-16C", ["1067424482890891344"])[3].groups.some((g) => g.label.includes("Flying Donkeys")));
  // JATF groups are not offered, even when the "Alleati" role joins
  assert.ok(!callsignTabs("F-16C", ["978796436630159360"])[3].groups.some((g) => ["BK", "LINCI", "4SV"].includes(g.key ?? "")));
  assert.ok(searchCallsigns(tabs, "raf").some((g) => g.label === "Royal Air Force"));
  assert.ok(searchCallsigns(tabs, "razg")[0].names.includes("Razgriz"));
  assert.ok(callsignTabs("UH-1H")[2].groups.some((g) => g.names.includes("Scarface")));
});
