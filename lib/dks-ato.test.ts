import { test } from "node:test";
import assert from "node:assert/strict";
import { atoFlight, atoToEvent, mergeEvents, type AtoEntry } from "./dks-ato.ts";
import type { SquadEvent } from "./data.ts";

const seats = (labels: (string | null)[], back = false) => labels.flatMap((l, i) => [
  { position: i + 1, crewSlot: "pilot", pilotLabel: l }, ...(back ? [{ position: i + 1, crewSlot: "back", pilotLabel: null }] : [])]);

// Shape of a real "ato.list" entry (Broken Spear, 2/12/2026), trimmed.
const OP: AtoEntry = {
  id: "cmws7jmce002dl2083v2v5tsm", kind: "op", name: "Broken Spear_fin", scheduledAt: "2026-12-01T20:00:00.000Z", serverName: "Flying Donkeys Server",
  durationMinutes: 90, briefingNotes: "La coalizione RED ha rafforzato la base di Hama.\n", coverImageUrl: "https://dv5d7x9ikh.ufs.sh/f/x", status: "open", isDraft: false,
  theater: "Syria", publishedSlug: "62d30b4b-d96e-4be1-94bf-14a5a17384a9", squadronName: "Flying Donkeys", coalitionName: "Joint Air Task Force",
  flights: [
    { callsign: "CAP_FORD_F15", plane: "F15E", missionType: "", seats: seats([null, null, null, null], true) },
    { callsign: "CSAR_PEDRO_1_2", plane: "UH1H", missionType: "", seats: seats(["Aviators"], true) },
    { callsign: "STRIKE_STING_F18", plane: "FA18C", missionType: "", seats: seats([null, "ienatom", "angel9836", "elgri"]) },
  ],
  attendance: [
    { label: "ienatom", status: "attending", seats: ["STRIKE_STING_F18-2"] }, { label: "ned_ita", status: "maybe", seats: [] },
    { label: "Rush", status: "declined", seats: [], note: "Non posso" }, { label: "Porco Rosso", status: "attending", seats: [] },
  ],
  categories: [{ name: "💻 ATC", signups: [{ label: "Porco Rosso" }] }, { name: "✈️ AWACS", signups: [] }],
};

test("ATO flights: name, number, task, aircraft and the pilots in their seats (back seats ignored)", () => {
  assert.deepEqual(atoFlight(OP.flights![0]), { name: "Ford", number: 1, aircraft: "F-15E", task: "CAP", size: 4, pilots: ["", "", "", ""] });
  assert.deepEqual(atoFlight(OP.flights![1]), { name: "Pedro", number: 2, aircraft: "UH-1H", task: "CSAR", size: 1, pilots: ["Aviators"] });
  assert.deepEqual(atoFlight(OP.flights![2]).pilots, ["", "ienatom", "angel9836", "elgri"]);
});

test("an ATO op becomes a read-only site event that sends sign-ups to DKS", () => {
  const e = atoToEvent(OP, "wing1");
  assert.equal(e.title, "Broken Spear fin");
  assert.equal(e.theatre, "Siria");
  assert.equal(e.type, "operation");
  assert.equal(e.server, "Flying Donkeys Server");
  assert.equal(e.minutes, 90);
  assert.deepEqual(e.rsvp, { yes: ["ienatom", "Porco Rosso"], maybe: ["ned_ita"], no: ["Rush"] });
  assert.equal(e.notes, "💻 ATC: Porco Rosso");
  assert.equal(e.dksOp, "https://www.digitalkneeboardsimulator.com/?ato=wing1");
  assert.equal(e.dks, "https://www.digitalkneeboardsimulator.com/view/62d30b4b-d96e-4be1-94bf-14a5a17384a9");
  assert.equal(e.dksFrom, "Flying Donkeys · Joint Air Task Force");
  assert.equal(e.brief, "La coalizione RED ha rafforzato la base di Hama.");
});

test("a site event linked to the op's kneeboard takes DKS's data; other ops are added by date", () => {
  const op = atoToEvent(OP);
  const site: SquadEvent = { id: "broken-spear", title: "Broken Spear", type: "campaign", date: "2026-12-01T21:00:00Z", theatre: "Siria", mode: "dynamic", flights: [], dks: op.dks, image: "/events/x.webp" };
  const other: SquadEvent = { id: "t", title: "T", type: "training", date: "2026-11-30T20:00:00Z", theatre: "Caucaso", mode: "fixed", flights: [] };
  const later = { ...atoToEvent({ ...OP, id: "zzzzzz999999", name: "Next op", publishedSlug: null, scheduledAt: "2026-12-09T20:00:00Z" }) };
  const all = mergeEvents([site, other], [op, later]);
  assert.deepEqual(all.map((e) => e.id), ["t", "broken-spear", later.id]);
  const m = all[1];
  assert.equal(m.type, "campaign");
  assert.equal(m.date, "2026-12-01T20:00:00.000Z");
  assert.equal(m.mode, "fixed");
  assert.equal(m.flights.length, 3);
  assert.equal(m.image, "https://dv5d7x9ikh.ufs.sh/f/x");
  assert.ok(m.dksOp);
});

test("a site event linked to a DKS op by id takes the op's data", async () => {
  const { mergeEvents } = await import("./dks-ato.ts");
  const site = { id: "ss-12", title: "Silent Strait 12", type: "campaign", date: "2027-01-13T20:00Z", theatre: "Golfo Persico", mode: "dynamic", flights: [], dksId: "op1" } as never;
  const op = { id: "dks-x-op1", dksId: "op1", title: "SS12 on DKS", type: "operation", date: "2027-01-13T19:30Z", theatre: "Golfo Persico", mode: "fixed", flights: [], dksOp: "https://dks" } as never;
  const out = mergeEvents([site], [op]);
  assert.equal(out.length, 1);
  assert.equal(out[0].id, "ss-12");
  assert.equal(out[0].date, "2027-01-13T19:30Z");
  assert.equal(out[0].dksOp, "https://dks");
});
