import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ACTION_LABEL, SECTION_LABEL } from "./audit-labels.ts";

// Every section and action written by the code has a name in the Registro.
const files = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : []; });
test("every audit line written has a label", () => {
  // Files that write the Registro; in each, every quoted id after "action:" up to the next field.
  const src = [...files("app"), ...files("lib")].map((f) => readFileSync(f, "utf8")).filter((t) => /audit\(|log\("|askAdmin/.test(t)).join("\n");
  const sections = new Set([...src.matchAll(/section: "([a-z]+)"/g)].map((m) => m[1]));
  const actions = new Set([...src.matchAll(/action: ([^,}]+)/g)].filter((m) => !m[1].startsWith("`")).flatMap((m) => [...m[1].matchAll(/(?<!=== )"([a-z][a-z-]+)"/g)].map((x) => x[1])));
  for (const m of src.matchAll(/await log\("([a-z-]+)"/g)) actions.add(m[1]);
  for (const s of sections) assert.ok(SECTION_LABEL[s], `section ${s}`);
  for (const a of actions) assert.ok(ACTION_LABEL[a], `action ${a}`);
});
