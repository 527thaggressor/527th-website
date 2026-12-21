import { test } from "node:test";
import assert from "node:assert/strict";
import { splitMaps, prepareSave, markStored, putEls, mapIds } from "./event-maps.ts";
import type { OpMap } from "../intel-map.ts";

const els = [{ id: "a", t: "target" }, { id: "b", t: "point", hid: true }];

test("migration: the elements leave both maps, the event keeps the visible ids", () => {
  const draft = { map: { on: true, els } }, op = { map: { on: true, els, homes: ["OMAA"] } };
  const s = splitMaps(draft, op)!;
  assert.deepEqual(JSON.parse(s.draft!), els);
  assert.deepEqual(JSON.parse(s.op!), els);
  assert.deepEqual(draft.map, { on: true });
  assert.deepEqual(op.map, { on: true, homes: ["OMAA"], ids: ["a"] });
  assert.equal(splitMaps({}, { kind: "op" }), null);
});

test("read, save back as it is: the stored elements are kept", () => {
  const draft: Record<string, unknown> = { map: { on: true } }, op: Record<string, unknown> = { map: { on: true, ids: ["a"] } };
  markStored(draft); markStored(op);
  assert.deepEqual(op.map, { on: true, ids: ["a"], els: [], stored: true });
  assert.deepEqual(mapIds(op.map as OpMap), ["a"]);
  const p = prepareSave(draft, op);
  assert.equal(p.draftEls, undefined);
  assert.equal(p.opEls, undefined);
  assert.deepEqual(p.op!.map, { on: true, ids: ["a"] });
  assert.deepEqual(p.draft.map, { on: true });
});

test("wizard save: new elements are written, a removed map clears them", () => {
  const p = prepareSave({ map: { on: true, els } }, { map: { on: true, els } });
  assert.deepEqual(JSON.parse(p.opEls!), els);
  assert.deepEqual(p.op!.map, { on: true, ids: ["a"] });
  const q = prepareSave({}, {});
  assert.equal(q.draftEls, null);
  assert.equal(q.opEls, null);
});

test("loading puts the elements back and drops the mark", () => {
  const op: Record<string, unknown> = { map: { on: true, ids: ["a"], els: [], stored: true } };
  putEls(op, JSON.stringify(els));
  assert.deepEqual(op.map, { on: true, ids: ["a"], els });
  assert.deepEqual(mapIds(op.map as OpMap), ["a"]);
});
