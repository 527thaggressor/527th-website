import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { randomBytes } from "node:crypto";
import { readSession } from "@/lib/revoke";
import { canSection } from "@/lib/admin-rights";
import { dbReady } from "@/lib/db";
import { MEDIA_TAG, fullUrl } from "@/lib/media-view";
import { driveWriteReady, driveSave, driveTrash } from "@/lib/drive-write";
import { imageType, imageSize } from "@/lib/image-type";

export const dynamic = "force-dynamic";
const MAX = 4_000_000;      // a file sent from the browser (Vercel takes 4.5 MB per request)
const MAX_DRIVE = 15_000_000; // a file the site fetches itself from Drive
const fileName = (s: string) => s.replace(/[\\/:*?"<>|\x00-\x1f]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 120);

// Pannello admin › Foto e livree: a new file for an uploaded picture (Tommy, 11/12/2026: the
// liveries went up as blurred WebPs). Multipart: id = the upload, and either file = the new
// picture, or drive = the id of a Drive file shared "anyone with the link" (the originals in
// Instagram & Social › Liveries). Same module, livery, caption and place; the old file goes to the bin.
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !canSection(s.level, "media")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  if (!driveWriteReady()) return NextResponse.json({ error: "drive-off" }, { status: 503 });
  const f = await req.formData().catch(() => null);
  const id = String(f?.get("id") ?? "");
  const store = await import("@/lib/db/media-uploads");
  const u = /^[\w-]{4,32}$/.test(id) ? await store.getUpload(id).catch(() => undefined) : undefined;
  if (!f || !u) return NextResponse.json({ error: "upload" }, { status: 404 });
  let bytes: Buffer;
  const file = f.get("file"), drive = String(f.get("drive") ?? "");
  if (file instanceof Blob) {
    if (file.size > MAX) return NextResponse.json({ error: "big" }, { status: 413 });
    bytes = Buffer.from(await file.arrayBuffer());
  } else if (/^[\w-]{20,80}$/.test(drive)) {
    const r = await fetch(`https://drive.usercontent.google.com/download?id=${drive}&export=download`, { redirect: "follow" }).catch(() => null);
    if (!r?.ok) return NextResponse.json({ error: "drive-read" }, { status: 502 });
    bytes = Buffer.from(await r.arrayBuffer());
    if (bytes.length > MAX_DRIVE) return NextResponse.json({ error: "big" }, { status: 413 });
  } else return NextResponse.json({ error: "file" }, { status: 400 });
  const type = imageType(bytes);
  if (!type) return NextResponse.json({ error: "type" }, { status: 400 });
  const num = (k: string) => { const v = Math.round(Number(f.get(k))); return Number.isFinite(v) && v > 0 && v < 20000 ? v : null; };
  const size = imageSize(bytes);
  const newId = randomBytes(9).toString("base64url");
  const path = u.kind === "livery" ? ["Media", "Livree", fileName(u.module), fileName(u.livery ?? u.module)] : ["Media", fileName(u.module)];
  const name = `${u.shot_on ?? new Date().toISOString().slice(0, 10)} ${fileName([u.event_title ?? u.map, u.author_name].filter(Boolean).join(" - ") || u.module)} ${newId}.${type.ext}`;
  let driveId: string;
  try { driveId = await driveSave(path, name, type.mime, bytes); }
  catch { return NextResponse.json({ error: "drive" }, { status: 502 }); }
  try {
    await store.replaceUpload(id, newId, { drive_id: driveId, width: size?.width ?? num("width"), height: size?.height ?? num("height"), bytes: bytes.length });
  } catch {
    await driveTrash(driveId).catch(() => false);
    return NextResponse.json({ error: "source" }, { status: 502 });
  }
  await driveTrash(u.drive_id).catch(() => false);
  revalidateTag(MEDIA_TAG);
  await (await import("@/lib/audit")).audit(s, { section: "media", action: "media-replace", target: `${u.kind === "livery" ? `livrea ${u.module} · ${u.livery}` : `foto ${u.module}`}`, targetId: newId, details: `sostituisce ${id} (${type.ext}, ${Math.round(bytes.length / 1e3)} KB)` });
  return NextResponse.json({ ok: true, id: newId, src: fullUrl(`/api/media/${newId}`), bytes: bytes.length, ...size });
}
