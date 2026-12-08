import { test } from "node:test";
import assert from "node:assert/strict";
import { atoFlight, atoToOp, rosterIds, pickMission, channelIds, type AtoEntry } from "./dks-ato.ts";
import { mergeRows, matcher } from "./planner-events.ts";
import { draftFromPlanner, eventFromPlanner, toEventV2, EMPTY } from "./op-draft.ts";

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

test("an ATO op in the site's shape: flights with steady ids, seats, support roles, answers", () => {
  const o = atoToOp(OP, "wing1");
  assert.equal(o.title, "Broken Spear fin");
  assert.equal(o.theatre, "Siria");
  assert.equal(o.minutes, 90);
  assert.equal(o.server, "Flying Donkeys Server");
  assert.equal(o.link, "https://www.digitalkneeboardsimulator.com/?ato=wing1");
  assert.equal(o.view, "https://www.digitalkneeboardsimulator.com/view/62d30b4b-d96e-4be1-94bf-14a5a17384a9");
  assert.deepEqual(o.fixed.map((f) => [f.id, f.name, f.number, f.aircraft, f.size, f.task]), [
    ["dk-cap-ford-f15", "Ford", 1, "F-15E", 4, "BARCAP"], ["dk-csar-pedro-1-2", "Pedro", 2, "UH-1H", 1, "CSAR"], ["dk-strike-sting-f18", "Sting", 1, "F/A-18C", 4, "STRIKE"]]);
  assert.deepEqual(o.seats.filter((x) => !x.key.startsWith("s:")), [
    { key: "dk-csar-pedro-1-2", slot: 0, label: "Aviators" }, { key: "dk-strike-sting-f18", slot: 1, label: "ienatom" },
    { key: "dk-strike-sting-f18", slot: 2, label: "angel9836" }, { key: "dk-strike-sting-f18", slot: 3, label: "elgri" }]);
  // one support role per category; the ATC is taken
  assert.deepEqual(o.support.map((x) => [x.id, x.role]), [["dk-r-atc", "ATC"], ["dk-r-awacs", "AWACS"]]);
  assert.ok(o.seats.some((x) => x.key === "s:dk-r-atc" && x.label === "Porco Rosso"));
  assert.deepEqual(o.answers.find((a) => a.label === "Rush"), { label: "Rush", status: "no", seated: false, note: "Non posso" });
  assert.equal(o.answers.find((a) => a.label === "Porco Rosso")?.seated, true);
  // in a seat without an answer: counted as attending
  assert.equal(o.answers.find((a) => a.label === "elgri")?.status, "yes");
  // same op read again: same ids
  assert.deepEqual(atoToOp(OP).fixed.map((f) => f.id), o.fixed.map((f) => f.id));
});

test("DKS names → Discord ids from the roster avatars", () => {
  const ids = rosterIds({ members: [{ label: "ienatom", user: { image: "https://cdn.discordapp.com/avatars/695641692111503461/abc.png", name: "Iena" } }, { label: "nobody", image: "https://lh3.googleusercontent.com/x" }] });
  assert.equal(ids.ienatom, "695641692111503461");
  assert.equal(ids.iena, "695641692111503461");
  assert.equal(ids.nobody, undefined);
  const m = matcher(ids, [{ id: "1".repeat(18), names: ["Ned", "ned_ita"] }]);
  assert.equal(m("IENATOM"), "695641692111503461");
  assert.equal(m("ned_ita"), "1".repeat(18));
  assert.equal(m("Rush"), undefined);
});

test("sign-ups after a read: DKS wins on seats and answers, site Ci sono stay as seat to take", () => {
  const o = atoToOp(OP);
  const id = (l: string) => ({ ienatom: "695641692111503461", ned_ita: "237564159825412096" } as Record<string, string>)[l];
  const row = (discord_id: string, rsvp: string, flight: string | null = null, slot: number | null = null) => ({ discord_id, name: discord_id, rsvp, reserve: 0, flight, slot, aircraft: null, coal: "blue", updated_at: "2026-12-08T10:00:00Z" });
  const rows = [row("111111111111111111", "yes"), row("237564159825412096", "no"), row("222222222222222222", "yes", "dk-cap-ford-f15", 0)];
  const m = mergeRows(o, rows, ["222222222222222222"], id, () => undefined, "2026-12-08T12:00:00Z");
  const by = Object.fromEntries(m.rows.map((r) => [r.discord_id, r]));
  assert.equal(by["695641692111503461"].flight, "dk-strike-sting-f18");
  assert.equal(by["695641692111503461"].slot, 1);
  assert.equal(by["237564159825412096"].rsvp, "maybe");            // DKS says maybe: DKS wins
  assert.equal(by["dks:Rush"].rsvp, "no");                         // not matched: kept under the DKS name
  assert.equal(by["111111111111111111"].rsvp, "yes");              // said yes on the site: stays, seat to take
  assert.equal(by["111111111111111111"].flight, null);
  assert.equal(by["222222222222222222"], undefined);               // was on DKS, left it: gone
  assert.ok(!m.answers.includes("111111111111111111"));
  assert.ok(m.seated.includes("695641692111503461"));
});

test("an event made from a DKS op takes date, map, flights; the site keeps title, type and files", () => {
  const o = atoToOp(OP);
  const d = draftFromPlanner({ ...EMPTY, kind: "campaign", title: "", campaign: { name: "Broken Spear", day: 2 } }, o);
  assert.equal(d.title, "Broken Spear fin");
  assert.equal(d.date, "2026-12-01");
  assert.equal(d.time, "20:00");
  assert.equal(d.tz, "UTC");
  assert.equal(d.hours, 1.5);
  assert.equal(d.dks?.announce, true);
  const ev = toEventV2(d);
  assert.equal(ev.date, "2026-12-01T20:00:00.000Z");
  assert.equal(ev.server, "Flying Donkeys Server");
  assert.equal(ev.image, "https://dv5d7x9ikh.ufs.sh/f/x");
  assert.equal(ev.op?.dks?.id, OP.id);
  assert.equal(ev.op?.fixed.length, 3);
  // DKS moves the op by an hour: the event follows
  const later = { ...o, date: "2026-12-01T21:00:00.000Z" };
  const r = eventFromPlanner({ ...ev, id: "x" }, later, ev.op!.dks!, false);
  assert.equal(r.moved, true);
  assert.equal(r.flights, false);
  assert.equal(r.event.date, "2026-12-01T21:00:00.000Z");
  assert.equal(r.event.title, ev.title);
});

test("the DKS debrief of an op: linked first, else the one in its time window", () => {
  const op = { id: "op1", date: "2026-12-01T20:00:00Z", minutes: 90 };
  assert.equal(pickMission([{ id: "a", startedAt: "2026-12-01T20:10:00Z" }, { id: "b", atoEntryId: "op1", startedAt: "2026-11-01T00:00:00Z" }], op)?.id, "b");
  assert.equal(pickMission([{ id: "a", startedAt: "2026-11-24T20:10:00Z" }, { id: "c", startedAt: "2026-12-01T20:05:00Z" }], op)?.id, "c");
  assert.equal(pickMission([{ id: "a", startedAt: "2026-11-24T20:10:00Z" }], op), undefined);
});

test("channels where the DKS bot announces, from the squadron settings", () => {
  assert.deepEqual(channelIds([{ name: "527th", atoChannelId: "978793848614563900", lsoChannelId: "111111111111111111" }, { atoChannelId: null }]), ["978793848614563900"]);
});
