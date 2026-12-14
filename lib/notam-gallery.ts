// The square gallery under a NOTAM with more files (Tommy 14/12/2026, preview annuncio-pubblicazioni-v10):
// made by the site, nothing to choose. Files in alphabetical order; pictures as they are, PDF and
// Word by their first page (the picture Drive makes of them). Always square:
//   1 picture   one square
//   2           two halves side by side
//   3           a half on the left, two quarters on the right
//   4           2×2
//   more files  the first 3 and a fourth square «+N» with how many are left
// Drawn with next/og (satori), as the medal card. Server only.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createElement as h } from "react";

const S = 800, GAP = 6;
const PIC = /\.(png|jpe?g|gif|webp)$/i;

/** Where each picture goes in the square, for k pictures (and a «+N» square when `more`). */
export function layout(k: number, more: boolean): { x: number; y: number; w: number; h: number }[] {
  const half = (S - GAP) / 2;
  if (more || k >= 4) return [[0, 0], [half + GAP, 0], [0, half + GAP], [half + GAP, half + GAP]].map(([x, y]) => ({ x, y, w: half, h: half }));
  if (k === 3) return [{ x: 0, y: 0, w: half, h: S }, { x: half + GAP, y: 0, w: half, h: half }, { x: half + GAP, y: half + GAP, w: half, h: half }];
  if (k === 2) return [{ x: 0, y: 0, w: half, h: S }, { x: half + GAP, y: 0, w: half, h: S }];
  return [{ x: 0, y: 0, w: S, h: S }];
}

/** The pictures to show (at most 4 tries per picture slot) and how many files are left for «+N». */
export function plan(files: { id: string; name: string }[]) {
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, "it", { numeric: true }));
  const more = sorted.length > 4;
  return { sorted, want: more ? 3 : sorted.length, more };
}

async function picture(f: { id: string; name: string }, w: number, hh: number): Promise<string | null> {
  const { driveDownload, driveThumb } = await import("./gdrive.ts");
  const sharp = (await import("sharp")).default;
  let buf: Buffer | null = null;
  try { buf = PIC.test(f.name) ? await driveDownload(f.id) : null; } catch { /* */ }
  if (!buf) { try { buf = await driveThumb(f.id, 800); } catch { /* */ } }
  if (!buf) return null;
  try {
    const out = await sharp(buf, { animated: false }).flatten({ background: "#ffffff" }).resize(Math.round(w), Math.round(hh), { fit: "cover", position: "top" }).jpeg({ quality: 82 }).toBuffer();
    return `data:image/jpeg;base64,${out.toString("base64")}`;
  } catch { return null; }
}

/** The PNG of the gallery, or null when no file has a picture. Never throws. */
export async function renderGallery(files: { id: string; name: string }[]): Promise<Buffer | null> {
  try {
    const { sorted, want, more } = plan(files);
    const pics: string[] = [];
    // Drive may still be drawing the first page of a file just uploaded: a second look after a moment.
    for (let round = 0; round < 2 && pics.length < want; round++) {
      if (round) await new Promise((r) => setTimeout(r, 4000));
      pics.length = 0;
      const boxes = layout(want, more);
      for (const f of sorted) {
        if (pics.length >= want) break;
        const b = boxes[pics.length] ?? boxes[0];
        const p = await picture(f, b.w, b.h);
        if (p) pics.push(p);
      }
    }
    if (!pics.length) return null;
    return await compose(pics, more ? sorted.length - Math.min(3, pics.length) : 0);
  } catch (e) { console.error("[notam] galleria", e); return null; }
}

/** The square from the pictures (data URLs) and how many files are left for «+N» (0: none). */
export async function compose(pics: string[], left: number): Promise<Buffer> {
  const plus = left > 0;
  const shown = pics.slice(0, plus ? 3 : 4);
  const boxes = layout(plus ? 3 : shown.length, plus);
  const font = await readFile(path.join(process.cwd(), "assets", "fonts", "ChakraPetch-700.ttf"));
  const abs = (b: { x: number; y: number; w: number; h: number }) => ({ position: "absolute" as const, left: b.x, top: b.y, width: b.w, height: b.h });
  const el = h("div", { style: { display: "flex", position: "relative", width: S, height: S, background: "#1e1e1e" } },
    ...shown.map((src, i) => h("img", { key: i, src, width: boxes[i].w, height: boxes[i].h, style: { ...abs(boxes[i]), objectFit: "cover" } })),
    plus ? h("div", { key: "n", style: { ...abs(boxes[3]), display: "flex", alignItems: "center", justifyContent: "center", background: "#25262a", border: "2px solid #3a3c42", color: "#ec1b30", fontFamily: "Chakra", fontSize: 120, fontWeight: 700 } }, `+${left}`) : null,
  );
  const { ImageResponse } = await import("next/og.js");
  const r = new ImageResponse(el, { width: S, height: S, fonts: [{ name: "Chakra", data: font, weight: 700 }] });
  return Buffer.from(await r.arrayBuffer());
}
