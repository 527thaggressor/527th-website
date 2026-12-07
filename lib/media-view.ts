// What the public pages show: the pictures in the repository. The hand-written
// lists (lib/media.ts, lib/liveries.ts) plus every file put in a module folder,
// public/liveries/<module>/ and public/livree/<module>/<livery>/, listed at build
// time in lib/media-files.json (scripts/media-index.mjs). Captions and "featured"
// are written in the admin panel and kept in the database by picture path.
import { unstable_cache } from "next/cache";
import { dbReady } from "./db/index.ts";
import RAW from "./media-files.json";
import { SHOTS, LIVERIES, LIVERY_AIRCRAFT, type Shot, type Livery } from "./media.ts";
import { featuredFirst } from "./featured.ts";
export { featuredFirst };
import { LIVERY_MODULES, LIVERY_PACKS, liveryModule, type LiveryPack } from "./liveries.ts";

export type MediaFiles = { photos: { module: string; src: string }[]; liveries: { module: string; name: string; images: string[] }[] };
export const FILES = RAW as MediaFiles;
export const MEDIA_TAG = "media";
type Caption = { caption: string | null; rank: number };
async function captionsRead(): Promise<Record<string, Caption>> {
  if (!dbReady()) return {};
  return (await import("./db/captions.ts")).readCaptions();
}
export const captions = unstable_cache(captionsRead, ["media-captions"], { revalidate: 600, tags: [MEDIA_TAG] });
const caps = () => captions().catch(() => ({} as Record<string, Caption>));

/** Pictures in module folders go through the image optimizer (resized, WebP/AVIF): PNGs from DCS are heavy. */
export const picUrl = (src: string, w = 1920) => (/^\/(liveries|livree)\/[^/]+\//.test(src) ? `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75` : src);

/** Every photo: the old hand-written list, then the module folders. */
export const allPhotos = (): { src: string; module: string }[] => [
  ...LIVERIES.map((l) => ({ src: l.src, module: l.aircraft })),
  ...FILES.photos.filter((p) => !LIVERIES.some((l) => l.src === p.src)),
];
/** Known modules first, in the site's order, then any new folder by name. */
const order = (known: string[], found: string[]) => [...known.filter((k) => found.includes(k)), ...[...new Set(found)].filter((f) => !known.includes(f)).sort()];

export async function shotsView(): Promise<Shot[]> {
  const c = await caps();
  const extra = FILES.photos.filter((p) => !SHOTS.some((s) => s.src === p.src)).map((p) => ({ src: p.src, aircraft: p.module }));
  const all = [...SHOTS, ...extra];
  return featuredFirst(all, (s) => s.src, c).map((s) => ({ ...s, src: picUrl(s.src), desc: c[s.src]?.caption ?? undefined }));
}

export async function liveriesView(): Promise<{ aircraft: string[]; liveries: Livery[] }> {
  const c = await caps();
  const liveries = featuredFirst(allPhotos(), (p) => p.src, c).map((p) => ({ aircraft: p.module, src: picUrl(p.src), desc: c[p.src]?.caption ?? undefined }));
  return { aircraft: order(LIVERY_AIRCRAFT, liveries.map((l) => l.aircraft)), liveries };
}

export async function liveryPacks(): Promise<{ modules: string[]; packs: LiveryPack[] }> {
  const c = await caps();
  // The featured image of a livery is the cover of its card (and the first in the pop-up).
  const cover = (images: string[]) => featuredFirst(images, (s) => s, c);
  const found: LiveryPack[] = FILES.liveries.map((l) => ({ ...l, module: liveryModule(l.module) }))
    .filter((l) => !LIVERY_PACKS.some((p) => p.module === l.module && p.name === l.name))
    .map((l) => ({ module: l.module, name: l.name, note: c[l.images[0]]?.caption ?? undefined, images: cover(l.images).map((s) => picUrl(s)) }));
  const packs = [...LIVERY_PACKS.map((p) => ({ ...p, images: cover(p.images) })), ...found];
  return { modules: order(LIVERY_MODULES, [...LIVERY_MODULES, ...packs.map((p) => p.module)]), packs };
}

/** Every livery with its images: the hand-written ones, then the folders not already listed. */
export const allPacks = (): { module: string; name: string; images: string[] }[] => [
  ...LIVERY_PACKS,
  ...FILES.liveries.map((l) => ({ ...l, module: liveryModule(l.module) })).filter((l) => !LIVERY_PACKS.some((p) => p.module === l.module && p.name === l.name)),
];

/** The picture for link previews (Discord, WhatsApp…): the first featured photo, if any. */
export async function shareImage(): Promise<string | null> {
  const c = await caps();
  const first = featuredFirst(allPhotos(), (p) => p.src, c)[0];
  return first && c[first.src]?.rank ? picUrl(first.src, 1200) : null;
}

/** For the admin panel: every picture with its caption. */
export async function mediaAdminList() {
  const c = await caps();
  const row = (src: string, module: string, livery?: string) => ({ id: src, module, livery, name: src.split("/").pop()!, src, thumb: picUrl(src, 384), caption: c[src]?.caption ?? null, featured: !!c[src]?.rank });
  return {
    photos: featuredFirst(allPhotos(), (p) => p.src, c).map((p) => row(p.src, p.module)),
    liveries: allPacks().flatMap((l) => l.images.map((s) => row(s, l.module, l.name))),
  };
}
