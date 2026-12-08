// "Translate" on /en event pages (Tommy 8/12/2026): the organiser writes the event in
// Italian; an English reader can have its text machine-translated in the page.
// Google Cloud Translation (v2) with the site's Google service account (GOOGLE_SA_*):
// the Cloud Translation API must be on in that Google project. Each text is translated
// once and kept in the database (snapshots "tr:en:<event>"), so a reload costs nothing
// and an edited text is translated again.
import { createHash } from "node:crypto";
import type { SquadEvent } from "./data.ts";
import { googleToken } from "./gdrive.ts";

export const translateReady = () => !!(process.env.GOOGLE_SA_EMAIL && process.env.GOOGLE_SA_KEY);
const SCOPE = "https://www.googleapis.com/auth/cloud-translation";
const MAX = 5000;   // characters per text: a title, the intro and the last update line are well under

/** The texts of an event the organiser wrote by hand, by key. */
export function eventTexts(e: SquadEvent): Record<string, string> {
  const last = e.op ? [...e.op.changes].reverse()[0] : undefined;
  const out: Record<string, string> = { title: e.title, brief: e.brief ?? "", upd: last?.text ?? "" };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.slice(0, MAX)]));
}

export const textsHash = (t: Record<string, string>) => createHash("sha256").update(JSON.stringify(t)).digest("hex").slice(0, 16);

export type Translated = { hash: string; texts: Record<string, string>; from: string };

/** Google Translate, Italian (or whatever it detects) → English. */
export async function googleTranslate(texts: Record<string, string>, target = "en", fetcher: typeof fetch = fetch): Promise<Translated> {
  const keys = Object.keys(texts);
  const r = await fetcher("https://translation.googleapis.com/language/translate/v2", {
    method: "POST",
    headers: { Authorization: `Bearer ${await googleToken(SCOPE)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ q: keys.map((k) => texts[k]), target, format: "text" }),
  });
  if (!r.ok) throw new Error(`Google Translate HTTP ${r.status}`);
  const j = (await r.json()) as { data?: { translations?: { translatedText: string; detectedSourceLanguage?: string }[] } };
  const tr = j.data?.translations ?? [];
  if (tr.length !== keys.length) throw new Error("Google Translate: unexpected answer");
  return { hash: textsHash(texts), texts: Object.fromEntries(keys.map((k, i) => [k, tr[i].translatedText])), from: tr[0]?.detectedSourceLanguage ?? "" };
}
