import { canSection } from "@/lib/admin-rights";
import { mediaName } from "@/lib/module-names";
import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { MEDIA_TAG, picUrl, fullUrl } from "@/lib/media-view";
import { driveWriteReady, driveUploadSession, driveTrash } from "@/lib/drive-write";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };
const MEMBERS = ["officer", "warrant", "aggressor", "cadet"];
const WINDOW = 7 * 864e5;   // after the mission: a week to share the screenshots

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
// POST (below): officers and warrants upload from Media and Livree (photos and liveries) and the
// screenshots of a mission from its debrief, up to a week after it ended.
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

// Direct upload (Tommy 21/12/2026, revisione del sito n. 17): the picture goes from the browser
// straight to Google Drive, like the Hangar, never through Vercel. Two calls, JSON:
//  { op: "start", kind, module, livery, map, event, authorId, author, caption, featured, source,
//    name, mime, size, width, height }  → { url, token }: the checked details travel signed in the token;
//  the browser PUTs the file to url and gets the Drive id back;
//  { op: "done", token, drive }  → the picture is listed.
type Pending = { k: "photo" | "livery"; m: string; l: string | null; map: string | null; ev: string | null; et: string | null; day: string; ai: string | null; an: string | null;
  cap: string | null; f: boolean; adm: boolean; w: number | null; h: number | null; size: number; id: string; by: string; exp: number; rep?: string };
