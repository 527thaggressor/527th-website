import { NextResponse } from "next/server";
import { driveReady, driveFile } from "@/lib/gdrive";
import { mediaIndex, allPics } from "@/lib/drive-media";

// A picture of the Drive folder Sito/Foto or Sito/Livree, public like the pages
// that show it. Only files listed there: the rest of the Drive stays private.
// The pages ask for it through the image optimizer, which caches the result.
const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", avif: "image/avif" };

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  if (!driveReady()) return new NextResponse(null, { status: 404 });
  if (!allPics(await mediaIndex()).some((p) => p.id === id)) return new NextResponse(null, { status: 404 });
  const f = await driveFile(id).catch(() => null);
  if (!f) return new NextResponse(null, { status: 404 });
  const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
  return new NextResponse(f.body, { headers: { "Content-Type": TYPES[ext] ?? "application/octet-stream", "Cache-Control": "public, max-age=31536000, immutable" } });
}
