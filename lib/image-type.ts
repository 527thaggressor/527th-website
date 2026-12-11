// The kind of picture from its first bytes (uploads are kept as they came: PNG, JPG or WebP).
export function imageType(b: Uint8Array): { mime: string; ext: string } | null {
  const a = (i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));
  if (b[0] === 0x89 && a(1, 3) === "PNG") return { mime: "image/png", ext: "png" };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (a(0, 4) === "RIFF" && a(8, 4) === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}

/** Width and height read from the file's header (PNG, WebP; JPG: null, the browser says it). */
export function imageSize(b: Uint8Array): { width: number; height: number } | null {
  const t = imageType(b)?.ext;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (t === "png" && b.length > 24) return { width: v.getUint32(16), height: v.getUint32(20) };
  if (t === "webp" && b.length > 30) {
    const kind = String.fromCharCode(...b.subarray(12, 16));
    const u24 = (i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
    if (kind === "VP8X") return { width: u24(24) + 1, height: u24(27) + 1 };
    if (kind === "VP8 ") return { width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff };
    if (kind === "VP8L") { const n = v.getUint32(21, true); return { width: (n & 0x3fff) + 1, height: ((n >> 14) & 0x3fff) + 1 }; }
  }
  return null;
}
