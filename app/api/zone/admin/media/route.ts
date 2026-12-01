import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { ADMIN } from "@/lib/hangar";
import { driveReady } from "@/lib/gdrive";
import { mediaIndex, captions, scanDriveMedia, picUrl, MEDIA_TAG, MEDIA_SNAPSHOT } from "@/lib/drive-media";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// Pannello admin > Foto e livree (officers): the pictures in the Drive folder with
// their captions. ?scan=1 reads the folder again at once instead of waiting for the sync.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!driveReady()) return NextResponse.json({ ready: false, photos: [], liveries: [] }, { headers: NO_STORE });
  try {
    let m;
    if (req.nextUrl.searchParams.get("scan")) {
      m = await scanDriveMedia();
      if (dbReady()) await (await import("@/lib/db/snapshots")).saveSnapshot(MEDIA_SNAPSHOT, JSON.stringify(m));
      revalidateTag(MEDIA_TAG);
    } else m = await mediaIndex();
    const c = await captions().catch(() => ({} as Record<string, { caption: string | null; featured: boolean }>));
    const view = (p: { id: string; module: string; name: string; v: string }, livery?: string) => ({ ...p, livery, src: picUrl(p), thumb: picUrl(p, 384), caption: c[p.id]?.caption ?? null, featured: !!c[p.id]?.featured });
    return NextResponse.json({ ready: true, photos: m.photos.map((p) => view(p)), liveries: m.liveries.flatMap((l) => l.images.map((p) => view(p, l.name))) }, { headers: NO_STORE });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; caption?: unknown; featured?: unknown };
  if (typeof b.id !== "string" || !/^[\w-]{10,80}$/.test(b.id)) return NextResponse.json({ error: "bad-id" }, { status: 400 });
  const caption = typeof b.caption === "string" ? b.caption.replace(/[\x00-\x1f]/g, " ").trim().slice(0, 300) || null : null;
  try {
    await (await import("@/lib/db/captions")).writeCaption(b.id, { caption, featured: b.featured === true }, s.name);
    revalidateTag(MEDIA_TAG);
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
