// What the public pages show: the pictures in the repository. The hand-written
// lists (lib/media.ts, lib/liveries.ts) plus every file put in a module folder,
// public/photos/<module>/ and public/livree/<module>/<livery>/, listed at build
// time in lib/media-files.json (scripts/media-index.mjs). Captions and "featured"
// are written in the admin panel and kept in the database by picture path.
// Since 8/12/2026 pictures are also uploaded from the site (admin panel, debrief):
// they live on the 527's Drive and are listed in the database (media_uploads).
import { unstable_cache } from "next/cache";
import { dbReady } from "./db/index.ts";
import RAW from "./media-files.json";
import { SHOTS, LIVERIES, LIVERY_AIRCRAFT, type Shot, type Livery } from "./media.ts";
import { featuredFirst } from "./featured.ts";
import { picUrl, fullUrl } from "./pic.ts";
export { picUrl, fullUrl };
export { featuredFirst };
import { mediaName } from "./module-names.ts";
import { LIVERY_MODULES, LIVERY_PACKS, liveryModule, type LiveryPack } from "./liveries.ts";

export type MediaFiles = { photos: { module: string; src: string }[]; liveries: { module: string; name: string; images: string[] }[] };
export const FILES = RAW as MediaFiles;
export const MEDIA_TAG = "media";
type Caption = { caption: string | null; rank: number };
async function captionsRead(): Promise<Record<string, Caption>> {
  if (!dbReady()) return {};
  return (await import("./db/captions.ts")).readCaptions();
}
export const captions = unstable_cache(captionsRead, ["media-captions"], { revalidate: 3600, tags: [MEDIA_TAG] });
const caps = () => captions().catch(() => ({} as Record<string, Caption>));
type Up = import("./db/types.ts").MediaUploadsTable;
async function uploadsRead(): Promise<Up[]> {
  if (!dbReady()) return [];
  return (await import("./db/media-uploads.ts")).listUploads();
}
export const uploads = unstable_cache(uploadsRead, ["media-uploads"], { revalidate: 3600, tags: [MEDIA_TAG] });
const ups = () => uploads().catch(() => [] as Up[]);
const upSrc = (id: string) => `/api/media/${id}`;
/** Uploaded photos, oldest first (they follow the repository's ones; "featured" puts any of them on top). */
const upPhotos = (all: Up[]) => all.filter((u) => u.kind === "photo").reverse();
/** The pilot page of whoever took it (slug as in lib/data.ts). */
const pilotSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
/** What the caption says besides the text: mission or map, day, author. */
export function shotMeta(u: Up) {
  return { map: u.map ?? undefined, mission: u.event_title ?? undefined, eventId: u.event_id ?? undefined, date: u.shot_on ?? undefined, by: u.author_name ?? undefined, bySlug: u.author_name ? pilotSlug(u.author_name) : undefined };
}


/** Every photo in the repository: the old hand-written list, then the module folders. */
export const repoPhotos = (): { src: string; module: string }[] => [
  ...LIVERIES.map((l) => ({ src: l.src, module: l.aircraft })),
  ...FILES.photos.filter((p) => !LIVERIES.some((l) => l.src === p.src)).map((p) => ({ ...p, module: mediaName(p.module) })),
];
/** Every photo: the repository's, then the uploaded ones. */
export const allPhotos = async (): Promise<{ src: string; module: string }[]> => [
  ...repoPhotos(),
  ...upPhotos(await ups()).map((u) => ({ src: upSrc(u.id), module: mediaName(u.module) })),
];
/** Known modules first, in the site's order, then any new folder by name. */
const order = (known: string[], found: string[]) => [...known.filter((k) => found.includes(k)), ...[...new Set(found)].filter((f) => !known.includes(f)).sort()];

export async function shotsView(): Promise<Shot[]> {
  const [c, u] = await Promise.all([caps(), ups()]);
  const extra = FILES.photos.filter((p) => !SHOTS.some((s) => s.src === p.src)).map((p) => ({ src: p.src, aircraft: mediaName(p.module) }));
  const mine = upPhotos(u).map((x) => ({ src: upSrc(x.id), aircraft: mediaName(x.module), ...shotMeta(x) }));
  const all: Shot[] = [...SHOTS, ...extra, ...mine];
  return featuredFirst(all, (s) => s.src, c).map((s) => ({ ...s, src: fullUrl(s.src), desc: c[s.src]?.caption ?? undefined }));
}

