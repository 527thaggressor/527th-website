import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { driveReady } from "@/lib/gdrive";
import { driveWriteReady } from "@/lib/drive-write";
import { READERS, canPublish, canDeletePub, cadetSees, dirKey, isWord, pairedPdf } from "@/lib/pubs";
import { importBook } from "@/lib/pubs-import";
import { withImages } from "@/lib/pubs-convert";
import type { PubRow } from "@/lib/db/pubs";
import type { Session } from "@/lib/session";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const NO_STORE = { "Cache-Control": "private, no-store" };
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function who(s: Session) {
  const { pilots } = await import("@/lib/data");
  const all = await pilots().catch(() => []);
  const me = all.find((p) => p.discordId === s.id);
  return { all, manage: canPublish(s.level, me?.qualifications ?? []), staff: canDeletePub(s.level) };
}

/** Switches of the files and folders, by drive id (or "dir:<path>"). */
const flagsOf = (rows: PubRow[]) => new Map(rows.map((r) => [r.driveId, r]));

// Pubblicazioni (Tommy 8/12/2026): Hangar › Pubblicazioni on Drive, shown as its own section.
// GET            the section: manuals (Word, split into pages) on top, then every folder with its files
// GET ?who=1     whether I may publish (the "Gestisci pubblicazioni" tab of the Hangar)
// GET ?q=W       search in the manuals' pages
// GET ?book=K    a manual: data, contents, the pages I read
// GET ?book=K&s=S  one page, and who read it (when read receipts are on)
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !READERS.includes(s.level)) return bad("unauthorized", 401);
  const q = req.nextUrl.searchParams;
  const w = await who(s);
  if (q.get("who")) return NextResponse.json({ manage: w.manage, staff: w.staff }, { headers: NO_STORE });
  if (!dbReady()) return bad("not-configured", 503);
  const store = await import("@/lib/db/pubs");
  const rows = await store.allPubs();
  const flags = flagsOf(rows);
  const on = (id: string) => !!flags.get(id)?.cadets;
  const cadet = s.level === "cadet";

  // GET ?q=words  pages of the manuals that hold them, with a bit of text around the first hit.
  const words = (q.get("q") ?? "").trim().slice(0, 80);
  if (words) {
    if (words.length < 2) return NextResponse.json({ hits: [] }, { headers: NO_STORE });
    const books = rows.filter((r) => r.kind === "book" && (!cadet || cadetSees(r.driveId, r.meta.dir ?? "", on)));
    const name = new Map(books.map((b) => [b.key, b.meta.title ?? ""]));
    const lw = words.toLowerCase();
    const hits = (await store.search(books.map((b) => b.key), words)).map((r) => {
      const text = r.html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
      const i = text.toLowerCase().indexOf(lw);
      const bit = i < 0 ? text.slice(0, 160) : `${i > 60 ? "…" : ""}${text.slice(Math.max(0, i - 60), i + lw.length + 100)}…`;
      return { key: r.pub_key, sid: r.sid, title: r.title, book: name.get(r.pub_key) ?? "", bit };
    });
    return NextResponse.json({ hits }, { headers: NO_STORE });
  }

  const bookKey = q.get("book");
  if (bookKey) {
    const b = rows.find((r) => r.key === bookKey && r.kind === "book");
    if (!b || (cadet && !cadetSees(b.driveId, b.meta.dir ?? "", on))) return bad("not found", 404);
    const sid = q.get("s");
    if (sid) {
      const sec = await store.section(b.key, sid);
      if (!sec) return bad("not found", 404);
      let readers = null;
      if (b.receipts) {
        const rd = new Map((await store.reads(b.key, sid)).filter((r) => r.hash === sec.hash).map((r) => [r.discord_id, r.at]));
        const members = w.all.filter((p) => ["officer", "warrant", "aggressor"].includes(p.level) || rd.has(p.discordId));
        readers = { total: members.filter((p) => p.level !== "cadet").length, list: members.map((p) => ({ id: p.discordId, name: p.callsign, avatar: p.avatar ?? null, at: rd.get(p.discordId) ?? null })) };
      }
      return NextResponse.json({ sid: sec.sid, title: sec.title, hash: sec.hash, html: withImages(sec.html, b.key), readers }, { headers: NO_STORE });
    }
    const { siblingPdf } = await import("@/lib/gdrive");
    const [toc, mine, pdf] = await Promise.all([store.toc(b.key), b.receipts ? store.reads(b.key) : Promise.resolve([]), driveReady() ? siblingPdf(b.driveId, b.meta.code ?? "").catch(() => null) : Promise.resolve(null)]);
    const hash = new Map(toc.map((t) => [t.sid, t.hash]));
    const read = mine.filter((r) => r.discord_id === s.id && hash.get(r.sid) === r.hash).map((r) => r.sid);
    return NextResponse.json({ key: b.key, driveId: b.driveId, meta: { ...b.meta, pdf }, uploaded: { by: b.meta.upBy ?? b.by, at: b.meta.upAt ?? b.at }, receipts: b.receipts, toc: toc.map(({ hash: _h, ...t }) => t), read, manage: w.manage }, { headers: NO_STORE });
  }

  if (!driveReady()) return bad("not-configured", 503);
  const { listPubs } = await import("@/lib/gdrive");
  const tree = await listPubs().catch(() => undefined);
  if (tree === undefined) return bad("source", 502);
  if (!tree) return NextResponse.json({ folder: null, books: [], files: [], dirs: [], dirIds: {}, manage: w.manage, staff: w.staff, write: driveWriteReady() }, { headers: NO_STORE });
  const visible = (id: string, dir: string) => !cadet || cadetSees(id, dir, on);
  const ids = new Set(tree.files.map((f) => f.path));
  const books = rows.filter((r) => r.kind === "book" && ids.has(r.driveId));
  const bookIds = new Set(books.map((b) => b.driveId));
  // Pages of each manual (the parts on its card) and how many I read.
  const bookData = await Promise.all(books.filter((b) => visible(b.driveId, tree.files.find((f) => f.path === b.driveId)?.dir ?? "")).map(async (b) => {
    const toc = await store.toc(b.key);
    const mine = b.receipts ? (await store.reads(b.key)).filter((r) => r.discord_id === s.id) : [];
    const hash = new Map(toc.map((t) => [t.sid, t.hash]));
    const f = tree.files.find((x) => x.path === b.driveId)!;
    return { key: b.key, driveId: b.driveId, title: b.meta.title ?? f.name, code: b.meta.code ?? "", rev: b.meta.rev ?? "", date: b.meta.date ?? "", dir: f.dir, name: f.name, receipts: b.receipts, cadets: b.cadets,
      // Each part with its chapters and how many pages are under it (the columns A/B/C/D).
      parts: toc.filter((t) => t.depth === 0).map((t) => {
        const under = new Set([t.sid]);
        for (const x of toc) if (x.parent && under.has(x.parent)) under.add(x.sid);
        return { sid: t.sid, title: t.title, n: under.size - 1, chapters: toc.filter((x) => x.parent === t.sid).map((x) => ({ sid: x.sid, title: x.title })) };
      }),
      pdf: pairedPdf(tree.files, f.dir, b.meta.code ?? ""), first: toc[0]?.sid ?? null,
      pages: toc.length, read: mine.filter((r) => hash.get(r.sid) === r.hash).length };
  }));
  // The PDF that goes with a manual (lib/pubs.ts pairedPdf) is its download, not a file of its own.
  const paired = new Set(bookData.map((b) => b.pdf).filter(Boolean));
  const files = tree.files.filter((f) => !bookIds.has(f.path) && !paired.has(f.path) && visible(f.path, f.dir)).map((f) => ({ ...f, cadets: on(f.path), word: isWord(f.name) }));
  const dirs = tree.dirs.filter((d) => !cadet || files.some((f) => f.dir === d || f.dir.startsWith(`${d}/`)) || bookData.some((b) => b.dir === d || b.dir.startsWith(`${d}/`)))
    .map((d) => ({ path: d, cadets: on(dirKey(d)) }));
  return NextResponse.json({ folder: { id: tree.id, url: `https://drive.google.com/drive/folders/${tree.id}` }, books: bookData, files, dirs, dirIds: w.manage ? tree.dirIds : {}, manage: w.manage, staff: w.staff, write: driveWriteReady() }, { headers: NO_STORE });
}

