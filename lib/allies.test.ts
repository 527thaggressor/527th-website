import { test } from "node:test";
import assert from "node:assert/strict";
import { ordered, groupsOf, mainGroup, cleanAlly, fitsSeat, seatForLabel, parseFeed, slugOf, ALLIES_ROLE, SQUAD, type Ally } from "./allies.ts";

const FD = "1067424482890891344", STORMO = "1245443080304463935";

test("ordered: stored order kept, defaults added, the generic group always last", () => {
  const stored: Ally[] = [{ role: ALLIES_ROLE, name: "Alleati", short: "ALL", referents: [] }, { role: STORMO, name: "10° Stormo", short: "10S", referents: [] }];
  const o = ordered(stored);
  assert.equal(o[0].role, STORMO);
  assert.equal(o.at(-1)!.role, ALLIES_ROLE);
  assert.ok(o.at(-1)!.generic);
  assert.ok(o.some((a) => a.role === FD));
});
test("groupsOf / mainGroup: roles in our server plus the server they came in through", () => {
  const list = ordered([]);
  assert.equal(mainGroup(list, [ALLIES_ROLE, FD])?.role, FD);
  assert.deepEqual(groupsOf(list, [], STORMO).map((a) => a.role), [STORMO]);
  assert.equal(mainGroup(list, ["123"]), undefined);
});
test("cleanAlly: ids and names checked", () => {
  assert.equal(cleanAlly({ role: "abc", name: "x" }), null);
  assert.equal(cleanAlly({ role: FD, name: "" }), null);
  const a = cleanAlly({ role: FD, name: "Flying Donkeys", short: "", color: "red", guild: "nope", referents: ["695641692111503461", "x", "695641692111503461"], names: { "695641692111503461": "ienatom" } })!;
  assert.equal(a.short, "FLY");
  assert.equal(a.color, undefined);
  assert.equal(a.guild, undefined);
  assert.deepEqual(a.referents, ["695641692111503461"]);
  assert.equal(slugOf({ short: "F.D.", role: FD }), "fd");
});
test("fitsSeat: open seats, squadron seats, group seats", () => {
  assert.ok(fitsSeat(undefined, { level: "guest" }));
  assert.ok(fitsSeat(SQUAD, { level: "cadet" }));
  assert.ok(!fitsSeat(SQUAD, { level: "guest", roles: [FD] }));
  assert.ok(fitsSeat(FD, { level: "guest", roles: [FD] }));
  assert.ok(!fitsSeat(FD, { level: "aggressor", roles: [] }));
  assert.equal(seatForLabel(SQUAD, []), "527th");
  assert.equal(seatForLabel(FD, ordered([])), ordered([]).find((a) => a.role === FD)!.name);
  assert.equal(seatForLabel(undefined, []), "");
});
test("parseFeed: title + Discord timestamp, link from the embed, else the text, else the message", () => {
  const msgs = [
    { id: "1", channel_id: "9", timestamp: "", embeds: [{ title: "**Op Thunder**", url: "https://dks.example/op/1", fields: [{ name: "Time", value: "<t:1766000000:F> - <t:1766010000:t>" }] }] },
    { id: "2", channel_id: "9", timestamp: "", content: "Training BFM <t:1765000000:F> https://example.org/x" },
    { id: "3", channel_id: "9", timestamp: "", content: "Senza data" },
    { id: "4", channel_id: "9", timestamp: "", content: "Notte <t:1765500000:R>" },
  ];
  const evs = parseFeed(msgs, FD, "77");
  assert.equal(evs.length, 3);
  assert.equal(evs[0].title, "Training BFM");
  assert.equal(evs[0].url, "https://example.org/x");
  assert.equal(evs[1].url, "https://discord.com/channels/77/9/4");
  const op = evs.find((e) => e.title === "Op Thunder")!;
  assert.equal(op.url, "https://dks.example/op/1");
  assert.equal(op.start, new Date(1766000000 * 1000).toISOString());
  assert.equal(op.end, new Date(1766010000 * 1000).toISOString());
  assert.equal(op.ally, FD);
});
