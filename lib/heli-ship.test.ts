import { test } from "node:test";
import assert from "node:assert/strict";
import { relTo, readHeli } from "./heli.ts";
import { withDefaults } from "./stats-params.ts";
import type { Obj } from "./acmi.ts";

// A ship sailing north at 20 kt; the helicopter hovers 20 s over its deck, sets down and stays on it (Tommy 19/12).
test("helicopter on a moving deck: hover and slide relative to the ship", () => {
  const v = 20 * 0.514444, t: number[] = [], x: number[] = [], y: number[] = [], z: number[] = [], hdg: number[] = [];
  for (let s = 0; s <= 60; s += 0.25) { t.push(s); x.push(0); y.push(v * s); z.push(s < 30 ? 23 : 20); hdg.push(0); }
  const base = { id: "", type: "", name: "", pilot: "", group: "", coal: "", color: "", t0: 0, t1: 60, removed: false, destroyed: false, props: {}, t, hdg };
  const heli = { ...base, kind: "helo", x, y, z } as unknown as Obj;
  const ship = { ...base, kind: "ship", x: x.map(() => 0), y: y.slice(), z: z.map(() => 0) } as unknown as Obj;
  const ti = t.indexOf(30), P = withDefaults({}), hag = (i: number) => z[i] - 20;
  const ground = readHeli(heli, ti, hag, P);
  assert.equal(ground.kind, "run");
  assert.ok(ground.sl[0] > 15);
  const deck = readHeli(relTo(heli, ship), ti, hag, P);
  assert.equal(deck.kind, "hover");
  assert.ok(Math.abs(deck.sl[0]) < 0.5 && Math.abs(deck.sl[1]) < 0.5);
});
