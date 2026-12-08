import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { eventTexts, googleTranslate, textsHash } from "./translate.ts";
import type { SquadEvent } from "./data.ts";

const ev = { id: "x", title: "Training: volo in formazione", brief: "Due ore di formazione.", flights: [] } as unknown as SquadEvent;

test("only the texts the organiser wrote, without empty ones", () => {
  assert.deepEqual(eventTexts(ev), { title: "Training: volo in formazione", brief: "Due ore di formazione." });
  assert.notEqual(textsHash(eventTexts(ev)), textsHash({ ...eventTexts(ev), brief: "Tre ore." }));
});

test("Google Translate answer back on the same keys", async () => {
  process.env.GOOGLE_SA_EMAIL = "sa@test";
  process.env.GOOGLE_SA_KEY = generateKeyPairSync("rsa", { modulusLength: 1024 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const real = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }))) as typeof fetch;
  let sent: { q: string[]; target: string } | null = null;
  const fake = (async (_u: string, init: RequestInit) => {
    sent = JSON.parse(String(init.body));
    return new Response(JSON.stringify({ data: { translations: [{ translatedText: "Training: formation flying", detectedSourceLanguage: "it" }, { translatedText: "Two hours of formation.", detectedSourceLanguage: "it" }] } }));
  }) as unknown as typeof fetch;
  try {
    const out = await googleTranslate(eventTexts(ev), "en", fake);
    assert.deepEqual(sent!.q, ["Training: volo in formazione", "Due ore di formazione."]);
    assert.equal(sent!.target, "en");
    assert.deepEqual(out.texts, { title: "Training: formation flying", brief: "Two hours of formation." });
    assert.equal(out.from, "it");
  } finally { globalThis.fetch = real; }
});
