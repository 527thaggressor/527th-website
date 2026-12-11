"use client";
// What leaves the browser when a picture is uploaded (Tommy, 11/12/2026: liveries must stay
// sharp). Vercel takes 4.5 MB per request, so a PNG/JPG/WebP up to 3.9 MB goes as it is,
// untouched (a DCS livery shot is about 1 MB). A bigger one becomes a WebP at full size,
// 95% (then 90, 85): only if even that is too big is it scaled down.
const MAX = 3_900_000;
const KEEP = ["image/png", "image/jpeg", "image/webp"];

export type Webp = { blob: Blob; width: number; height: number; preview: string; kept: boolean };

const encode = (c: HTMLCanvasElement, q: number) => new Promise<Blob | null>((ok) => c.toBlob(ok, "image/webp", q));

export async function toWebp(f: File): Promise<Webp> {
  const bmp = await createImageBitmap(f);
  const width0 = bmp.width, height0 = bmp.height;
  if (KEEP.includes(f.type) && f.size <= MAX) {
    bmp.close();
    return { blob: f, width: width0, height: height0, preview: URL.createObjectURL(f), kept: true };
  }
  for (const k of [1, 0.75, 0.5]) {
    const width = Math.round(width0 * k), height = Math.round(height0 * k);
    const c = document.createElement("canvas");
    c.width = width; c.height = height;
    const g = c.getContext("2d");
    if (!g) throw new Error("canvas");
    g.imageSmoothingQuality = "high";
    g.drawImage(bmp, 0, 0, width, height);
    for (const q of [0.95, 0.9, 0.85]) {
      const blob = await encode(c, q);
      if (!blob || blob.type !== "image/webp") throw new Error("webp");   // old Safari: no WebP encoder
      if (blob.size <= MAX) { bmp.close(); return { blob, width, height, preview: URL.createObjectURL(blob), kept: false }; }
    }
  }
  bmp.close();
  throw new Error("big");
}

export { guessModule } from "@/lib/media-guess";
