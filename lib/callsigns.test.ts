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
