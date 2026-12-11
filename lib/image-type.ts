// The kind of picture from its first bytes (uploads are kept as they came: PNG, JPG or WebP).
export function imageType(b: Uint8Array): { mime: string; ext: string } | null {
  const a = (i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));
  if (b[0] === 0x89 && a(1, 3) === "PNG") return { mime: "image/png", ext: "png" };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (a(0, 4) === "RIFF" && a(8, 4) === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}
