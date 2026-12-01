import { test } from "node:test";
import assert from "node:assert/strict";
import { parseIcs } from "./ics.ts";

const ICS = `BEGIN:VCALENDAR\r
BEGIN:VEVENT\r
UID:abc@google.com\r
DTSTART:20261207T200000Z\r
SUMMARY:JATF Monday\\, missione 12\r
LOCATION:Siria\r
END:VEVENT\r
BEGIN:VEVENT\r
UID:x\r
DTSTART;VALUE=DATE:20261201\r
SUMMARY:Riunione\r
 lunga\r
END:VEVENT\r
BEGIN:VEVENT\r
UID:y\r
DTSTART:20261210T200000Z\r
SUMMARY:Annullato\r
STATUS:CANCELLED\r
END:VEVENT\r
END:VCALENDAR`;

test("reads Google Calendar events, folded lines, skips cancelled", () => {
  const ev = parseIcs(ICS, "JATF");
  assert.deepEqual(ev.map((e) => [e.date, e.title]), [["2026-12-01T00:00", "Riunionelunga"], ["2026-12-07T20:00Z", "JATF Monday, missione 12"]]);
  assert.equal(ev[1].org, "JATF");
  assert.equal(ev[1].location, "Siria");
});
