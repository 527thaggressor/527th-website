import { test } from "node:test";
import assert from "node:assert/strict";
import { safeName, safePath } from "./ftp.ts";

test("names and paths for the admin file manager", () => {
  assert.equal(safeName("527th_Viper.zip"), true);
  assert.equal(safeName("a/b"), false);
  assert.equal(safeName(".."), false);
  assert.equal(safeName(""), false);
  assert.equal(safePath("Livree/../../etc"), null);
  assert.equal(safePath("Livree/F-16C"), "/Livree/F-16C");
});
