import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync, deflateSync } from "node:zlib";
import { scanFile, hasWord, pdfStrings } from "./classified-scan.ts";

/** A minimal zip with deflated entries (enough for a .docx). */
function zip(files: Record<string, string>): Uint8Array {
  const local: Buffer[] = [], central: Buffer[] = [];
  let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const nb = Buffer.from(name), data = deflateRawSync(Buffer.from(text));
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(text.length, 22); lh.writeUInt16LE(nb.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(text.length, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(off, 42);
    local.push(lh, nb, data); central.push(ch, nb);
    off += 30 + nb.length + data.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat([...local, cd, end]));
}

test("the word, not UNCLASSIFIED", () => {
  assert.ok(hasWord("SECRET // CLASSIFIED // 527th"));
  assert.ok(hasWord("documento classificato"));
  assert.ok(!hasWord("UNCLASSIFIED"));
  assert.ok(!hasWord("declassified"));
});

test("Word: in a header split into runs", async () => {
  const doc = zip({ "word/document.xml": "<w:p><w:r><w:t>OPORD Day 11</w:t></w:r></w:p>", "word/header1.xml": "<w:p><w:r><w:t>CLASSI</w:t></w:r><w:r><w:t>FIED</w:t></w:r></w:p>" });
  assert.deepEqual(await scanFile("OPORD.docx", doc), { found: true, where: "header" });
  const plain = zip({ "word/document.xml": "<w:p><w:r><w:t>UNCLASSIFIED training</w:t></w:r></w:p>" });
  assert.deepEqual(await scanFile("Training.docx", plain), { found: false });
});

test("PDF: plain and compressed page text", async () => {
  assert.equal(pdfStrings("BT [(CLAS)-20(SIFIED)] TJ ET"), "CLASSIFIED");
  const page = Buffer.from("BT /F1 12 Tf (OPORD) Tj ET BT [(CLAS)-20(SIFIED)] TJ ET");
  const z = deflateSync(page);
  const pdf = Buffer.concat([Buffer.from("%PDF-1.4\n1 0 obj << /Length " + z.length + " /Filter /FlateDecode >>\nstream\n"), z, Buffer.from("\nendstream\nendobj\n%%EOF")]);
  assert.deepEqual(await scanFile("OPORD.pdf", new Uint8Array(pdf)), { found: true, where: "text" });
  assert.deepEqual(await scanFile("Carta.pdf", new Uint8Array(Buffer.from("%PDF-1.4 BT (UGKO KUTAISI) Tj ET"))), { found: false });
});

test("any file: the name", async () => {
  assert.deepEqual(await scanFile("Piano_CLASSIFIED.xlsx", new Uint8Array()), { found: true, where: "name" });
  assert.deepEqual(await scanFile("Kneeboard.png", new Uint8Array()), { found: false });
});
