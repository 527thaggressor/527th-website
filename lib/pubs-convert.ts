// Pubblicazioni (Tommy 8/12/2026): a Word manual (e.g. the JATF Operations Manual) becomes a
// book the site shows paragraph by paragraph. mammoth turns the .docx into plain HTML (bold,
// italic, underline, lists, tables, pictures and the links to other chapters stay as in Word);
// this file splits it at the headings, keeps the internal links working across pages, drops
// Word's table of contents (the site has its own, on the left) and marks the blocks that are
// new or changed since the previous revision (red bar, as the manual asks in A-0.2).
import { createHash } from "node:crypto";

export type PubSection = { sid: string; depth: number; title: string; html: string; hash: string; parent: string | null };
export type PubRev = { rev: string; date: string; note: string };
export type PubImage = { mime: string; data: string };
export type Book = { sections: PubSection[]; images: PubImage[]; revs: PubRev[]; title?: string };

// Word styles of the manuals: headings (Titolo 1-6 → h1-h6, deeper ones → h6), the squadron's
// bullet styles become lists, the table of contents is dropped.
export const STYLE_MAP = [
  "p[style-name^='toc '] => !",
  "p[style-name^='TOC '] => !",
  "p[style-name='List Paragraph'] => ul > li:fresh",
  "p[style-name='Normale puntato'] => ul > li:fresh",
  "p[style-name='heading 7'] => h6:fresh",
  "p[style-name='heading 8'] => h6:fresh",
  "p[style-name='heading 9'] => h6:fresh",
  "u => u",
];

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
/** The words of a piece of HTML, for comparing revisions and for the titles. */
export const textOf = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e: string) => ENT[e]).replace(/\s+/g, " ").trim();
const norm = (html: string) => textOf(html).toLowerCase();
export const hashOf = (html: string) => createHash("sha1").update(norm(html)).digest("hex").slice(0, 16);

const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "s";

/** Only safe links: web pages, mail, and anchors inside the manual; outside links open in a new tab. */
function cleanLinks(html: string): string {
  return html.replace(/<a href="([^"]*)"/g, (_, h: string) => {
    if (h.startsWith("#")) return `<a href="${h}"`;
    if (/^(https?:|mailto:)/i.test(h)) return `<a href="${h}" target="_blank" rel="noopener noreferrer"`;
    return "<a";
  });
}

/** The revision list of the manual: the first table whose header says REV. */
export function revisionTable(html: string): PubRev[] {
  for (const t of html.match(/<table>[\s\S]*?<\/table>/g) ?? []) {
    const rows = (t.match(/<tr>[\s\S]*?<\/tr>/g) ?? []).map((r) => (r.match(/<t[dh]>[\s\S]*?<\/t[dh]>|<t[dh]\/>/g) ?? []).map(textOf));
    if (!rows.length || !/^rev/i.test(rows[0][0] ?? "")) continue;
    return rows.slice(1).filter((r) => /\d/.test(r[0] ?? "")).map((r) => ({ rev: r[0], date: r[1] ?? "", note: r.length > 3 ? r[r.length - 1] : r[2] ?? "" }));
  }
  return [];
}

/** The blocks of a book (paragraphs, list items, table rows), as normalised text. */
export function blockTexts(html: string): Set<string> {
  const out = new Set<string>();
  for (const m of html.matchAll(/<(p|li|tr|h[1-6])\b[^>]*>([\s\S]*?)(?=<\/\1>|<li\b|<\/?ul>|<\/?ol>)/g)) {
    const t = norm(m[2]);
    if (t) out.add(t);
  }
  return out;
}

/** Red bar: class "chg" on the blocks whose text was not in the previous revision. */
export function markChanges(html: string, old: Set<string>): string {
  if (!old.size) return html;
  return html.replace(/<(p|li|tr)>([\s\S]*?)(?=<\/\1>|<li\b|<\/?ul>|<\/?ol>)/g, (all, tag: string, body: string) => {
    const t = norm(body);
    return t && !old.has(t) ? `<${tag} class="chg">${body}` : all;
  });
}

/** Splits the HTML at the headings: the three shallowest heading levels are pages (in the JATF
 *  manual: part, chapter, paragraph); deeper headings stay inside their paragraph. What comes
 *  before the first heading (cover, revision list) is the "front" page. */
