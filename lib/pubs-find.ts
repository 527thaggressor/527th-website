// Search inside a manual (Tommy 14/12/2026, preview ricerca-manuale-v1, option B): the card
// «Cerca nel manuale» in the right column of the reader. Pure helpers shared by the server (which
// searches every page) and the browser (which marks the hits in the page on screen): both read the
// page as segments of text with their formatting, so the n-th hit is the same on both sides.
//
// Options:
//   mode "all"     every word typed, anywhere in the page (one word: just that word)
//        "phrase"  the words one after the other, in that order
//        "near"    every word, at most NEAR words from one another, in any order
//   whole          only whole words ("stack" but not "stacked")
//   cased          capitals as typed ("CASE" but not "case")
//   fmt            only in bold / italics / a heading / a table / a link

export type Fmt = "any" | "b" | "i" | "h" | "table" | "a";
export type FindOpts = { mode: "all" | "phrase" | "near"; whole: boolean; cased: boolean; fmt: Fmt };
export const NEAR = 10;
export const FLAG: Record<Exclude<Fmt, "any">, number> = { b: 1, i: 2, h: 4, table: 8, a: 16 };
export type Seg = { t: string; f: number };
export type Range = { s: number; e: number };

/** Tags that start a new block of text (a space between them, as on screen). */
export const BLOCK = new Set(["p", "div", "li", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "td", "th", "tr", "table", "br", "blockquote", "figure", "figcaption", "caption", "section", "pre", "hr", "img"]);
/** The formatting a tag gives to the text inside it. */
export function tagFlag(tag: string) {
  const t = tag.toLowerCase();
  if (t === "b" || t === "strong") return FLAG.b;
  if (t === "i" || t === "em") return FLAG.i;
  if (/^h[1-6]$/.test(t)) return FLAG.h;
  if (t === "table") return FLAG.table;
  if (t === "a") return FLAG.a;
  return 0;
}

const ENT: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'" };
export const decode = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+|#39);/gi, (m, e: string) =>
  e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e.toLowerCase()] ?? m);

/** A page's HTML as segments of text with their formatting. */
export function htmlSegs(html: string): Seg[] {
  const out: Seg[] = [];
  const count: Record<string, number> = {};
  let flags = 0;
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>|<!--[\s\S]*?-->|([^<]+)/g;
  for (let m: RegExpExecArray | null; (m = re.exec(html)); ) {
    if (m[4] !== undefined) { out.push({ t: decode(m[4]), f: flags }); continue; }
    if (!m[2]) continue;
    const tag = m[2].toLowerCase(), close = m[1] === "/", self = m[3] === "/";
    if (BLOCK.has(tag)) out.push({ t: " ", f: 0 });
    const fl = tagFlag(tag);
    if (!fl || self) continue;
    count[tag] = Math.max(0, (count[tag] ?? 0) + (close ? -1 : 1));
    flags = 0;
    for (const [k, v] of Object.entries(count)) if (v > 0) flags |= tagFlag(k);
  }
  return out;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const L = "(?<![\\p{L}\\p{N}_])", R = "(?![\\p{L}\\p{N}_])";
const word = (t: string, whole: boolean) => (whole ? `${L}${esc(t)}${R}` : esc(t));
export const terms = (q: string) => q.trim().split(/\s+/).filter(Boolean).slice(0, 8);

/** Where the hits are in the text of the segments (start and end in the joined text). */
export function findIn(segs: Seg[], q: string, o: FindOpts): Range[] {
  const ws = terms(q);
  if (!ws.length || ws.join("").length < 2) return [];
  const text = segs.map((s) => s.t).join("");
  const fl = o.cased ? "gu" : "giu";
  const all = (src: string) => [...text.matchAll(new RegExp(src, fl))].map((m) => ({ s: m.index!, e: m.index! + m[0].length }));
  let out: Range[];
  if (ws.length === 1 || o.mode === "phrase") out = all(ws.map((w) => word(w, o.whole)).join("\\s+"));
  else if (o.mode === "all") {
    const each = ws.map((w) => all(word(w, o.whole)));
    out = each.some((x) => !x.length) ? [] : each.flat().sort((a, b) => a.s - b.s);
    // Overlapping hits ("case" inside "cases" typed both): keep the first.
    out = out.filter((r, i) => !out.slice(0, i).some((p) => r.s < p.e && p.s < r.e));
  } else {
    const starts = [...text.matchAll(/[\p{L}\p{N}_]+/gu)].map((m) => m.index!);
    const wi = (pos: number) => { let lo = 0, hi = starts.length - 1, a = 0; while (lo <= hi) { const mid = (lo + hi) >> 1; if (starts[mid] <= pos) { a = mid; lo = mid + 1; } else hi = mid - 1; } return a; };
    const each = ws.map((w) => all(word(w, o.whole)).map((r) => ({ ...r, w: wi(r.s) })));
    out = [];
    for (const a of each[0]) {
      let s = a.s, e = a.e, ok = true;
      for (const other of each.slice(1)) {
        const best = other.reduce<(typeof other)[number] | null>((b, x) => (!b || Math.abs(x.w - a.w) < Math.abs(b.w - a.w) ? x : b), null);
        if (!best || Math.abs(best.w - a.w) > NEAR) { ok = false; break; }
        s = Math.min(s, best.s); e = Math.max(e, best.e);
      }
      if (ok && !out.some((r) => s < r.e && r.s < e)) out.push({ s, e });
    }
  }
  if (o.fmt === "any") return out;
  const bit = FLAG[o.fmt];
  const ends: number[] = [];
  segs.reduce((p, x) => { ends.push(p + x.t.length); return p + x.t.length; }, 0);
  const flagAt = (pos: number) => segs[ends.findIndex((e) => e > pos)]?.f ?? 0;
  return out.filter((r) => flagAt(r.s) & bit);
}

/** A bit of text around a hit, for the list of results. */
export function around(text: string, r: Range, before = 60, after = 90) {
  const clean = (s: string) => s.replace(/\s+/g, " ");
  const a = Math.max(0, r.s - before), b = Math.min(text.length, r.e + after);
  return { pre: (a > 0 ? "…" : "") + clean(text.slice(a, r.s)).trimStart(), hit: clean(text.slice(r.s, r.e)), post: clean(text.slice(r.e, b)).trimEnd() + (b < text.length ? "…" : "") };
}

export const optsFrom = (q: URLSearchParams): FindOpts => ({
  mode: q.get("mode") === "phrase" ? "phrase" : q.get("mode") === "near" ? "near" : "all",
  whole: q.get("whole") === "1", cased: q.get("case") === "1",
  fmt: (["b", "i", "h", "table", "a"] as const).find((f) => f === q.get("fmt")) ?? "any",
});
