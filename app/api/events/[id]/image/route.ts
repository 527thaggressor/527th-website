import { NextResponse } from "next/server";
import { dbReady } from "@/lib/db";

// The picture of an event made on the site: kept inside the event in the database,
// served from here so the pages don't carry it in their HTML.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  if (!dbReady()) return new NextResponse(null, { status: 404 });
  const e = await (await import("@/lib/db/events")).getEvent(id).catch(() => null);
  const m = e?.published ? /^data:(image\/[\w.+-]+);base64,(.+)$/.exec(String(e.draft.image ?? "")) : null;
  if (!m) return new NextResponse(null, { status: 404 });
  const v = new URL(req.url).searchParams.get("v");
  return new NextResponse(Buffer.from(m[2], "base64"), {
    headers: { "Content-Type": m[1], "Cache-Control": v ? "public, max-age=31536000, immutable" : "public, max-age=300, s-maxage=3600" },
  });
}
