import { test } from "node:test";
import assert from "node:assert/strict";
import { isHumanName } from "./acmi.ts";

// Names from the Tacview of the site (11/12/2026).
test("players are players", () => {
  for (const n of ["STING 1-4 - ELGRI", "HORNET 1-2 - Alevenom", "Vodka 1-2 - [FD] Grampa", "[FD] Grampa - MIghty 1-2", "STING 1-1 | Parro", "{527th}(C)Fenrir", "Tomwair", "=Ghost=", "GOD 1-1 / WOLF 107", "Cuda 3-1 {527th} iena"])
    assert.equal(isHumanName(n, "FA-18C_hornet"), true, n);
});
test("AI is AI", () => {
  for (const [n, ac] of [["Aerial-2-1", "KC-135"], ["AutoCAP CAP 1540-1", "F-14A-135-GR"], ["MiG-29A No.1_AID-71-01", "MiG-29A"], ["KC135 - Arco 1-1", "KC-135"], ["S3B - Bloodhound 1-1 - PINK23", "S-3B Tanker"], ["Darkstar", "E-3A"], ["Navy One", "S-3B Tanker"], ["TEXACO_REC-1", "A6E"], ["Big Eye", "E-2C"], ["CAT Airline Traffic DEP OMDB-X? 010 Unit 01", "A_320"], ["RED_CAP_MIG21_e-1-1", "MiG-21Bis"], ["Red Intercept No-1-1", "F-14A-135-GR"]])
    assert.equal(isHumanName(n, ac), false, n);
});

test("a name matched to a member is always a player", () => {
  assert.equal(isHumanName("Enfield-1-1", "F-16C_50"), false);
  assert.equal(isHumanName("Enfield-1-1", "F-16C_50", new Set(["Enfield-1-1"])), true);
});
