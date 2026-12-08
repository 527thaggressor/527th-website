import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { GUIDE } from "./ops-guide.ts";

// The guide lives in the code and must follow every change of Operations (Tommy 8/12/2026):
// a part of the page marked data-guide="<topic>/<section>" (or a guide button) without its text
// fails here, and so does a text whose part of the page is gone, or a missing picture.
const ROOT = join(import.meta.dirname, "..", "..");
const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? files(p) : /\.tsx$/.test(n) ? [p] : [];
});
const sources = [...files(join(ROOT, "components")), ...files(join(ROOT, "app"))].map((p) => readFileSync(p, "utf8"));

const marks = new Set<string>();
const opened = new Set<string>();
for (const s of sources) {
  for (const m of s.matchAll(/data-guide=(?:"([a-z-]+\/[a-z-]+)"|\{[^}]*?"([a-z-]+\/[a-z-]+)")/g)) marks.add(m[1] ?? m[2]);
  for (const m of s.matchAll(/<GuideButton topic="([a-z-]+)"(?: section="([a-z-]+)")?/g)) opened.add(m[2] ? `${m[1]}/${m[2]}` : m[1]);
  for (const m of s.matchAll(/\["(wiz-[a-z-]+)"(?:, "([a-z-]+)")?\]/g)) opened.add(m[2] ? `${m[1]}/${m[2]}` : m[1]);
}
const known = new Set(GUIDE.flatMap((t) => [t.id, ...t.sections.map((s) => `${t.id}/${s.id}`)]));

test("every marked part of the page has its text in the guide", () => {
  assert.ok(marks.size > 30);
  for (const k of marks) assert.ok(known.has(k), `data-guide="${k}" has no section in lib/guide/ops-guide.ts`);
  for (const k of opened) assert.ok(known.has(k), `guide button opens "${k}", which isn't in lib/guide/ops-guide.ts`);
});

test("every section of the guide points at a part of the page", () => {
  for (const t of GUIDE) for (const s of t.sections) assert.ok(marks.has(`${t.id}/${s.id}`), `${t.id}/${s.id}: no data-guide mark in the components`);
});

test("Italian and English, and every picture exists", () => {
  const ids = new Set<string>();
  for (const t of GUIDE) {
    assert.ok(!ids.has(t.id), `topic ${t.id} twice`); ids.add(t.id);
    assert.ok(t.title.it && t.title.en, t.id);
    for (const s of t.sections) {
      for (const l of ["it", "en"] as const) {
        assert.ok(s.title[l]?.trim(), `${t.id}/${s.id} title ${l}`);
        assert.ok(s.body[l]?.trim(), `${t.id}/${s.id} text ${l}`);
        if (s.cap) assert.ok(s.cap[l]?.trim(), `${t.id}/${s.id} caption ${l}`);
      }
      if (s.img) assert.ok(existsSync(join(ROOT, "public", "guida", `${s.img}.webp`)), `public/guida/${s.img}.webp missing`);
    }
  }
});
