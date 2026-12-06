import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { ADMIN } from "@/lib/hangar";
import { mediaAdminList, allPhotos, allPacks, MEDIA_TAG } from "@/lib/media-view";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// Pannello admin > Foto e livree (officers): the site's pictures with their captions.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try { return NextResponse.json({ ready: dbReady(), ...(await mediaAdminList()) }, { headers: NO_STORE }); }
  catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; caption?: unknown; featured?: unknown; order?: unknown };
  const photos = allPhotos().map((p) => p.src);
  const packs = allPacks();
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
