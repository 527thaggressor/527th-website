import { guessCode } from "./pubs.ts";

/** A Word file → manual. A new revision keeps the manual (key) and its reads; the blocks that
 *  differ from the previous text get the red bar. */
export async function importBook(o: { bytes: Buffer; driveId: string; name: string; dir: string; by: string; key?: string; title?: string; rev?: string; date?: string; note?: string }) {
  const store = await import("./db/pubs.ts");
  const { convertDocx, blockTexts } = await import("./pubs-convert.ts");
  const rows = await store.allPubs();
  const prev = o.key ? rows.find((r) => r.key === o.key) : rows.find((r) => r.driveId === o.driveId);
  const old = prev?.kind === "book" ? blockTexts(await store.bookHtml(prev.key)) : new Set<string>();
  const book = await convertDocx(o.bytes, old);
  const g = guessCode(o.name);
  const last = book.revs[book.revs.length - 1];
  const at = new Date().toISOString();
  // Revisions: the manual's own list (its table) when it has one, else what was typed on upload.
  const typed = o.rev ? { rev: o.rev, date: o.date ?? "", note: o.note ?? "", by: o.by, at } : null;
  const revs = book.revs.length ? book.revs.map((r) => (typed && r.rev === typed.rev ? { ...r, note: typed.note || r.note, by: o.by, at } : r)) : [...(prev?.meta.revs ?? []), ...(typed ? [typed] : [])];
  if (typed && !revs.some((r) => r.rev === typed.rev)) revs.push(typed);
  const top = revs[revs.length - 1];
  const meta = { title: o.title || (prev?.meta.named ? prev.meta.title : "") || book.title || g.title, code: (prev?.meta.named ? prev.meta.code : "") || g.code, named: !!o.title || !!prev?.meta.named, rev: typed?.rev || last?.rev || top?.rev || "", date: typed?.date || last?.date || top?.date || "", revs, file: o.name, dir: o.dir, upBy: o.by, upAt: at, ...(prev?.meta.classified ? { classified: true } : {}) };
  return store.saveBook({ key: prev?.key, driveId: o.driveId, meta, book, by: o.by });
}
