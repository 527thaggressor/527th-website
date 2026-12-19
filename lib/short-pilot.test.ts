import { test } from "node:test";
import assert from "node:assert/strict";
import { shortPilot } from "./greenie.ts";

test("pilot name without the mission callsign (Tommy 19/12)", () => {
  for (const [a, b] of [["DUSTOFF 2-1 | Parro", "Parro"], ["Sting 1-2 {527th} iena", "iena"], ["STING 1-4 - ELGRI", "ELGRI"], ["JOKER 1-1[FD][Polonio]", "Polonio"],
    ["[PONTIAC 1.2] PIER", "PIER"], ["Ford_1_2[FD]Topo", "Topo"], ["PEDRO1_2 - =EV= Aviato", "Aviato"], ["=Ghost=", "=Ghost="], ["Spin", "Spin"]]) assert.equal(shortPilot(a), b);
});
