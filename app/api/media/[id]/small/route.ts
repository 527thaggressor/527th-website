import { NextResponse, type NextRequest } from "next/server";
import { dbReady } from "@/lib/db";
import { driveReady, driveDownload, driveThumb } from "@/lib/gdrive";
import { imageType } from "@/lib/image-type";
import { SMALL_PX } from "@/lib/pic";

// The reduced copy of an uploaded picture (SMALL_PX on the long side, made by Google Drive): the image
// optimizer makes the thumbnails from this one. From the original (/api/media/<id>, up to tens of MB)
// every new thumbnail sent the whole file through Vercel's free Fast Origin Transfer (Tommy, 26/12/2026:
// 200 MB in a day). Big views keep the original. Like there, the id never changes for a picture.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[\w-]{4,32}$/.test(id) || !dbReady() || !driveReady()) return new NextResponse(null, { status: 404 });
  const u = await (await import("@/lib/db/media-uploads")).getUpload(id).catch(() => undefined);
  if (!u) return new NextResponse(null, { status: 404 });
  const small = await driveThumb(u.drive_id, SMALL_PX).catch(() => null);
  // Right after an upload Drive may not have made it yet: the original, kept for a few minutes only.
  const b = small ?? (await driveDownload(u.drive_id).catch(() => null));
  if (!b) return new NextResponse(null, { status: 502, headers: { "Cache-Control": "no-store" } });
  const keep: Record<string, string> = small ? { "Cache-Control": "public, max-age=31536000, immutable", "CDN-Cache-Control": "max-age=31536000, immutable" } : { "Cache-Control": "public, max-age=300" };
  return new NextResponse(new Uint8Array(b), { headers: { "Content-Type": imageType(b)?.mime ?? "image/jpeg", ...keep, "Content-Length": String(b.length) } });
}
