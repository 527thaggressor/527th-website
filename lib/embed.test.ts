import { test } from "node:test";
import assert from "node:assert/strict";
import { eventEmbed } from "./embed.ts";

test("embed lists every flight with its open positions and the artwork", () => {
  const e = eventEmbed({ id: "x", title: "Op", type: "campaign", date: "2026-12-02T21:00+01:00", theatre: "Golfo", mode: "dynamic",
    flights: [{ name: "Viper", number: 6, aircraft: "F-16C", task: "SEAD", size: 4, pilots: ["Spin"] }], image: "/events/a.webp", rsvp: { yes: ["Spin"], maybe: [], no: [] } }, "https://527th.it");
  const f = e.fields.find((x) => x.name.startsWith("Viper 6"))!;
  assert.equal(f.name, "Viper 6 · 1/4");
  assert.match(f.value, /`1` Spin\n`2` \*libero\*/);
  assert.equal(e.fields[0].value, "<t:1796241600:F> (<t:1796241600:R>)");
  assert.equal(e.image?.url, "https://527th.it/events/a.webp");
});

test("mission line, controllers and SRS show when set", () => {
  const e = { id: "x", title: "T", type: "operation" as const, date: "2026-12-02T20:00:00Z", theatre: "Siria", mode: "fixed" as const, flights: [],
    mission: "PvE", era: "modern", tod: "night", side: "blue", access: ["978783760608804894", "1067424482890891344"], srs: "251.000", muster: 15,
    controllers: [{ role: "AWACS" as const, callsign: "Magic", position: "Picture", base: "Incirlik" }] };
  const f = eventEmbed(e, "https://527th.it", "it").fields;
  assert.equal(f.find((x) => x.name === "Missione")?.value.split("\n")[0], "PvE · Moderno (dal 2000) · Siria · Notte");
  assert.equal(f.find((x) => x.name === "Controllori")?.value, "`AWACS` Magic · Picture · Incirlik");
  assert.match(f.find((x) => x.name === "SRS")!.value, /15 min prima/);
  assert.match(f.find((x) => x.name === "Missione")!.value, /Aperto a: Aggressor, Flying Donkeys/);
});

test("header and corner logo follow the event type; the title links DKS when set", () => {
  const base = { id: "x", title: "T", date: "2026-12-02T20:00:00Z", theatre: "Siria", mode: "fixed" as const, flights: [] };
  const tr = eventEmbed({ ...base, type: "training" }, "https://527th.it", "it");
  assert.equal(tr.author?.name, "527th Tactical School");
  assert.equal(tr.thumbnail?.url, "https://527th.it/img/embed-school.png");
  assert.equal(tr.url, "https://527th.it/it/operazioni/x");
  const op = eventEmbed({ ...base, type: "operation", dks: "https://dks.example/ev/1" }, "https://527th.it", "it");
  assert.equal(op.author?.name, "527th Aggressor Squadron");
  assert.equal(op.url, "https://dks.example/ev/1");
});

test("op announcement: squadron counter in grey under the answers, cadets only when there are some", async () => {
  const { opEmbed } = await import("./embed.ts");
  const op = { v: 2 as const, kind: "operation" as const, coals: ["blue" as const], fixed: [], dyn: [], support: [], files: [], mods: [], holdMin: 120, debrief: false, changes: [] };
  const ev = { id: "x", title: "Op", type: "operation" as const, date: "2026-12-02T20:00:00Z", theatre: "Siria", mode: "fixed" as const, flights: [], op };
  const row = (id: string, rsvp: string, lvl?: string) => ({ id, name: id, rsvp, flight: null, slot: null, lvl });
  const last = (rows: ReturnType<typeof row>[]) => opEmbed(ev as never, { rows, flights: [] }, "https://527th.it").fields.at(-1)!;
  assert.equal(last([row("a", "yes", "officer"), row("b", "yes", "aggressor"), row("c", "yes"), row("d", "maybe", "aggressor")]).value, "-# Aggressor presenti · 2");
  assert.equal(last([row("a", "yes", "aggressor"), row("e", "yes", "cadet")]).value, "-# Aggressor presenti · 1 · Cadetti presenti · 1");
  assert.match(last([row("c", "yes")]).name, /Non ci sono/);
});
