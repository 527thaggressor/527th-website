import { test } from "node:test";
import assert from "node:assert/strict";
import { canSee, dirsOf, kindOf } from "./hangar.ts";

test("Staff folders only for officers and warrants, anywhere in the path", () => {
  assert.equal(canSee(dirsOf("Staff/Verbali"), "aggressor"), false);
  assert.equal(canSee(dirsOf("Missioni/staff"), "cadet"), false);
  assert.equal(canSee(dirsOf("Staff/Verbali"), "warrant"), true);
  assert.equal(canSee(dirsOf("Missioni/Staffetta"), "aggressor"), true);
  assert.equal(canSee(dirsOf("Livree/F-16C"), "cadet"), true);
});

test("Admin folders only for officers and warrants", () => {
  assert.equal(canSee(dirsOf("Admin"), "aggressor"), false);
  assert.equal(canSee(dirsOf("Admin/Verbali"), "cadet"), false);
  assert.equal(canSee(dirsOf("Admin"), "officer"), true);
  assert.equal(canSee(dirsOf("Admin/Verbali"), "warrant"), true);
  assert.equal(canSee(dirsOf("Documenti/Amministrazione"), "aggressor"), true);
});

test("file kinds by extension", () => {
  assert.equal(kindOf("SS26.miz"), "mission");
  assert.equal(kindOf("Regolamento.PDF"), "doc");
  assert.equal(kindOf("viper.zip"), "archive");
  assert.equal(kindOf("tacview.acmi"), "track");
  assert.equal(kindOf("README"), "other");
});
