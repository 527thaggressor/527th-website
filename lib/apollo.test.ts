import { test } from "node:test";
import assert from "node:assert/strict";
import { apolloAnswers, matchMember, messageLink } from "./apollo.ts";

test("Apollo answers: accepted, declined and tentative names", () => {
  const a = apolloAnswers([
    { name: "Time", value: "<t:1797451200:F>" },
    { name: "<:accepted:713124484436983971> Accepted (2)", value: ">>> 141 \\| {527th} iena er beduino\n[FD] Rush" },
    { name: "<:declined:713124484688642068> Declined (1)", value: ">>> [FD] PorcoRosso86" },
    { name: "<:tentative:713214962641666109> Forse (1)", value: ">>> 527 (C) \\| Jeff \"Otter\" Lee" },
  ]);
  assert.deepEqual(a, [
    { name: "141 | {527th} iena er beduino", rsvp: "yes" }, { name: "[FD] Rush", rsvp: "yes" },
    { name: "[FD] PorcoRosso86", rsvp: "no" }, { name: "527 (C) | Jeff \"Otter\" Lee", rsvp: "maybe" },
  ]);
  const m = [{ user: { id: "1", username: "ienatom" }, nick: "141 | {527th} iena er beduino" }, { user: { id: "2", username: "rush", global_name: "[FD] Rush" } }];
  assert.equal(matchMember("141 | {527th} iena er beduino", m)?.user.id, "1");
  assert.equal(matchMember("[FD] Rush", m)?.user.id, "2");
  assert.equal(matchMember("nobody", m), undefined);
  assert.deepEqual(messageLink("https://discord.com/channels/978780170620108801/1544982442270662666/1578003131155882089"), { guild: "978780170620108801", channel: "1544982442270662666", message: "1578003131155882089" });
});
