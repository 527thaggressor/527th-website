// What the public pages show: the pictures in the repository. The hand-written
// lists (lib/media.ts, lib/liveries.ts) plus every file put in a module folder,
// public/liveries/<module>/ and public/livree/<module>/<livery>/, listed at build
// time in lib/media-files.json (scripts/media-index.mjs). Captions and "featured"
// are written in the admin panel and kept in the database by picture path.
import { unstable_cache } from "next/cache";
import { dbReady } from "./db/index.ts";
import RAW from "./media-files.json";
import { SHOTS, LIVERIES, LIVERY_AIRCRAFT, type Shot, type Livery } from "./media.ts";
import { LIVERY_MODULES, LIVERY_PACKS, type LiveryPack } from "./liveries.ts";

export type MediaFiles = { photos: { module: string; src: string }[]; liveries: { module: string; name: string; images: string[] }[] };
export const FILES = RAW as MediaFiles;
export const MEDIA_TAG = "media";
type Caption = { caption: string | null; featured: boolean };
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
  const featured = all.filter((s) => c[s.src]?.featured);
  return [...featured, ...all.filter((s) => !c[s.src]?.featured)].map((s) => ({ ...s, src: picUrl(s.src), desc: c[s.src]?.caption ?? undefined }));
}

export async function liveriesView(): Promise<{ aircraft: string[]; liveries: Livery[] }> {
  const c = await caps();
  const liveries = allPhotos().map((p) => ({ aircraft: p.module, src: picUrl(p.src), desc: c[p.src]?.caption ?? undefined }));
  return { aircraft: order(LIVERY_AIRCRAFT, liveries.map((l) => l.aircraft)), liveries };
}

export async function liveryPacks(): Promise<{ modules: string[]; packs: LiveryPack[] }> {
  const c = await caps();
  const found: LiveryPack[] = FILES.liveries.filter((l) => !LIVERY_PACKS.some((p) => p.module === l.module && p.name === l.name))
    .map((l) => ({ module: l.module, name: l.name, note: c[l.images[0]]?.caption ?? undefined, images: l.images.map((s) => picUrl(s)) }));
  const packs = [...LIVERY_PACKS, ...found];
  return { modules: order(LIVERY_MODULES, [...LIVERY_MODULES, ...packs.map((p) => p.module)]), packs };
}

/** For the admin panel: every picture with its caption. */
export async function mediaAdminList() {
  const c = await caps();
  const row = (src: string, module: string, livery?: string) => ({ id: src, module, livery, name: src.split("/").pop()!, src, thumb: picUrl(src, 384), caption: c[src]?.caption ?? null, featured: !!c[src]?.featured });
  return {
    photos: allPhotos().map((p) => row(p.src, p.module)),
    liveries: [...LIVERY_PACKS, ...FILES.liveries].flatMap((l) => l.images.map((s) => row(s, l.module, l.name))),
  };
}
