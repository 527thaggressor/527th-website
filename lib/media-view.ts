// What the public pages show: the pictures of the Drive folder (lib/drive-media.ts)
// with their captions; while the folder has none, the pictures shipped with the
// site (lib/media.ts, lib/liveries.ts).
import { mediaIndex, captions, picUrl, type DrivePic } from "./drive-media.ts";
import { SHOTS, LIVERIES, LIVERY_AIRCRAFT, type Shot, type Livery } from "./media.ts";
import { LIVERY_MODULES, LIVERY_PACKS, type LiveryPack } from "./liveries.ts";

async function load() {
  try { return { m: await mediaIndex(), c: await captions().catch(() => ({} as Awaited<ReturnType<typeof captions>>)) }; }
  catch { return null; }
}
/** Known modules first, in the site's order, then any new folder by name. */
const order = (known: string[], found: string[]) => [...known.filter((k) => found.includes(k)), ...[...new Set(found)].filter((f) => !known.includes(f)).sort()];

export async function shotsView(): Promise<Shot[]> {
  const d = await load();
  if (!d?.m.photos.length) return SHOTS;
  const shot = (p: DrivePic): Shot => ({ src: picUrl(p), aircraft: p.module, desc: d.c[p.id]?.caption ?? undefined });
  const featured = d.m.photos.filter((p) => d.c[p.id]?.featured);
  return [...featured, ...d.m.photos.filter((p) => !d.c[p.id]?.featured)].map(shot);
}

export async function liveriesView(): Promise<{ aircraft: string[]; liveries: Livery[] }> {
  const d = await load();
  if (!d?.m.photos.length) return { aircraft: LIVERY_AIRCRAFT, liveries: LIVERIES };
  const liveries = d.m.photos.map((p) => ({ aircraft: p.module, src: picUrl(p), desc: d.c[p.id]?.caption ?? undefined }));
  return { aircraft: order(LIVERY_AIRCRAFT, liveries.map((l) => l.aircraft)), liveries };
}

export async function liveryPacks(): Promise<{ modules: string[]; packs: LiveryPack[] }> {
  const d = await load();
  const drive: LiveryPack[] = (d?.m.liveries ?? []).map((l) => ({ module: l.module, name: l.name, note: d?.c[l.images[0].id]?.caption ?? undefined, images: l.images.map((p) => picUrl(p)) }));
  const packs = [...LIVERY_PACKS, ...drive];
  return { modules: order(LIVERY_MODULES, [...LIVERY_MODULES, ...packs.map((p) => p.module)]), packs };
}
