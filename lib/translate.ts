// "Translate" on /en event pages (Tommy 8/12/2026): the organiser writes the event in
// Italian; an English reader can have its text translated in the page. No paid service
// and no keys (Tommy: no billing): the browser's own translator does it (Chrome and Edge,
// on the device), and where there is none the button opens Google Translate with the text.
import type { SquadEvent } from "./data.ts";

const MAX = 5000;   // characters per text: a title, the intro and the last update line are well under

/** The texts of an event the organiser wrote by hand, by key. */
export function eventTexts(e: SquadEvent): Record<string, string> {
  const last = e.op ? [...e.op.changes].reverse()[0] : undefined;
  const out: Record<string, string> = { title: e.title.replace(/ - Day \d+.*$/, ""), brief: e.brief ?? "", upd: last?.text ?? "" };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.slice(0, MAX)]));
}

/** Google Translate page with the texts, Italian → English (fallback without a built-in translator). */
export const googleTranslateUrl = (texts: Record<string, string>) =>
  `https://translate.google.com/?sl=it&tl=en&op=translate&text=${encodeURIComponent(Object.values(texts).join("\n\n").slice(0, MAX))}`;
