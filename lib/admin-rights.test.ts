import { test } from "node:test";
import assert from "node:assert/strict";
import { canSection, canActOn, canConfirm, canPanel } from "./admin-rights.ts";

test("officers see every section but testing, warrants only theirs", () => {
  assert.ok(canSection("officer", "alleati") && canSection("officer", "sicurezza") && canSection("officer", "registro"));
  assert.ok(!canSection("officer", "testing"));
  for (const s of ["statistiche", "membri", "file", "gestione", "permessi", "moduli", "presenze", "debrief", "tacview", "parametri", "media", "integrazioni", "registro"] as const) assert.ok(canSection("warrant", s), s);
  for (const s of ["alleati", "dati", "sicurezza", "testing"] as const) assert.ok(!canSection("warrant", s), s);
  assert.ok(!canSection("aggressor", "statistiche") && !canPanel("aggressor") && canPanel("warrant"));
});

test("a warrant acts only on who is below", () => {
  for (const t of ["aggressor", "cadet", "guest", null]) assert.ok(canActOn("warrant", t));
  for (const t of ["warrant", "officer"]) assert.ok(!canActOn("warrant", t));
  assert.ok(canActOn("officer", "officer") && !canActOn("aggressor", "cadet"));
});

test("nobody confirms their own request, only officers confirm", () => {
  assert.ok(canConfirm({ id: "1", level: "officer" }, { byId: "2" }));
  assert.ok(!canConfirm({ id: "1", level: "officer" }, { byId: "1" }));
  assert.ok(!canConfirm({ id: "1", level: "warrant" }, { byId: "2" }));
  process.env.SUPER_ADMINS = "1";
  assert.ok(canConfirm({ id: "1", level: "officer" }, { byId: "1" }));
  delete process.env.SUPER_ADMINS;
});

test("the panel bar has 11 sections and the old addresses land in the new ones", async () => {
  const { NAV, NAV_ALIAS } = await import("./admin-rights.ts");
  assert.equal(NAV.length, 11);
  assert.equal(NAV_ALIAS.permessi, "membri");
  assert.equal(NAV_ALIAS.sicurezza, "membri");
  assert.equal(NAV_ALIAS.tacview, "dati");
  for (const s of Object.values(NAV_ALIAS)) assert.ok((NAV as readonly string[]).includes(s));
});