const secret = () => process.env.AUTH_SECRET ?? "";
const seal = (p: Pending) => { const b = Buffer.from(JSON.stringify(p)).toString("base64url"); return `${b}.${createHmac("sha256", secret()).update(b).digest("base64url")}`; };
function unseal(t: string, who: string): Pending | null {
  const [b, mac] = t.split(".");
  if (!b || !mac || !secret()) return null;
  const want = createHmac("sha256", secret()).update(b).digest();
  const got = Buffer.from(mac, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  const p = JSON.parse(Buffer.from(b, "base64url").toString()) as Pending;
  return p.by === who && p.exp > Date.now() ? p : null;
}
const MAX_FILE = 40_000_000;   // straight to Drive: the original as it is

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !MEMBERS.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // Uploads: officers and warrants only (Tommy, 17/12/2026).
  if (!["officer", "warrant"].includes(s.level)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  if (!driveWriteReady()) return NextResponse.json({ error: "drive-off" }, { status: 503 });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const num = (v: unknown) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 && n < 20000 ? n : null; };

  if (b.op === "start") {
    const size = Number(b.size), mime = typeof b.mime === "string" ? b.mime : "";
    if (!/^image\/(png|jpeg|webp|gif)$/.test(mime)) return NextResponse.json({ error: "type" }, { status: 400 });
    if (!Number.isFinite(size) || size <= 0 || size > MAX_FILE) return NextResponse.json({ error: "big" }, { status: 413 });
    const ext = mime === "image/jpeg" ? "jpg" : mime.slice(6);
    // A new file for a picture already on the site (Sostituisci file): same module, livery, caption and place.
    const rep = clean(b.replace, 32);
    const u = rep ? await (await import("@/lib/db/media-uploads")).getUpload(rep).catch(() => undefined) : undefined;
    if (rep && !u) return NextResponse.json({ error: "upload" }, { status: 404 });
    if (rep && !canSection(s.level, "media")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    const admin = canSection(s.level, "media") && b.source !== "debrief";
    const module = u ? u.module : clean(b.module, 60);
    if (!module) return NextResponse.json({ error: "module" }, { status: 400 });
    const kind: "photo" | "livery" = u ? (u.kind as "photo" | "livery") : admin && b.kind === "livery" ? "livery" : "photo";
    const livery = u ? u.livery : kind === "livery" ? clean(b.livery) : null;
    if (kind === "livery" && !livery) return NextResponse.json({ error: "livery" }, { status: 400 });
    const eventId = u ? null : clean(b.event, 64);
    const m = eventId ? await mission(eventId) : null;
    if (!u && !admin && (!m || !m.open)) return NextResponse.json({ error: m ? "closed" : "event" }, { status: 400 });
    if (eventId && !m) return NextResponse.json({ error: "event" }, { status: 400 });
    const map = u ? u.map : clean(b.map, 60) ?? m?.map ?? null;
    const authorId = u ? u.author_id : admin ? clean(b.authorId, 64) : s.id;
    const authorName = u ? u.author_name : admin ? clean(b.author) : s.name;
    const id = randomBytes(9).toString("base64url");
    const day = u?.shot_on ?? m?.day ?? new Date().toISOString().slice(0, 10);
    const title = u ? u.event_title : m?.title ?? null;
    const path = kind === "livery" ? ["Media", "Livree", fileName(module), fileName(livery!)] : ["Media", fileName(module)];
    const name = `${day} ${fileName([title ?? map, authorName].filter(Boolean).join(" - ") || module)} ${id}.${ext}`;
    let url: string;
    try { url = await driveUploadSession(path, name, mime, size); }
    catch { return NextResponse.json({ error: "drive" }, { status: 502 }); }
    const token = seal({ k: kind, m: module, l: livery, map, ev: m ? eventId : null, et: title, day, ai: authorId, an: authorName, cap: clean(b.caption, 300),
      f: admin && b.featured === true, adm: admin, w: num(b.width), h: num(b.height), size, id, by: s.id, exp: Date.now() + 6 * 3600e3, ...(u ? { rep: u.id } : {}) });
    return NextResponse.json({ url, token }, { headers: NO_STORE });
  }

  if (b.op === "done") {
    const p = typeof b.token === "string" ? unseal(b.token, s.id) : null;
    const driveId = typeof b.drive === "string" && /^[\w-]{20,80}$/.test(b.drive) ? b.drive : "";
    if (!p || !driveId) return NextResponse.json({ error: "token" }, { status: 400 });
    const store = await import("@/lib/db/media-uploads");
    try {
      if (p.rep) {
        const u = await store.getUpload(p.rep);
        if (!u) return NextResponse.json({ error: "upload" }, { status: 404 });
        await store.replaceUpload(p.rep, p.id, { drive_id: driveId, width: p.w, height: p.h, bytes: p.size });
        await driveTrash(u.drive_id).catch(() => false);
        revalidateTag(MEDIA_TAG);
        await (await import("@/lib/audit")).audit(s, { section: "media", action: "media-replace", target: `${u.kind === "livery" ? `livrea ${u.module} · ${u.livery}` : `foto ${u.module}`}`, targetId: p.id, details: `sostituisce ${p.rep} (${Math.round(p.size / 1e3)} KB)` });
        return NextResponse.json({ ok: true, id: p.id, src: fullUrl(`/api/media/${p.id}`) });
      }
      await store.addUpload(p.id, { drive_id: driveId, kind: p.k, module: p.m, livery: p.l, map: p.map, event_id: p.ev, event_title: p.et, shot_on: p.day,
        author_id: p.ai, author_name: p.an, source: p.adm ? "admin" : "debrief", by_id: s.id, by_name: s.name, width: p.w, height: p.h, bytes: p.size });
      if (p.cap || p.f) {
        const { writeCaption } = await import("@/lib/db/captions");
        const { allPhotos } = await import("@/lib/media-view");
        await writeCaption(`/api/media/${p.id}`, { caption: p.cap, featured: p.f }, s.name, p.k === "photo" ? [...(await allPhotos()).map((x) => x.src), `/api/media/${p.id}`] : []);
      }
      revalidateTag(MEDIA_TAG);
      if (p.adm) await (await import("@/lib/audit")).audit(s, { section: "media", action: "media-upload", target: `${p.k === "livery" ? `livrea ${p.m} · ${p.l}` : `foto ${p.m}`}${p.an ? ` di ${p.an}` : ""}`, targetId: p.id, details: p.cap });
      return NextResponse.json({ ok: true, id: p.id, src: fullUrl(`/api/media/${p.id}`) });
    } catch {
      // The file is on Drive but not listed: take it back so nothing is left half-done.
      await driveTrash(driveId).catch(() => false);
      return NextResponse.json({ error: "source" }, { status: 502 });
    }
  }
  return NextResponse.json({ error: "bad request" }, { status: 400 });
}
