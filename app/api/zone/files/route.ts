import { readSession } from "@/lib/revoke";
import { NextResponse, type NextRequest } from "next/server";
import { ftpReady, listFiles } from "@/lib/ftp";
import { driveReady, listDrive } from "@/lib/gdrive";
import { canSee, dirsOf } from "@/lib/hangar";

export const dynamic = "force-dynamic";
// Hangar archive listing (squadron Drive folder + FTP server): members only.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || s.level === "guest") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!ftpReady() && !driveReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const parts = await Promise.allSettled([driveReady() ? listDrive() : Promise.resolve([]), ftpReady() ? listFiles() : Promise.resolve([])]);
  if (parts.every((p) => p.status === "rejected")) return NextResponse.json({ error: "source" }, { status: 502 });
  // reserved folders (e.g. "Staff") are left out for the other levels; the Drive's
  // "Sito" folder holds the site's photos and livery pictures, not Hangar files.
  const files = parts.flatMap((p) => (p.status === "fulfilled" ? p.value : []))
    .filter((f) => canSee(dirsOf(f.dir), s.level) && !(f.source === "drive" && dirsOf(f.dir)[0] === "Sito"));
  return NextResponse.json(files, { headers: { "Cache-Control": "private, max-age=60" } });
}
