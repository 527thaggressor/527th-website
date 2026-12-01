// Lists the pictures in public/ so that adding a file on GitHub is enough
// (Tommy, 2/12/2026). Runs before every build (npm "prebuild") and writes
// lib/media-files.json:
//   public/liveries/<module>/<picture>          → photos ("Dal cockpit", home slideshow)
//   public/livree/<module>/<livery>/<picture>   → /media/livree, one card per livery
// PNG, JPG, WebP and AVIF; the pages show them resized by the image optimizer.
import { readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const PUB = join(process.cwd(), "public");
const IMG = /\.(png|jpe?g|webp|avif)$/i;
const sort = (a, b) => a.localeCompare(b, "it", { numeric: true });
const dirs = (p) => (existsSync(p) ? readdirSync(p).filter((d) => !d.startsWith(".") && statSync(join(p, d)).isDirectory()).sort(sort) : []);
const pics = (p) => readdirSync(p).filter((f) => IMG.test(f)).sort(sort);

const photos = dirs(join(PUB, "liveries")).flatMap((m) => pics(join(PUB, "liveries", m)).map((f) => ({ module: m, src: `/liveries/${m}/${f}` })));
const liveries = dirs(join(PUB, "livree")).flatMap((m) => dirs(join(PUB, "livree", m)).flatMap((l) => {
  const images = pics(join(PUB, "livree", m, l)).map((f) => `/livree/${m}/${l}/${f}`);
  return images.length ? [{ module: m, name: l, images }] : [];
}));
writeFileSync(join(process.cwd(), "lib", "media-files.json"), JSON.stringify({ photos, liveries }, null, 1) + "\n");
console.log(`media-files.json: ${photos.length} foto, ${liveries.length} livree`);
