import { readSession } from "@/lib/revoke";
import { NextResponse, type NextRequest } from "next/server";
import { ftpReady, fileStream, safePath } from "@/lib/ftp";
import { driveReady, driveCheck, isPubsFolder } from "@/lib/gdrive";
import { dbReady } from "@/lib/db";
import { cadetSees, canPublish, hiddenIn } from "@/lib/pubs";
import { canSee, dirsOf, extOf, INLINE } from "@/lib/hangar";

export const dynamic = "force-dynamic";
// Download one Hangar file through the site (FTP login and Drive account never reach the browser).
// ?inline=1 shows pictures, PDFs and text in the site's viewer; the rest is always a download.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  // A shared link (Condividi, 14/12/2026) opened by someone not signed in: "Accedi con Discord", then back here.
  if (!s && (req.headers.get("accept") ?? "").includes("text/html")) {
    const back = `${req.nextUrl.pathname}${req.nextUrl.search}`;
    return NextResponse.redirect(new URL(`/api/auth/login?next=${encodeURIComponent(back)}`, req.nextUrl.origin));
  }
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
      const id = q.get("path") ?? "";
      const f = await driveCheck(id, async (dirs) => {
        if (!canSee(dirs, s.level)) return false;
        if (!dirs.length || !isPubsFolder(dirs[0])) return true;
        if (!dbReady()) return s.level !== "cadet";
        const rows = await (await import("@/lib/db/pubs")).allPubs();
        // A Word split into pages is read on the site, not downloaded (Tommy 8/12): its PDF is.
        if (rows.some((r) => r.driveId === id && r.kind === "book") && !["officer", "warrant"].includes(s.level)) return false;
        // Hidden in Pubblicazioni (Tommy 14/12/2026): only the publishers get it.
        const hid = (k: string) => !!rows.find((r) => r.driveId === k)?.meta.hidden;
        if (hiddenIn(id, dirs.slice(1).join("/"), hid)) {
          const me = (await (await import("@/lib/data")).pilots().catch(() => [])).find((p) => p.discordId === s.id);
          if (!canPublish(s.level, me?.qualifications ?? [])) return false;
        }
        // Hangar › Pubblicazioni: cadets only get what is switched on for them (lib/pubs.ts).
        if (s.level !== "cadet") return true;
        return cadetSees(id, dirs.slice(1).join("/"), (k) => !!rows.find((r) => r.driveId === k)?.cadets);
      });
      if (!f) return NextResponse.json({ error: "not found" }, { status: 404 });
      // Tommy, 17/12/2026: through the site every file used up Vercel's free traffic. After the
      // checks above the browser goes to Google: the viewer (?inline=1) or the download.
      const links = await import("@/lib/drive-links");
      const doc = f.mimeType.startsWith("application/vnd.google-apps.");
      const to = q.get("inline") === "1" ? links.driveViewUrl(id, doc ? `${f.name}.pdf` : f.name) : doc ? links.driveFileUrl(id) : links.driveDownloadUrl(id);
      return NextResponse.redirect(to, { status: 302, headers: { "Cache-Control": "private, no-store" } });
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
