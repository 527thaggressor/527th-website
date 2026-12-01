// Photos and liveries read from the squadron's Drive folder (Tommy, 2/12/2026):
//   Sito/Foto/<module>/<picture>              → "Dal cockpit" and the home slideshow
//   Sito/Livree/<module>/<livery>/<picture>   → /media/livree, one card per livery
// Dropping a file in the folder is enough: the sync (every 10 minutes) or the
// button in the admin panel reads the folder again and saves the list in the
// database ("drive.media" snapshot); captions are written in the admin panel.
import { unstable_cache } from "next/cache";
import { driveReady, listFolder } from "./gdrive.ts";
import { dbReady } from "./db/index.ts";

export type DrivePic = { id: string; module: string; name: string; v: string };
export type DriveLivery = { module: string; name: string; images: DrivePic[] };
export type MediaIndex = { photos: DrivePic[]; liveries: DriveLivery[]; at: string };
export const MEDIA_TAG = "media";
export const MEDIA_SNAPSHOT = "drive.media";
const EMPTY: MediaIndex = { photos: [], liveries: [], at: "" };
const IMAGE = /^image\//;
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "it", { numeric: true });
const find = (list: { name: string; folder: boolean; id: string }[], name: string) => list.find((f) => f.folder && f.name.trim().toLowerCase() === name.toLowerCase());

/** Reads the folder tree from Drive. */
export async function scanDriveMedia(): Promise<MediaIndex> {
  if (!driveReady()) return EMPTY;
  const root = find(await listFolder(process.env.DRIVE_FOLDER_ID!), "Sito");
  if (!root) return { ...EMPTY, at: new Date().toISOString() };
  const top = await listFolder(root.id);
  const pic = (module: string) => (f: { id: string; name: string; modifiedTime?: string }): DrivePic => ({ id: f.id, module, name: f.name, v: String(Date.parse(f.modifiedTime ?? "") || 0) });
  const photos: DrivePic[] = [], liveries: DriveLivery[] = [];
  const foto = find(top, "Foto");
  if (foto) for (const mod of (await listFolder(foto.id)).filter((f) => f.folder).sort(byName)) {
    photos.push(...(await listFolder(mod.id)).filter((f) => !f.folder && IMAGE.test(f.mimeType)).sort(byName).map(pic(mod.name.trim())));
  }
  const livree = find(top, "Livree");
  if (livree) for (const mod of (await listFolder(livree.id)).filter((f) => f.folder).sort(byName)) {
    for (const liv of (await listFolder(mod.id)).filter((f) => f.folder).sort(byName)) {
      const images = (await listFolder(liv.id)).filter((f) => !f.folder && IMAGE.test(f.mimeType)).sort(byName).map(pic(mod.name.trim()));
      if (images.length) liveries.push({ module: mod.name.trim(), name: liv.name.trim(), images });
    }
  }
  return { photos, liveries, at: new Date().toISOString() };
}

async function read(): Promise<MediaIndex> {
  if (dbReady()) {
    try {
      const s = await (await import("./db/snapshots.ts")).readSnapshot(MEDIA_SNAPSHOT);
      if (s) return JSON.parse(s.data) as MediaIndex;
    } catch { /* database down: ask Drive */ }
  }
  try { return await scanDriveMedia(); } catch { return EMPTY; }
}
/** The last list of the folder, cached; the sync and the admin panel refresh it. */
export const mediaIndex = unstable_cache(read, ["drive-media"], { revalidate: 600, tags: [MEDIA_TAG] });

export const allPics = (m: MediaIndex) => [...m.photos, ...m.liveries.flatMap((l) => l.images)];

/** Picture address: through the site's image optimizer (resized WebP/AVIF, cached by Vercel). */
export const picUrl = (p: { id: string; v: string }, w = 1920) => `/_next/image?url=${encodeURIComponent(`/api/media/${p.id}?v=${p.v}`)}&w=${w}&q=75`;

async function captionsRead() {
  if (!dbReady()) return {};
  return (await import("./db/captions.ts")).readCaptions();
}
export const captions = unstable_cache(captionsRead, ["media-captions"], { revalidate: 600, tags: [MEDIA_TAG] });
