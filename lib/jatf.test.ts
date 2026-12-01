import test from "node:test";
import assert from "node:assert/strict";
import { jatfEvents } from "./jatf.ts";

test("JATF bookings become confirmed events in UTC", () => {
  const ev = jatfEvents({
    "2026-12-16": { title: "To Paris and back", type: "PvEvP", era: "WW2", time: "19:30", status: "confirmed" },
    "2026-12-14": { title: "", type: "PvE", era: "Cold War", time: "20:00", status: "confirmed" },
    "2026-12-21": { title: "Pending one", status: "pending" },
  });
  assert.deepEqual(ev.map((e) => [e.date, e.title]), [["2026-12-14T20:00Z", "JATF PvE mission"], ["2026-12-16T19:30Z", "To Paris and back"]]);
  assert.equal(ev[1].location, "PvEvP · WW2");
});
