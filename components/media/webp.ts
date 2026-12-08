"use client";
// Pictures are made light in the browser before they leave (Tommy, 8/12/2026): a DCS
// screenshot is a 10 MB PNG, Vercel takes 4.5 MB per request and the Drive space is
// shared. Longest side 2560 px, WebP: about 0.5 MB, still sharp on a big screen.
const SIDE = 2560;

export type Webp = { blob: Blob; width: number; height: number; preview: string };

export async function toWebp(f: File): Promise<Webp> {
  const bmp = await createImageBitmap(f);
  const k = Math.min(1, SIDE / Math.max(bmp.width, bmp.height));
  const width = Math.round(bmp.width * k), height = Math.round(bmp.height * k);
  const c = document.createElement("canvas");
  c.width = width; c.height = height;
  const g = c.getContext("2d");
  if (!g) throw new Error("canvas");
  g.imageSmoothingQuality = "high";
  g.drawImage(bmp, 0, 0, width, height);
  bmp.close();
  let blob: Blob | null = null;
  for (const q of [0.86, 0.78, 0.68]) {
    blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/webp", q));
    if (!blob || blob.type !== "image/webp") throw new Error("webp");   // old Safari: no WebP encoder
    if (blob.size < 3_500_000) break;
  }
  return { blob: blob!, width, height, preview: URL.createObjectURL(blob!) };
}

export { guessModule } from "@/lib/media-guess";