// POST { op: "read", key, sid }                 a page read (only when read receipts are on)
// POST { op: "flag", id, kind, flag, on }        a switch (publishers)
// POST { op: "import", id, name, dir }          a Word file already on Drive becomes a manual (publishers)
// POST { op: "names", key, title, code }         title and code of a manual, by hand (publishers)
// POST { op: "mkdir", path }                    a new section (folder) (publishers)
// POST { op: "trash", id }                      a file to the Drive bin (officers and warrants)
// POST { op: "rename", id, name, dir? }          a file, or the folder <dir>, gets a new name (publishers; 14/12/2026)
// POST { op: "move", id, to, dir? }              a file, or the folder <dir>, goes into the folder <to> (publishers)
// POST { op: "rmdir", id, dir }                  an empty folder to the Drive bin (publishers)
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !READERS.includes(s.level)) return bad("unauthorized", 401);
  if (!dbReady()) return bad("not-configured", 503);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return bad("body");
  const store = await import("@/lib/db/pubs");
  const str = (k: string, n = 300) => (typeof b[k] === "string" ? (b[k] as string).replace(/[\x00-\x1f]/g, " ").trim().slice(0, n) : "");

  if (b.op === "read") {
    const p = (await store.allPubs()).find((r) => r.key === str("key"));
    if (!p?.receipts) return NextResponse.json({ ok: false });
    const sec = await store.section(p.key, str("sid", 80));
    if (!sec) return bad("not found", 404);
    await store.markRead(p.key, sec.sid, s.id, sec.hash);
    return NextResponse.json({ ok: true });
  }
  const w = await who(s);
  if (!w.manage) return bad("forbidden", 403);
  if (b.op === "flag") {
    const flag = b.flag === "receipts" ? "receipts" : b.flag === "cadets" ? "cadets" : null;
    const kind = b.kind === "dir" ? "dir" : b.kind === "book" ? "book" : "file";
    const id = str("id", 400);
    if (!flag || !id) return bad("flag");
    await store.setFlag(id, kind, flag, !!b.on, s.name);
    return NextResponse.json({ ok: true });
  }
  if (b.op === "import") {
    const id = str("id", 100);
    if (!/^[\w-]+$/.test(id) || !isWord(str("name"))) return bad("file");
    const { driveDownload } = await import("@/lib/gdrive");
    const bytes = await driveDownload(id);
    if (!bytes) return bad("drive", 502);
    const key = await importBook({ bytes, driveId: id, name: str("name"), dir: str("dir"), by: s.name });
    return NextResponse.json({ ok: true, key });
  }
  if (b.op === "names") {
    const title = str("title", 200).trim(), code = str("code", 40).trim();
    if (!title) return bad("title");
    if (!(await store.setNames(str("key", 40), title, code, s.name))) return bad("not found", 404);
    return NextResponse.json({ ok: true });
  }
  if (b.op === "mkdir") {
    const path = str("path").split("/").map((x) => x.replace(/[\\:*?"<>|]+/g, "-").trim()).filter(Boolean);
    if (!path.length) return bad("path");
    const { driveFolder } = await import("@/lib/drive-write");
    try { await driveFolder(["Pubblicazioni", ...path]); } catch { return bad("drive", 502); }
    return NextResponse.json({ ok: true });
  }
  if (b.op === "trash") {
    if (!w.staff) return bad("forbidden", 403);
    const id = str("id", 100);
    if (!/^[\w-]+$/.test(id)) return bad("file");
    const { driveTrash } = await import("@/lib/drive-write");
    if (!(await driveTrash(id))) return bad("drive", 502);
    const row = (await store.allPubs()).find((r) => r.driveId === id);
    if (row) await store.dropPub(row.key);
    await audit(s, { section: "pubblicazioni", action: "pub-trash", target: str("name") || id, targetId: id });
    return NextResponse.json({ ok: true });
  }
  // Gestisci pubblicazioni (Tommy 14/12/2026): rename and move files and folders, remove empty
  // folders, all on Drive through the 527 script; the switches kept by folder path follow them.
  if (b.op === "rename" || b.op === "move" || b.op === "rmdir") {
    const id = str("id", 100), dir = str("dir"), seg = (x: string) => x.replace(/[\\/:*?"<>|]+/g, "-").trim();
    if (!/^[\w-]+$/.test(id)) return bad("file");
    const dw = await import("@/lib/drive-write");
    const fail = (r: string) => (r === "script-old" ? bad("script-old", 501) : r === "not-empty" ? bad("not-empty", 409) : bad("drive", 502));
    const up = (p: string) => p.split("/").slice(0, -1).join("/");
    if (b.op === "rmdir") {
      if (!dir) return bad("dir");
      const r = await dw.driveRmdir(id);
      if (r !== "ok") return fail(r);
      await audit(s, { section: "pubblicazioni", action: "pub-rmdir", target: dir, targetId: id });
      return NextResponse.json({ ok: true });
    }
    if (b.op === "rename") {
      const name = seg(str("name", 150));
      if (!name) return bad("name");
      const r = await dw.driveRename(id, name);
      if (r !== "ok") return fail(r);
      if (dir) await store.renameDir(dir, [up(dir), name].filter(Boolean).join("/"));
      else await store.setBookFile(id, { file: name });
      await audit(s, { section: "pubblicazioni", action: "pub-rename", target: `${dir || str("old") || id} → ${name}`, targetId: id });
      return NextResponse.json({ ok: true });
    }
    const to = str("to").split("/").map(seg).filter(Boolean);
    if (!to.length) return bad("to");
    if (dir && (to.join("/") === dir || to.join("/").startsWith(`${dir}/`))) return bad("inside");
    const r = await dw.driveMove(id, ["Pubblicazioni", ...to]);
    if (r !== "ok") return fail(r);
    if (dir) await store.renameDir(dir, [...to, dir.split("/").pop()!].join("/"));
    else await store.setBookFile(id, { dir: to.join("/") });
    await audit(s, { section: "pubblicazioni", action: "pub-move", target: `${dir || str("old") || id} → ${to.join("/")}`, targetId: id });
    return NextResponse.json({ ok: true });
  }
  return bad("op");
}
