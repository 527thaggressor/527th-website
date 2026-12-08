import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { READERS } from "@/lib/pubs";

export const dynamic = "force-dynamic";
// A picture of a manual (Pubblicazioni): members only, like the manual itself.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !READERS.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const q = req.nextUrl.searchParams;
  const im = await (await import("@/lib/db/pubs")).image(q.get("k") ?? "", Number(q.get("n")));
  if (!im || !/^image\/(png|jpeg|gif|webp|bmp|tiff)$/.test(im.mime)) return NextResponse.json({ error: "not found" }, { status: 404 });
  return new Response(new Uint8Array(Buffer.from(im.data, "base64")), { headers: { "Content-Type": im.mime, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" } });
}
