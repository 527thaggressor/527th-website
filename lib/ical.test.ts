import { test } from "node:test";
import assert from "node:assert/strict";
import { fold, toIcs, fromSquadEvent, googleAddLink, subscribeLinks } from "./ical.ts";
import type { SquadEvent } from "./data.ts";

const ev: SquadEvent = { id: "training-aar", title: "Training: AAR, KC-135", type: "training", date: "2026-12-09T20:00Z", theatre: "Caucaso", mode: "fixed", minutes: 90, server: "527th Training", flights: [{ name: "Enfield", number: 7, aircraft: "F/A-18C", task: "AAR", size: 4, pilots: ["ienatom"] }] };

test("long lines are folded at 75 octets", () => {
  const f = fold("DESCRIPTION:" + "è".repeat(80));
  for (const l of f.split("\r\n")) assert.ok(Buffer.byteLength(l) <= 75);
  assert.equal(f.replace(/\r\n /g, ""), "DESCRIPTION:" + "è".repeat(80));
});

test("an event becomes a VEVENT in UTC with escaped text and end time", () => {
  const ics = toIcs([fromSquadEvent(ev, "https://527th.it")], { name: "527th", now: new Date("2026-12-06T10:00Z") });
  assert.match(ics, /BEGIN:VEVENT\r\nUID:training-aar@527th\.it/);
  assert.match(ics, /DTSTART:20261209T200000Z/);
  assert.match(ics, /DTEND:20261209T213000Z/);
  assert.match(ics, /SUMMARY:527th · Training: AAR\\, KC-135/);
  assert.match(ics, /Posti: 1\/4/);
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
});

test("a DKS op keeps the same UID however its title changes", () => {
  const a = fromSquadEvent({ ...ev, id: "dks-x-1", dksId: "op42" }, "https://527th.it");
  assert.equal(a.uid, "dks-op42@527th.it");
});

test("Google and webcal links", () => {
  assert.match(googleAddLink(fromSquadEvent(ev, "https://527th.it")), /dates=20261209T200000Z%2F20261209T213000Z/);
  const s = subscribeLinks("https://527th.it");
  assert.equal(s.webcal, "webcal://527th.it/calendario.ics");
  assert.match(s.google, /cid=webcal%3A%2F%2F527th\.it%2Fcalendario\.ics/);
});

test("personal feed tokens can't be forged and the reminder is only where asked", async () => {
  const { personalToken, readPersonalToken } = await import("./ical-token.ts");
  const tok = personalToken("123456789012345678", "s");
  assert.equal(readPersonalToken(tok, "s"), "123456789012345678");
  assert.equal(readPersonalToken(tok.replace(/^1/, "9"), "s"), null);
  assert.equal(readPersonalToken(tok, "other"), null);
  const plain = toIcs([fromSquadEvent(ev, "https://527th.it")], { name: "x" });
  const mine = toIcs([{ ...fromSquadEvent(ev, "https://527th.it"), alarm: 15 }], { name: "x" });
  assert.doesNotMatch(plain, /VALARM/);
  assert.match(mine, /TRIGGER:-PT15M/);
});
