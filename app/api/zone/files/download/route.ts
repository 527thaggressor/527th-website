import { readSession } from "@/lib/revoke";
import { NextResponse, type NextRequest } from "next/server";
import { ftpReady, fileStream, safePath } from "@/lib/ftp";
import { driveReady, driveFile } from "@/lib/gdrive";
import { canSee, dirsOf, extOf, INLINE } from "@/lib/hangar";

export const dynamic = "force-dynamic";
// Download one Hangar file through the site (FTP login and Drive account never reach the browser).
// ?inline=1 shows pictures, PDFs and text in the site's viewer; the rest is always a download.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || s.level === "guest") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const q = req.nextUrl.searchParams;
  const send = (body: ReadableStream, name: string) => {
    const type = q.get("inline") === "1" ? INLINE[extOf(name)] : undefined;
    return new Response(body, { headers: {
      "Content-Type": type ?? "application/octet-stream",
      "Content-Disposition": `${type ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    } });
  };
  try {
    if (q.get("src") === "drive") {
      if (!driveReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
      const f = await driveFile(q.get("path") ?? "", (dirs) => canSee(dirs, s.level));
      return f ? send(f.body, f.name) : NextResponse.json({ error: "not found" }, { status: 404 });
    }
    if (!ftpReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
    const p = safePath(q.get("path") ?? "");
    if (!p) return NextResponse.json({ error: "bad path" }, { status: 400 });
    if (!canSee(dirsOf((q.get("path") ?? "").split("/").slice(0, -1).join("/")), s.level)) return NextResponse.json({ error: "not found" }, { status: 404 });
    if ((await (await import("@/lib/db/locked")).lockedPaths(s.level, s.id)).has((q.get("path") ?? "").replace(/^\/+/, ""))) return NextResponse.json({ error: "classified" }, { status: 403 });
    return send(await fileStream(p), p.split("/").pop() ?? "file");
  } catch {
    return NextResponse.json({ error: "source" }, { status: 502 });
  }
}
