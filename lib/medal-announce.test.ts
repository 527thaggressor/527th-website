import { test } from "node:test";
import assert from "node:assert/strict";
import { gained, lost, nextStep, lineFor, messageFor, slugOf } from "./medal-announce.ts";

const who = { key: "d:1", name: "ienatom", modex: "141", discordId: "123", att: { squadron: 25, jatf: 10, food: 3 } };

test("gained: new ribbons and higher levels, never a step down", () => {
  assert.deepEqual(gained([{ id: "presenza-x25", from: "presenza-x20" }, { id: "expert-navy", from: null }, { id: "jatf-x5", from: "jatf-x10" }]), ["presenza-x25", "expert-navy"]);
  assert.deepEqual(gained([{ id: "aggressor", from: "cadet-2" }]), ["aggressor"]);
});

test("lost: removed or stepped down; an upgrade keeps the old message", () => {
  assert.deepEqual(lost([{ id: null, from: "expert-navy" }, { id: "jatf-x5", from: "jatf-x10" }, { id: "presenza-x25", from: "presenza-x20" }]), ["expert-navy", "jatf-x10"]);
});

test("next step and lines", () => {
  assert.equal(nextStep("presenza-x25", who.att), "prossima x30 tra 5");
  assert.equal(nextStep("jatf-x45", { ...who.att, jatf: 47 }), "prossima x50+ tra 3");
  assert.equal(nextStep("presenza-x50plus", who.att), null);
  assert.equal(lineFor(["presenza-x25"], who, { kind: "event", title: "Silent Strait – Day 12" }), "25 presenze · dopo Silent Strait – Day 12");
  assert.equal(lineFor(["presenza-x25", "jatf-x10"], who, { kind: "event", title: "Day 12" }), "dopo Day 12");
  assert.equal(lineFor(["aggressor-year-3"], who, { kind: "auto" }), "3 anni nel 527th");
  assert.equal(lineFor(["aggressor-year-1"], who, { kind: "auto" }), "1 anno nel 527th");
  assert.equal(lineFor(["expert-navy"], who, { kind: "hand", by: "Ned" }), "assegnata da Ned");
});

test("message: one pilot, profile button, tag only when allowed", () => {
  const m = messageFor(who, ["presenza-x25"], { kind: "event", title: "Day 12" }, "https://527th.it", true);
  assert.equal(m.content, "Bravo Zulu <@123>! 🎖️");
  assert.deepEqual(m.allowed_mentions.users, ["123"]);
  assert.equal(m.embeds[0].title, "Nuova medaglia · Presenza 527th Aggressor x25");
  assert.equal(m.embeds[0].url, "https://527th.it/it/roster/ienatom");
  assert.equal(m.components[0].components[0].label, "Profilo di ienatom");
  assert.match(m.embeds[0].description!, /prossima x30 tra 5/);
  const quiet = messageFor(who, ["presenza-x25", "jatf-x10"], { kind: "event", title: "Day 12" }, "https://527th.it", false);
  assert.equal(quiet.content, "Bravo Zulu **ienatom**! 🎖️");
  assert.deepEqual(quiet.allowed_mentions.users, []);
  assert.equal(quiet.embeds[0].title, "2 nuove medaglie · ienatom");
  const bday = messageFor(who, ["aggressor-year-3"], { kind: "auto" }, "https://527th.it", true);
  assert.match(bday.content, /^Buon anniversario/);
  assert.equal(slugOf("Mad Dog"), "mad-dog");
});