export function splitBook(raw: string, frontTitle = "Frontespizio"): PubSection[] {
  const html = cleanLinks(raw);
  const levels = [...new Set([...html.matchAll(/<h([1-6])\b/g)].map((m) => +m[1]))].sort();
  const pageLv = levels.slice(0, 3);
  const parts = html.split(new RegExp(`(?=<h(?:${pageLv.join("|") || "0"})\\b)`));
  const out: PubSection[] = [];
  const used = new Set<string>();
  const stack: PubSection[] = [];
  for (const part of parts) {
    const m = /^<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/.exec(part);
    if (!m) {
      if (textOf(part) || /<img/.test(part)) out.push({ sid: "front", depth: 0, title: frontTitle, html: part, hash: hashOf(part), parent: null });
      used.add("front");
      continue;
    }
    const depth = pageLv.indexOf(+m[1]);
    const title = textOf(m[2]);
    let sid = slug(title), n = 2;
    while (used.has(sid)) sid = `${slug(title)}-${n++}`;
    used.add(sid);
    // The heading's own anchors (Word bookmarks) stay, so links to it still land here.
    const anchors = (m[2].match(/<a id="[^"]*"><\/a>/g) ?? []).join("");
    // Pictures anchored to the heading in Word (floating images) go at the top of the text.
    const pics = (m[2].match(/<img [^>]*>/g) ?? []).map((i) => `<p>${i}</p>`).join("");
    const body = anchors + pics + part.slice(m[0].length);
    while (stack.length && stack[stack.length - 1].depth >= depth) stack.pop();
    const s: PubSection = { sid, depth, title, html: body, hash: hashOf(title + body), parent: stack[stack.length - 1]?.sid ?? null };
    stack.push(s);
    out.push(s);
  }
  // Links to a bookmark in another page carry that page: data-s="<sid>".
  const where = new Map<string, string>();
  for (const s of out) for (const a of s.html.matchAll(/<a id="([^"]+)"/g)) where.set(a[1], s.sid);
  for (const s of out) s.html = s.html.replace(/<a href="#([^"]+)"/g, (all, id: string) => (where.has(id) ? `<a href="#${id}" data-s="${where.get(id)}"` : all));
  return out;
}

/** Word file → book. `old`: the blocks of the previous revision, for the red bars. */
export async function convertDocx(bytes: Buffer, old: Set<string> = new Set()): Promise<Book> {
  const mammoth = (await import("mammoth")).default;
  const images: PubImage[] = [];
  const r = await mammoth.convertToHtml({ buffer: bytes }, {
    styleMap: STYLE_MAP,
    convertImage: mammoth.images.imgElement(async (img) => {
      // Windows metafiles (EMF/WMF) don't show in browsers: left out.
      if (/emf|wmf/i.test(img.contentType)) return { src: "" };
      images.push({ mime: img.contentType, data: await img.read("base64") });
      return { src: `__IMG${images.length - 1}__` };
    }),
  });
  const html = r.value.replace(/<img src=""[^>]*>/g, "");
  const sections = splitBook(html).map((s) => ({ ...s, html: markChanges(s.html, old) }));
  return { sections, images, revs: revisionTable(html), title: coverTitle(sections[0]?.sid === "front" ? sections[0].html : "") };
}

/** The title on the cover (the page before the first heading): the first bold line that names
 *  the document ("OPERATIONS MANUAL" → "Operations Manual"), not the revision or the parts list. */
export function coverTitle(front: string): string {
  for (const m of front.matchAll(/<p>(?:<a id="[^"]*"><\/a>)*<strong>([^<]{3,80})<\/strong><\/p>/g)) {
    const t = m[1].replace(/&amp;/g, "&").trim();
    if (!/[a-z]{3}/i.test(t) || /^(rev|revision|revisione)\b/i.test(t) || /^[A-Z](\s*\/\s*[A-Z])+$/.test(t)) continue;
    return t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_a, b: string, c: string) => b + c.toUpperCase()) : t;
  }
  return "";
}

/** The image placeholders, once the book has its key. */
export const withImages = (html: string, key: string) => html.replace(/__IMG(\d+)__/g, (_, n: string) => `/api/zone/pubs/img?k=${encodeURIComponent(key)}&n=${n}`);
