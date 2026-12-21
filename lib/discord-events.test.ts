import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { announcement, roleTag, withSignups } from "./discord-events.ts";
import { validSignature } from "./discord-verify.ts";
import type { SquadEvent } from "./data.ts";

const ev: SquadEvent = { id: "ss-12", title: "Silent Strait 12", type: "campaign", date: "2027-01-13T20:00Z", theatre: "Golfo Persico", mode: "fixed", minutes: 120,
  flights: [{ name: "Colt", number: 6, aircraft: "F-16C", task: "SEAD", size: 2, pilots: ["ienatom"] }, { name: "Uzi", number: 3, aircraft: "F/A-18C", task: "Strike", size: 2, pilots: [] }] };
const st = { rows: [{ id: "1", name: "Parro", rsvp: "yes", reserve: false, flight: "b1", slot: 0, aircraft: null }], flights: [] };
const before = Date.parse("2027-01-10T00:00Z");

test("sign-ups made on the site and on Discord fill the flights", () => {
  const e = withSignups(ev, st);
  assert.deepEqual(e.flights[1].pilots, ["Parro", ""]);
  assert.deepEqual(e.rsvp?.yes, ["Parro"]);
});

test("the announcement has the three answers, the site link and a menu of the free seats", () => {
  const a = announcement(ev, st, "it", before);
  const [buttons, menu] = a.components;
  assert.deepEqual(buttons.components.map((c) => ("custom_id" in c ? c.custom_id : "link")), ["ev:yes:ss-12", "ev:maybe:ss-12", "ev:no:ss-12", undefined].map((x) => x ?? "link"));
  const opts = (menu.components[0] as { options: { value: string }[] }).options.map((o) => o.value);
  assert.deepEqual(opts, ["b0:1", "b1:1", "leave"]);
  assert.match(a.embeds[0].fields.find((f) => f.name.startsWith("Uzi"))!.value, /Parro/);
});

test("a cancelled event loses the buttons and says so", () => {
  const a = announcement({ ...ev, cancelled: true }, st, "it", before);
  assert.equal(a.components.length, 0);
  assert.match(a.embeds[0].title, /ANNULLATO/);
});

test("only requests signed with the app's key pass", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const hex = (publicKey.export({ format: "der", type: "spki" }) as Buffer).subarray(12).toString("hex");
  const body = '{"type":1}', ts = "1700000000";
  const sig = sign(null, Buffer.from(ts + body), privateKey).toString("hex");
  assert.equal(validSignature(body, sig, ts, hex), true);
  assert.equal(validSignature(body + " ", sig, ts, hex), false);
});

test("role tags: only in the 527th server, pinging only on the first post", () => {
  const known = [{ id: "c1", guild: "g527" }, { id: "c2", guild: "gfd" }];
  const tag = ["978783760608804894", "978788184618061904"];
  const first = roleTag(tag, "c1", known, true, "g527");
  assert.equal(first.content, "<@&978783760608804894> <@&978788184618061904>");
  assert.deepEqual(first.allowed_mentions, { parse: [], roles: tag });
  assert.deepEqual(roleTag(tag, "c1", known, false, "g527").allowed_mentions.roles, []);
  assert.equal(roleTag(tag, "c2", known, true, "g527").content, "");
  assert.equal(roleTag(undefined, "c1", known, true, "g527").content, "");
  assert.equal(roleTag(["@everyone"], "c1", known, true, "g527").content, "");
});
