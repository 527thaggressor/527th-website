import { test } from "node:test";
import assert from "node:assert/strict";
import { policy } from "./role-policy.ts";

const officer = { id: "1", level: "officer" }, warrant = { id: "2", level: "warrant" };
const ch = (level: string | null, blocked = false) => ({ level, blocked, note: null });

test("officer: officer changes and officer blocks go to Oberkommando", () => {
  delete process.env.SUPER_ADMINS;
  assert.equal(policy(officer, "9", "warrant", undefined, ch("officer")), "discord");
  assert.equal(policy(officer, "9", "officer", undefined, ch("aggressor")), "discord");
  assert.equal(policy(officer, "9", "officer", undefined, ch(null, true)), "discord");
  // Back to Discord after a hand-made officer: still removing an officer.
  assert.equal(policy(officer, "9", "aggressor", { level: "officer", blocked: false }, ch(null)), "discord");
});

test("officer: warrant changes go to Oberkommando, the rest at once", () => {
  assert.equal(policy(officer, "9", "aggressor", undefined, ch("warrant")), "discord");
  assert.equal(policy(officer, "9", "warrant", undefined, ch("aggressor")), "discord");
  assert.equal(policy(officer, "9", "warrant", undefined, ch(null, true)), "direct");
  assert.equal(policy(officer, "9", "cadet", undefined, ch("aggressor")), "direct");
  assert.equal(policy(officer, "9", "aggressor", undefined, ch(null, true)), "direct");
  // Same level as Discord written by hand: no real change.
  assert.equal(policy(officer, "9", "warrant", undefined, ch("warrant")), "direct");
});

test("warrant: only blocks of aggressors and cadets", () => {
  assert.equal(policy(warrant, "9", "aggressor", undefined, ch(null, true)), "direct");
  assert.equal(policy(warrant, "9", "aggressor", undefined, ch("cadet")), "level");
  assert.equal(policy(warrant, "9", "warrant", undefined, ch(null, true)), "above");
  assert.equal(policy(warrant, "9", "officer", undefined, ch("aggressor")), "above");
});

test("warrant: lets someone without a role in as guest, nothing more", () => {
  assert.equal(policy(warrant, "9", undefined, undefined, ch("guest")), "direct");
  assert.equal(policy(warrant, "9", undefined, undefined, ch("aggressor")), "level");
  assert.equal(policy(warrant, "9", "guest", undefined, ch(null, true)), "direct");
  assert.equal(policy(warrant, "9", "aggressor", undefined, ch("guest")), "level");
});

test("super admin: none by default; when set, still makes requests (confirms them himself) and can't be touched", () => {
  assert.equal(policy({ id: "7", level: "officer" }, "9", "warrant", undefined, ch("officer")), "discord");
  process.env.SUPER_ADMINS = "7";
  assert.equal(policy({ id: "7", level: "officer" }, "9", "warrant", undefined, ch("officer")), "discord");
  assert.equal(policy({ id: "7", level: "officer" }, "9", "aggressor", undefined, ch("cadet")), "direct");
  assert.equal(policy(officer, "7", "officer", undefined, ch(null, true)), "super");
  delete process.env.SUPER_ADMINS;
});
