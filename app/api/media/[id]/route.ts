import { NextResponse, type NextRequest } from "next/server";
import { dbReady } from "@/lib/db";
import { driveReady, driveDownload } from "@/lib/gdrive";
import { imageType } from "@/lib/image-type";

// A picture uploaded from the site (lib/db/media-uploads.ts), read from the 527's Drive
// with the service account. Public like the rest of Media; the id never changes for a
// picture, so browsers and Vercel keep it for a year (the image optimizer works on top).
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[\w-]{4,32}$/.test(id) || !dbReady() || !driveReady()) return new NextResponse(null, { status: 404 });
  const u = await (await import("@/lib/db/media-uploads")).getUpload(id).catch(() => undefined);
  if (!u) return new NextResponse(null, { status: 404 });
  const b = await driveDownload(u.drive_id).catch(() => null);
  if (!b) return new NextResponse(null, { status: 502, headers: { "Cache-Control": "no-store" } });
  return new NextResponse(new Uint8Array(b), { headers: { "Content-Type": imageType(b)?.mime ?? "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "CDN-Cache-Control": "max-age=86400", "Content-Length": String(b.length) } });
}
