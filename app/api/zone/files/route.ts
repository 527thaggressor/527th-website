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
  // reserved folders ("Staff", "Admin") are left out for the other levels
  const files = parts.flatMap((p) => (p.status === "fulfilled" ? p.value : [])).filter((f) => canSee(dirsOf(f.dir), s.level));
  const locked = await (await import("@/lib/db/locked")).lockedPaths(s.level, s.id);
  if (locked.size) files.splice(0, files.length, ...files.filter((f) => f.source === "drive" || !locked.has(f.path)));
  // Each source's state, for the two Hangar sections: ok, off (not set up) or err.
  const st = (ready: boolean, p: PromiseSettledResult<unknown>) => (!ready ? "off" : p.status === "fulfilled" ? "ok" : "err");
  return NextResponse.json(files, { headers: { "Cache-Control": "private, max-age=60", "X-Sources": `drive=${st(driveReady(), parts[0])};ftp=${st(ftpReady(), parts[1])}` } });
}
