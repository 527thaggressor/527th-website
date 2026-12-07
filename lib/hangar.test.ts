import { test } from "node:test";
import assert from "node:assert/strict";
import { canSee, dirsOf, kindOf, viewOf } from "./hangar.ts";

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

test("pictures, PDFs and text open in the viewer, the rest downloads", () => {
  assert.equal(viewOf("527th_Patch_Shadows_v5.1.png"), "image");
  assert.equal(viewOf("Foto.JPG"), "image");
  assert.equal(viewOf("527th_Kneeboard_Compilabile_v2.2.pdf"), "frame");
  assert.equal(viewOf("INFO.txt"), "frame");
  for (const n of ["Combattimento.docx", "527th Training .pptx", "527th Moduli.xlsx", "M1_Op_Red_Cedar_v3.1.miz", "OP RED CEDAR V4.cf", "Persian Gulf Charts v1.zip", "README"]) assert.equal(viewOf(n), null);
});
