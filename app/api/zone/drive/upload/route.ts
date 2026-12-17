import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { canUpload } from "@/lib/hangar";
import { driveUploadSession, driveWriteReady } from "@/lib/drive-write";

export const dynamic = "force-dynamic";
const safe = (s: string) => !!s && s.length <= 200 && !/[\\/\x00-\x1f]/.test(s) && s !== "." && s !== "..";

// An upload address on the 527th Google Drive for one file (Tommy, 17/12/2026): the browser sends
// the file straight to Google (components/ops/upload.ts), never through Vercel. Officers and warrants only.
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!canUpload(s.level)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!driveWriteReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { dir?: unknown; name?: unknown; mime?: unknown; size?: unknown };
  const dir = typeof b.dir === "string" ? b.dir.split("/").filter(Boolean) : [];
  const name = typeof b.name === "string" ? b.name : "";
  const size = Number(b.size);
  if (!safe(name) || !dir.every(safe) || dir.length > 8 || !Number.isFinite(size) || size < 0) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const mime = typeof b.mime === "string" && /^[\w.+-]+\/[\w.+-]+$/.test(b.mime) ? b.mime : "application/octet-stream";
  try {
    const url = await driveUploadSession(dir, name, mime, size);
    return NextResponse.json({ url }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
