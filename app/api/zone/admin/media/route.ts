import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { ADMIN } from "@/lib/hangar";
import { mediaAdminList, allPhotos, FILES, MEDIA_TAG } from "@/lib/media-view";
import { LIVERY_PACKS } from "@/lib/liveries";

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
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; caption?: unknown; featured?: unknown };
  const known = new Set([...allPhotos().map((p) => p.src), ...[...LIVERY_PACKS, ...FILES.liveries].flatMap((l) => l.images)]);
  if (typeof b.id !== "string" || !known.has(b.id)) return NextResponse.json({ error: "bad-id" }, { status: 400 });
  const caption = typeof b.caption === "string" ? b.caption.replace(/[\x00-\x1f]/g, " ").trim().slice(0, 300) || null : null;
  try {
    await (await import("@/lib/db/captions")).writeCaption(b.id, { caption, featured: b.featured === true }, s.name);
    revalidateTag(MEDIA_TAG);
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
