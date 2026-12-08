import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { ADMIN } from "@/lib/hangar";
import { mediaAdminList, allPhotos, allPacks, MEDIA_TAG } from "@/lib/media-view";
import { driveWriteReady, driveTrash } from "@/lib/drive-write";
import { driveReady } from "@/lib/gdrive";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// Pannello admin > Foto e livree (officers): the site's pictures with their captions, and
// the uploaded ones (8/12/2026) with what they are: module, map, mission, who took them.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try { return NextResponse.json({ ready: dbReady(), drive: driveWriteReady() && driveReady(), ...(await mediaAdminList()) }, { headers: NO_STORE }); }
  catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; caption?: unknown; featured?: unknown; order?: unknown; upload?: unknown; edit?: unknown; seen?: unknown; del?: unknown };
  // An uploaded picture: change what it is, mark it as looked at, or delete it (from Drive too).
  if (typeof b.upload === "string") {
    const ups = await import("@/lib/db/media-uploads");
    const u = await ups.getUpload(b.upload).catch(() => undefined);
    if (!u) return NextResponse.json({ error: "bad-id" }, { status: 400 });
    try {
      if (b.del === true) {
        await driveTrash(u.drive_id).catch(() => false);   // already gone from Drive: the listing goes all the same
        await ups.removeUpload(u.id);
      } else {
        if (b.edit && typeof b.edit === "object") {
          const e = b.edit as Record<string, unknown>;
          const v = (k: string, n = 100) => (typeof e[k] === "string" ? (e[k] as string).replace(/[\x00-\x1f]/g, " ").trim().slice(0, n) || null : undefined);
          const edit: import("@/lib/db/media-uploads").UploadEdit = {};
          const mod = v("module", 60); if (mod) edit.module = mod;
          const map = v("map", 60); if (map !== undefined) edit.map = map;
          const liv = v("livery"); if (liv && u.kind === "livery") edit.livery = liv;
          if ("authorId" in e) { edit.author_id = v("authorId", 64) ?? null; edit.author_name = v("author") ?? null; }
          await ups.editUpload(u.id, edit);
        }
        if (b.seen === true || (b.edit && !u.seen_by)) await ups.markSeen(u.id, s.name);   // fixing it counts as looking at it
      }
      revalidateTag(MEDIA_TAG);
      return NextResponse.json({ ok: true });
    } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
  }
  const photos = (await allPhotos()).map((p) => p.src);
  const packs = await allPacks();
  const store = await import("@/lib/db/captions");
  // New order of the featured photos (arrows in the panel).
  if (Array.isArray(b.order)) {
    const ids = b.order.filter((x): x is string => typeof x === "string" && photos.includes(x));
    if (ids.length !== b.order.length) return NextResponse.json({ error: "bad-id" }, { status: 400 });
    try { await store.writeOrder(ids); revalidateTag(MEDIA_TAG); return NextResponse.json({ ok: true }); }
    catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
  }
  const pack = typeof b.id === "string" ? packs.find((l) => l.images.includes(b.id as string)) : undefined;
  if (typeof b.id !== "string" || (!photos.includes(b.id) && !pack)) return NextResponse.json({ error: "bad-id" }, { status: 400 });
  const caption = typeof b.caption === "string" ? b.caption.replace(/[\x00-\x1f]/g, " ").trim().slice(0, 300) || null : null;
  try {
    // A photo goes to the end of the featured photos; a livery image becomes the
    // cover of its livery, so the other images of that livery lose the tick.
    await store.writeCaption(b.id, { caption, featured: b.featured === true }, s.name, pack ? [] : photos, pack ? pack.images : []);
    revalidateTag(MEDIA_TAG);
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
