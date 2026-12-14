// CLASSIFIED (Tommy 14/12/2026): before a file is uploaded to Pubblicazioni the browser looks for
// the word in it, and ticks the box by itself if it finds it (the box by hand always wins).
// - Word (.docx): the text of the document, headers and footers (word/*.xml inside the zip).
// - PDF: the text of the pages, when the PDF keeps it as plain strings (most exported PDFs do;
//   a scanned PDF is a picture, and some fonts hide the letters: then only the box by hand).
// - Anything else (pictures included): only the file name.
// Works in the browser and in Node (DecompressionStream), no library.

const WORD = /(^|[^A-Z])(CLASSIFIED|CLASSIFICATO|CLASSIFICATA)(?![A-Z])/i;

export type ScanResult = { found: boolean; where?: "name" | "text" | "header" | "footer" };

/** The word in a piece of text ("UNCLASSIFIED" doesn't count). */
export const hasWord = (s: string) => WORD.test(s.replace(/\s+/g, " "));

async function inflate(data: Uint8Array, raw: boolean): Promise<Uint8Array | null> {
  try {
    const ds = new DecompressionStream(raw ? "deflate-raw" : "deflate");
    const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(ds));
    return new Uint8Array(await out.arrayBuffer());
  } catch { return null; }
}
const latin = (b: Uint8Array) => { let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return s; };
const utf8 = (b: Uint8Array) => new TextDecoder("utf-8").decode(b);

/** The files of a zip (a .docx), by name: only the ones asked for, inflated. */
export async function unzip(b: Uint8Array, want: (name: string) => boolean): Promise<Map<string, Uint8Array>> {
  const out = new Map<string, Uint8Array>();
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  // End of central directory: the last 22+ bytes.
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return out;
  const n = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  for (let k = 0; k < n && p + 46 <= b.length; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = utf8(b.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + el + cl;
    if (!want(name) || off + 30 > b.length) continue;
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
    const data = b.subarray(start, start + size);
    const v = method === 0 ? data : method === 8 ? await inflate(data, true) : null;
    if (v) out.set(name, v);
  }
  return out;
}

/** The text of a Word XML part: tags out, paragraphs kept apart. */
export const docxText = (xml: string) => xml.replace(/<\/w:p>/g, "\n").replace(/<w:tab\/>/g, " ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

/** The strings shown by a PDF content stream: (literal) and <hex>, joined inside each text block. */
export function pdfStrings(s: string): string {
  const out: string[] = [];
  for (const bt of s.split(/\bET\b/)) {
    let line = "";
    const re = /\(((?:\\.|[^\\)])*)\)|<([0-9A-Fa-f\s]+)>/g;
    for (let m; (m = re.exec(bt)); ) {
      if (m[1] !== undefined) line += m[1].replace(/\\([nrtbf()\\])/g, (_, c: string) => ({ n: "\n", r: "", t: " ", b: "", f: "" } as Record<string, string>)[c] ?? c).replace(/\\\d{1,3}/g, " ");
      else { const h = m[2].replace(/\s+/g, ""); for (let i = 0; i + 1 < h.length; i += 2) line += String.fromCharCode(parseInt(h.slice(i, i + 2), 16)); }
    }
    if (line) out.push(line);
  }
  return out.join("\n");
}

export async function scanFile(name: string, bytes: Uint8Array): Promise<ScanResult> {
  if (hasWord(name.replace(/[_.-]+/g, " "))) return { found: true, where: "name" };
  if (/\.docx$/i.test(name)) {
    const parts = await unzip(bytes, (n) => /^word\/(document|header\d*|footer\d*)\.xml$/.test(n));
    for (const [n, v] of parts) if (hasWord(docxText(utf8(v)))) return { found: true, where: /header/.test(n) ? "header" : /footer/.test(n) ? "footer" : "text" };
    return { found: false };
  }
  if (/\.pdf$/i.test(name)) {
    const s = latin(bytes);
    if (hasWord(pdfStrings(s))) return { found: true, where: "text" };
    // Compressed page streams (FlateDecode): inflate each and look again (stop after ~25 MB of text).
    const re = /\/FlateDecode[\s\S]{0,300}?stream\r?\n/g;
    let total = 0;
    for (let m; (m = re.exec(s)); ) {
      const start = m.index + m[0].length;
      let end = s.indexOf("endstream", start);
      if (end < 0) break;
      while (end > start && (s[end - 1] === "\n" || s[end - 1] === "\r")) end--;
      const v = await inflate(bytes.subarray(start, end), false);
      if (!v) continue;
      total += v.length;
      if (hasWord(pdfStrings(latin(v)))) return { found: true, where: "text" };
      if (total > 25e6) break;
    }
  }
  return { found: false };
}
