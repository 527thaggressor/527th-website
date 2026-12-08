import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { THEATRES, theatreOf, toDcs, fromDcs } from "./dcs-maps.ts";
import { MAPS } from "./dcs.ts";

// Every DCS theatre has its map (Tommy 8/12/2026): data files, names that match the event's map, airfields inside.
const ROOT = join(import.meta.dirname, "..");

test("every map of Crea evento finds its theatre", () => {
  for (const m of MAPS) assert.ok(theatreOf(m.name), `${m.name}: no theatre in lib/dcs-maps.ts`);
});

test("each theatre: files, projection both ways, airfields inside the drawing", () => {
  for (const t of THEATRES) {
    for (const f of ["geo.json", "airfields.json", "rilievo.webp"]) assert.ok(existsSync(join(ROOT, "public/maps", t.id, f)), `${t.id}/${f}`);
    const geo = JSON.parse(readFileSync(join(ROOT, "public/maps", t.id, "geo.json"), "utf8")) as { ap: [string, number, number][]; B: typeof t.bounds };
    assert.deepEqual(geo.B, t.bounds, `${t.id}: geo.json made with other bounds`);
    assert.ok(geo.ap.length > 0, `${t.id}: no airfields`);
    for (const [n, x, y] of geo.ap) {
      const [la, lo] = fromDcs(t, x, y), back = toDcs(t, la, lo);
      assert.ok(Math.hypot(back.x - x, back.y - y) < 0.05, `${t.id}/${n}: projection`);
      const lo2 = t.relief.lo;
      assert.ok(y >= lo2.x && y <= lo2.x + lo2.w && x <= lo2.y && x >= lo2.y - lo2.h, `${t.id}/${n} outside the drawing`);
    }
  }
});
