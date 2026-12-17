import { canSection } from "@/lib/admin-rights";
import { mediaName } from "@/lib/module-names";
import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { randomBytes } from "node:crypto";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { MEDIA_TAG, picUrl, fullUrl } from "@/lib/media-view";
import { driveWriteReady, driveSave } from "@/lib/drive-write";
import { imageType } from "@/lib/image-type";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };
const MEMBERS = ["officer", "warrant", "aggressor", "cadet"];
const WINDOW = 7 * 864e5;   // after the mission: a week to share the screenshots
const MAX = 4_000_000;       // Vercel takes up to 4.5 MB per request: the browser sends the original up to 3.9 MB, else a WebP (components/media/webp.ts)

const clean = (v: unknown, n = 100) => (typeof v === "string" ? v.replace(/[\x00-\x1f]/g, " ").trim().slice(0, n) || null : null);
const fileName = (s: string) => s.replace(/[\\/:*?"<>|\x00-\x1f]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 120);

/** The mission a screenshot comes from: title (with the campaign day), map, day, and whether it's still open for uploads. */
async function mission(id: string) {
  const ev = await (await import("@/lib/data")).findEvent(id).catch(() => undefined);
  if (!ev) return null;
  const c = ev.op?.campaign;
  const title = c ? `${c.name} · Day ${c.day}` : ev.title;
  const start = Date.parse(ev.date), end = start + (ev.minutes ?? 120) * 60e3;
  return { ev, title, map: ev.theatre || null, day: ev.date.slice(0, 10), open: Date.now() >= start && Date.now() <= end + WINDOW };
}

// Pictures uploaded from the site (Tommy, 8/12/2026), saved on the 527's Drive in Hangar/Media.
// POST (multipart): file = WebP made in the browser, plus the fields. Officers upload from the
// admin panel (photos and liveries, anything); members share the screenshots of a mission from
// its debrief, up to a week after it ended (they show up at once; admins check them in the panel).
// GET ?event=…: the screenshots of one mission (members).
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !MEMBERS.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const event = req.nextUrl.searchParams.get("event") ?? "";
  const all = await (await import("@/lib/db/media-uploads")).listUploads().catch(() => null);
  if (!all) return NextResponse.json({ error: "source" }, { status: 502 });
  const m = event ? await mission(event) : null;
  const list = all.filter((u) => u.event_id === event).reverse().map((u) => ({ id: u.id, src: fullUrl(`/api/media/${u.id}`), thumb: picUrl(`/api/media/${u.id}`, 384), module: mediaName(u.module), map: u.map, author: u.author_name, mine: u.by_id === s.id }));
  return NextResponse.json({ list, open: !!m?.open, drive: driveWriteReady(), map: m?.map ?? null }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !MEMBERS.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // Uploads through the site: officers and warrants only (Tommy, 17/12/2026: Vercel's free traffic).
  if (!["officer", "warrant"].includes(s.level)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  if (!driveWriteReady()) return NextResponse.json({ error: "drive-off" }, { status: 503 });
  const f = await req.formData().catch(() => null);
  const file = f?.get("file");
  if (!f || !(file instanceof Blob)) return NextResponse.json({ error: "file" }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "big" }, { status: 413 });
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = imageType(bytes);
  if (!type) return NextResponse.json({ error: "type" }, { status: 400 });
  // From the panel: officers and warrants (Foto e livree is theirs too, 8/12/2026).
  const admin = canSection(s.level, "media") && f.get("source") !== "debrief";
  const module = clean(f.get("module"), 60);
  if (!module) return NextResponse.json({ error: "module" }, { status: 400 });
  const kind = admin && f.get("kind") === "livery" ? "livery" : "photo";
  const livery = kind === "livery" ? clean(f.get("livery")) : null;
  if (kind === "livery" && !livery) return NextResponse.json({ error: "livery" }, { status: 400 });
  // The mission: chosen in the panel (optional) or the debrief's one (required for members).
  const eventId = clean(f.get("event"), 64);
  const m = eventId ? await mission(eventId) : null;
  if (!admin && (!m || !m.open)) return NextResponse.json({ error: m ? "closed" : "event" }, { status: 400 });
  if (eventId && !m) return NextResponse.json({ error: "event" }, { status: 400 });
  const map = clean(f.get("map"), 60) ?? m?.map ?? null;
  // Who took it: anyone in the panel, always the uploader from the debrief.
  const authorId = admin ? clean(f.get("authorId"), 64) : s.id;
  const authorName = admin ? clean(f.get("author")) : s.name;
  const caption = clean(f.get("caption"), 300);
  const num = (k: string) => { const v = Math.round(Number(f.get(k))); return Number.isFinite(v) && v > 0 && v < 20000 ? v : null; };
  const id = randomBytes(9).toString("base64url");
  const day = m?.day ?? new Date().toISOString().slice(0, 10);
  const path = kind === "livery" ? ["Media", "Livree", fileName(module), fileName(livery!)] : ["Media", fileName(module)];
  const name = `${day} ${fileName([m?.title ?? map, authorName].filter(Boolean).join(" - ") || module)} ${id}.${type.ext}`;
  let driveId: string;
  try { driveId = await driveSave(path, name, type.mime, bytes); }
  catch { return NextResponse.json({ error: "drive" }, { status: 502 }); }
  try {
    const store = await import("@/lib/db/media-uploads");
    await store.addUpload(id, { drive_id: driveId, kind, module, livery, map, event_id: m ? eventId : null, event_title: m?.title ?? null, shot_on: day,
      author_id: authorId, author_name: authorName, source: admin ? "admin" : "debrief", by_id: s.id, by_name: s.name, width: num("width"), height: num("height"), bytes: bytes.length });
    // Caption and "featured" live with the other pictures' ones (featured: panel only).
    const featured = admin && f.get("featured") === "1";
    if (caption || featured) {
      const { writeCaption } = await import("@/lib/db/captions");
      const { allPhotos } = await import("@/lib/media-view");
      await writeCaption(`/api/media/${id}`, { caption, featured }, s.name, kind === "photo" ? [...(await allPhotos()).map((p) => p.src), `/api/media/${id}`] : []);
    }
    revalidateTag(MEDIA_TAG);
    if (admin) await (await import("@/lib/audit")).audit(s, { section: "media", action: "media-upload", target: `${kind === "livery" ? `livrea ${module} · ${livery}` : `foto ${module}`}${authorName ? ` di ${authorName}` : ""}`, targetId: id, details: caption });
    return NextResponse.json({ ok: true, id, src: fullUrl(`/api/media/${id}`) });
  } catch {
    // The file is on Drive but not listed: take it back so nothing is left half-done.
    await (await import("@/lib/drive-write")).driveTrash(driveId).catch(() => false);
    return NextResponse.json({ error: "source" }, { status: 502 });
  }
}