export async function liveriesView(): Promise<{ aircraft: string[]; liveries: Livery[] }> {
  const [c, photos] = await Promise.all([caps(), allPhotos()]);
  const liveries = featuredFirst(photos, (p) => p.src, c).map((p) => ({ aircraft: p.module, src: fullUrl(p.src), thumb: picUrl(p.src, 640), desc: c[p.src]?.caption ?? undefined }));
  return { aircraft: order(LIVERY_AIRCRAFT, liveries.map((l) => l.aircraft)), liveries };
}

export async function liveryPacks(): Promise<{ modules: string[]; packs: LiveryPack[] }> {
  const [c, all] = await Promise.all([caps(), allPacks()]);
  // The featured image of a livery is the cover of its card (and the first in the pop-up).
  const cover = (images: string[]) => featuredFirst(images, (s) => s, c);
  const found: LiveryPack[] = FILES.liveries.map((l) => ({ ...l, module: liveryModule(l.module) }))
    .filter((l) => !LIVERY_PACKS.some((p) => p.module === l.module && p.name === l.name))
    .map((l) => ({ module: l.module, name: l.name, note: c[l.images[0]]?.caption ?? undefined, images: cover(l.images).map((s) => fullUrl(s)), thumb: picUrl(cover(l.images)[0], 828) }));
  const uploaded = all.filter((l) => l.uploaded).map((l) => ({ module: l.module, name: l.name, note: c[l.images[0]]?.caption ?? undefined, images: cover(l.images).map((s) => fullUrl(s)), thumb: picUrl(cover(l.images)[0], 828) }));
  const packs = [...LIVERY_PACKS.map((p) => ({ ...p, images: cover(p.images).map((s) => fullUrl(s)), thumb: picUrl(cover(p.images)[0], 828) })), ...found, ...uploaded];
  return { modules: order(LIVERY_MODULES, [...LIVERY_MODULES, ...packs.map((p) => p.module)]), packs };
}

/** Every livery with its images: the hand-written ones, the folders not already listed, then the uploaded ones (by module and name). */
export const repoPacks = (): { module: string; name: string; images: string[] }[] => [
  ...LIVERY_PACKS,
  ...FILES.liveries.map((l) => ({ ...l, module: liveryModule(l.module) })).filter((l) => !LIVERY_PACKS.some((p) => p.module === l.module && p.name === l.name)),
];
export async function allPacks(): Promise<{ module: string; name: string; images: string[]; uploaded?: boolean }[]> {
  const out: { module: string; name: string; images: string[]; uploaded?: boolean }[] = repoPacks();
  for (const u of [...(await ups())].reverse().filter((x) => x.kind === "livery")) {
    const mod = mediaName(u.module);
    const name = u.livery || mod;
    let p = out.find((x) => x.module === mod && x.name.toLowerCase() === name.toLowerCase());
    if (!p) out.push((p = { module: mod, name, images: [], uploaded: true }));
    p.images.push(upSrc(u.id));
  }
  return out;
}

/** For the admin panel: every picture with its caption, and for the uploaded ones what the upload says. */
export async function mediaAdminList() {
  const [c, u, photos, packs] = await Promise.all([caps(), ups(), allPhotos(), allPacks()]);
  const row = (src: string, module: string, livery?: string) => {
    const x = u.find((y) => upSrc(y.id) === src);
    return { id: src, module, livery, name: x ? (x.event_title ?? x.map ?? x.module) : src.split("/").pop()!, src: fullUrl(src), thumb: picUrl(src, 384), caption: c[src]?.caption ?? null, featured: !!c[src]?.rank,
      up: x ? { id: x.id, map: x.map, eventId: x.event_id, event: x.event_title, date: x.shot_on, authorId: x.author_id, author: x.author_name, source: x.source, by: x.by_name, at: x.created_at, seenBy: x.seen_by } : undefined };
  };
  return {
    photos: featuredFirst(photos, (p) => p.src, c).map((p) => row(p.src, p.module)),
    liveries: packs.flatMap((l) => l.images.map((s) => row(s, l.module, l.name))),
  };
}
