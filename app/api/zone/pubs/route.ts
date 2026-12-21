import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { driveReady } from "@/lib/gdrive";
import { driveWriteReady } from "@/lib/drive-write";
import { READERS, canPublish, canDeletePub, cadetSees as seesCadet, dirKey, dirChain, hiddenIn, isWord, pairedPdf } from "@/lib/pubs";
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
  const cls = (id: string) => !!flags.get(id)?.meta.classified;
  // CLASSIFIED is only a label (Tommy 14/12/2026): the cadets switch decides, as for any file.
  const cadetSees = seesCadet;
  const cadet = s.level === "cadet";
  // Hidden (Tommy 14/12/2026): the publishers still see it, marked; nobody else does.
  const hid = (id: string) => !!flags.get(id)?.meta.hidden;
  const gone = (id: string, dir: string) => !w.manage && hiddenIn(id, dir, hid);

  // GET ?notams=1 (&live=1)  the NOTAM (Tommy 14/12/2026): all of them for Pubblicazioni, only the
  // ones in force for the Ops desk. A cadet sees those whose files he may open. "unread": reading is
  // mandatory and I haven't read the changed paragraphs (or, for a new manual, all of it) yet.
  if (q.get("notams")) {
    const { listNotams, liveFor } = await import("@/lib/notam");
    const { list } = await listNotams();
    const dirOf = new Map(rows.map((r) => [r.driveId, r.meta.dir ?? ""]));
    let shown = q.get("live") ? liveFor(list) : list;
    if (cadet) shown = shown.filter((x) => x.files.every((f) => cadetSees(f.id, dirOf.get(f.id) ?? "", on)));
    shown = shown.filter((x) => !x.files.length || x.files.some((f) => !gone(f.id, dirOf.get(f.id) ?? "")));
    const unread = async (x: (typeof shown)[number]) => {
      if (!x.must || x.cancelled) return false;
      for (const f of x.files) {
        const b = f.key ? rows.find((r) => r.key === f.key && r.receipts) : null;
        if (!b) continue;
        const [toc, mine, chg] = await Promise.all([store.toc(b.key), store.reads(b.key), store.changedSids(b.key)]);
        const need = chg.length && f.kind === "rev" ? chg : toc.map((t) => t.sid);
        const hash = new Map(toc.map((t) => [t.sid, t.hash]));
        const ok = new Set(mine.filter((r) => r.discord_id === s.id && hash.get(r.sid) === r.hash).map((r) => r.sid));
        if (need.some((sid) => !ok.has(sid))) return true;
      }
      return false;
    };
    const out = await Promise.all(shown.slice(0, 300).map(async (x) => ({
      ref: x.ref, sec: x.sec, at: x.at, temp: x.temp, must: x.must, tag: x.tag, notes: x.notes, by: x.by, cancelled: x.cancelled ?? null,
      files: x.files.map((f) => ({ id: f.id, name: f.name, kind: f.kind, classified: cls(f.id), rev: f.rev ?? "", changes: f.changes ?? "", key: f.key ?? null, sid: f.sid ?? null, ext: f.ext ?? "" })),
      unread: await unread(x),
    })));
    return NextResponse.json({ notams: out }, { headers: NO_STORE });
  }

  // GET ?q=words  pages of the manuals that hold them, with a bit of text around the first hit.
  const words = (q.get("q") ?? "").trim().slice(0, 80);
  if (words) {
    if (words.length < 2) return NextResponse.json({ hits: [] }, { headers: NO_STORE });
    const books = rows.filter((r) => r.kind === "book" && (!cadet || cadetSees(r.driveId, r.meta.dir ?? "", on)) && !gone(r.driveId, r.meta.dir ?? ""));
    const name = new Map(books.map((b) => [b.key, b.meta.title ?? ""]));
    const lw = words.toLowerCase();
    const hits = (await store.search(books.map((b) => b.key), words)).map((r) => {
      const text = r.html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
      const i = text.toLowerCase().indexOf(lw);
      const bit = i < 0 ? text.slice(0, 160) : `${i > 60 ? "…" : ""}${text.slice(Math.max(0, i - 60), i + lw.length + 100)}…`;
      return { key: r.pub_key, sid: r.sid, title: r.title, book: name.get(r.pub_key) ?? "", bit, classified: !!books.find((b) => b.key === r.pub_key)?.meta.classified };
    });
    return NextResponse.json({ hits }, { headers: NO_STORE });
  }

  const bookKey = q.get("book");
  if (bookKey) {
    const b = rows.find((r) => r.key === bookKey && r.kind === "book");
    if (!b || (cadet && !cadetSees(b.driveId, b.meta.dir ?? "", on)) || gone(b.driveId, b.meta.dir ?? "")) return bad("not found", 404);
    // &find=words (&mode=all|phrase|near &whole=1 &case=1 &fmt=b|i|h|table|a &in=sid): the search inside
    // the manual (Tommy 14/12/2026, card «Cerca nel manuale»). Hits by page, in the manual's order, each
    // with its part; in the text the n-th hit (k) is the n-th the browser marks; -1 = in the title.
    const find = (q.get("find") ?? "").trim().slice(0, 120);
    if (find) {
      const { htmlSegs, findIn, around, optsFrom, terms } = await import("@/lib/pubs-find");
      const o = optsFrom(q);
      const secs = await store.sections(b.key);
      const by = new Map(secs.map((x) => [x.sid, x]));
      const top = (x: (typeof secs)[number]) => { let t = x; for (let i = 0; t.parent && by.get(t.parent) && i < 20; i++) t = by.get(t.parent)!; return t; };
      const inside = q.get("in");
      const under = (x: (typeof secs)[number]) => { for (let t: (typeof secs)[number] | undefined = x, i = 0; t && i < 20; t = t.parent ? by.get(t.parent) : undefined, i++) if (t.sid === inside) return true; return false; };
      const out = [];
      let total = 0;
      for (const x of secs) {
        if (inside && !under(x)) continue;
        const segs = htmlSegs(x.html);
        const text = segs.map((g) => g.t).join("");
        const rs = findIn(segs, find, o);
        const tseg = [{ t: x.title, f: 4 }];
        const inTitle = o.fmt === "any" || o.fmt === "h" ? findIn(tseg, find, o.mode === "all" && terms(find).length > 1 ? { ...o, mode: "near" } : o).length > 0 : false;
        if (!rs.length && !inTitle) continue;
        const n = rs.length + (inTitle ? 1 : 0);
        total += n;
        const p = top(x);
        out.push({ sid: x.sid, title: x.title, part: p.sid === x.sid ? "" : p.title, n, title_hit: inTitle,
          hits: rs.slice(0, 25).map((r, k) => ({ k, ...around(text, r, 45, 70) })) });
        if (out.length >= 300) break;
      }
      return NextResponse.json({ total, pages: out }, { headers: NO_STORE });
    }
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
  if (!tree) return NextResponse.json({ folder: null, books: [], files: [], dirs: [], dirIds: {}, manage: w.manage, staff: w.staff, write: driveWriteReady(), notam: null }, { headers: NO_STORE });
  const visible = (id: string, dir: string) => (!cadet || cadetSees(id, dir, on)) && !gone(id, dir);
  const ids = new Set(tree.files.map((f) => f.path));
  const books = rows.filter((r) => r.kind === "book" && ids.has(r.driveId));
  const bookIds = new Set(books.map((b) => b.driveId));
  // Pages of each manual (the parts on its card) and how many I read.
  const bookData = await Promise.all(books.filter((b) => visible(b.driveId, tree.files.find((f) => f.path === b.driveId)?.dir ?? "")).map(async (b) => {
    const toc = await store.toc(b.key);
    const mine = b.receipts ? (await store.reads(b.key)).filter((r) => r.discord_id === s.id) : [];
    const hash = new Map(toc.map((t) => [t.sid, t.hash]));
    const f = tree.files.find((x) => x.path === b.driveId)!;
    return { key: b.key, driveId: b.driveId, at: b.meta.upAt ?? b.at, title: b.meta.title ?? f.name, code: b.meta.code ?? "", rev: b.meta.rev ?? "", date: b.meta.date ?? "", dir: f.dir, name: f.name, receipts: b.receipts, cadets: b.cadets, classified: !!b.meta.classified, hidden: !!b.meta.hidden,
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
  const files = tree.files.filter((f) => !bookIds.has(f.path) && !paired.has(f.path) && visible(f.path, f.dir)).map((f) => ({ ...f, cadets: on(f.path), classified: cls(f.path), hidden: hid(f.path), word: isWord(f.name) }));
  const dirs = tree.dirs.filter((d) => w.manage || !dirChain(d).some((x) => hid(dirKey(x)))).filter((d) => !cadet || files.some((f) => f.dir === d || f.dir.startsWith(`${d}/`)) || bookData.some((b) => b.dir === d || b.dir.startsWith(`${d}/`)))
    .map((d) => ({ path: d, cadets: on(dirKey(d)), hidden: hid(dirKey(d)) }));
  // Scarica cartella (Tommy 17/12/2026): the button opens the folder on Drive, whose ZIP holds all of
  // it. So the folder's id goes out only when I see everything inside: no hidden file or folder (for
  // whoever is not a publisher), and for a cadet nothing that is not switched on for cadets.
  const inside = (d: string, x: string) => x === d || x.startsWith(`${d}/`);
  const whole = (d: string) => tree.files.every((f) => !inside(d, f.dir) || visible(f.path, f.dir))
    && tree.dirs.every((x) => !inside(d, x) || (!gone(dirKey(x), x) && (!cadet || dirChain(x).some((c) => on(dirKey(c))) || tree.files.some((f) => inside(x, f.dir)))));
  const zip: Record<string, string> = {};
  for (const d of dirs) if (tree.dirIds[d.path] && whole(d.path)) zip[d.path] = tree.dirIds[d.path];
  // For the publishers: the NOTAM number that comes next, the channel, the NOTAM of each file (Gestisci).
  let notam = null;
  if (w.manage) {
    const { listNotams, pubChannel } = await import("@/lib/notam");
    const [{ list, next }, ch] = await Promise.all([listNotams().catch(() => ({ list: [], next: "" })), pubChannel().catch(() => null)]);
    const byFile: Record<string, { ref: string; temp: boolean; cancelled: string | null }[]> = {};
    for (const x of list) for (const f of x.files) (byFile[f.id] ??= []).push({ ref: x.ref, temp: x.temp, cancelled: x.cancelled ?? null });
    notam = { next, ch, byFile };
  }
  return NextResponse.json({ folder: { id: tree.id, url: `https://drive.google.com/drive/folders/${tree.id}` }, books: bookData, files, dirs, dirIds: w.manage ? tree.dirIds : {}, zip, manage: w.manage, staff: w.staff, write: driveWriteReady(), notam }, { headers: NO_STORE });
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
// POST { op: "notam", files, dir, temp, must, tag, notes }  announce files with a NOTAM (publishers; 14/12/2026)
// POST { op: "notam-cancel", ref }               withdraw a NOTAM with a NOTAMC (publishers)
// POST { op: "notam-edit", ref, notes, temp, must, changes: { [fileId]: text } }  correct a NOTAM sent (publishers; 18/12/2026)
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
    const flag = b.flag === "receipts" ? "receipts" : b.flag === "cadets" ? "cadets" : b.flag === "classified" ? "classified" : b.flag === "hidden" ? "hidden" : null;
    const kind = b.kind === "dir" ? "dir" : b.kind === "book" ? "book" : "file";
    const id = str("id", 400);
    if (!flag || !id) return bad("flag");
    if (flag === "classified") {
      if (kind === "dir") return bad("flag");
      await store.setClassified(id, kind, !!b.on, s.name);
      await audit(s, { section: "pubblicazioni", action: "pub-classified", target: `${str("name") || id} · ${b.on ? "CLASSIFIED" : "—"}`, targetId: id });
      return NextResponse.json({ ok: true });
    }
    if (flag === "hidden") {
      await store.setMetaFlag(id, kind, "hidden", !!b.on, s.name);
      await audit(s, { section: "pubblicazioni", action: "pub-hidden", target: `${str("name") || id.replace(/^dir:/, "")} · ${b.on ? "nascosto" : "visibile"}`, targetId: id });
      return NextResponse.json({ ok: true });
    }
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
    const { fileGone } = await import("@/lib/notam");
    for (const ref of await fileGone(id, s.name, s.id)) await audit(s, { section: "pubblicazioni", action: "notam-cancel", target: `${ref} · file eliminato`, targetId: ref });
    return NextResponse.json({ ok: true });
  }
  // NOTAM (Tommy 14/12/2026, preview annuncio-pubblicazioni-v8). files: [{ id, name, replaced?, changes? }].
  // The site fills the number, the section (A), date and time (B), the names (title and revision of
  // a manual, no extension) and, for a manual, the first changed paragraph for the button.
  if (b.op === "notam") {
    const { bare, opensOnSite } = await import("@/lib/notam-text");
    const { sendNotam } = await import("@/lib/notam");
    const list = Array.isArray(b.files) ? (b.files as Record<string, unknown>[]).slice(0, 30) : [];
    const rows = await store.allPubs();
    const files = [];
    for (const f of list) {
      const id = typeof f.id === "string" && /^[\w-]+$/.test(f.id) ? f.id : "";
      if (!id) continue;
      const name = typeof f.name === "string" ? f.name.slice(0, 150) : "";
      const replaced = f.replaced === true;
      let changes = typeof f.changes === "string" ? f.changes.replace(/[\x00-\x09\x0b-\x1f]/g, " ").trim().slice(0, 600) : "";
      const book = rows.find((r) => r.driveId === id && r.kind === "book");
      let sid: string | undefined;
      if (book) {
        // What changes: as typed, else the last line of the manual's own list of revisions.
        if (replaced && !changes) changes = book.meta.revs?.[book.meta.revs.length - 1]?.note ?? "";
        sid = replaced ? (await store.changedSids(book.key))[0] : (await store.toc(book.key))[0]?.sid;
        if (b.must === true && !book.receipts) await store.setFlag(id, "book", "receipts", true, s.name);
      }
      files.push({ id, name: book?.meta.title || bare(name), kind: (replaced ? "rev" : opensOnSite(name) ? "pub" : "file") as "rev" | "pub" | "file",
        ...(book?.meta.rev ? { rev: book.meta.rev } : {}), ...(changes ? { changes } : {}), ...(book ? { key: book.key } : {}), ...(sid ? { sid } : {}),
        ...(/\.([a-z0-9]{1,5})$/i.test(name) ? { ext: name.split(".").pop()!.toLowerCase() } : {}) });
    }
    if (!files.length) return bad("files");
    const tag = b.tag === "agg" || b.tag === "cad" ? b.tag : "none";
    // CLASSIFIED: one classified file makes the whole NOTAM classified ("//// CLASSIFIED ////").
    const classified = files.some((f) => rows.find((r) => r.driveId === f.id)?.meta.classified);
    const r = await sendNotam({ classified, sec: str("dir").split("/")[0] || "Pubblicazioni", temp: b.temp === true, must: b.must === true, tag, notes: str("notes", 600), files, by: s.name }, s.id);
    await audit(s, { section: "pubblicazioni", action: "notam-send", target: `${r.ref} · ${files.map((f) => f.name).join(", ")}`.slice(0, 300), targetId: r.ref });
    return NextResponse.json({ ok: true, ...r });
  }
  if (b.op === "notam-cancel") {
    const { cancelNotam } = await import("@/lib/notam");
    const ref = str("ref", 20);
    const c = await cancelNotam(ref, s.name, s.id);
    if (!c) return bad("not found", 404);
    await audit(s, { section: "pubblicazioni", action: "notam-cancel", target: `${ref} → ${c}`, targetId: ref });
    return NextResponse.json({ ok: true, ref: c });
  }
  // Modifica NOTAM (Tommy 18/12/2026, preview modifica-notam-v1): notes, what changes in each
  // replaced file, temporary and mandatory reading; the Registro keeps what was there before.
  if (b.op === "notam-edit") {
    const { editNotam } = await import("@/lib/notam");
    const ref = str("ref", 20);
    const rows = await store.allPubs();
    const changes: Record<string, string> = {};
    const raw = b.changes && typeof b.changes === "object" ? (b.changes as Record<string, unknown>) : {};
    for (const [id, v] of Object.entries(raw).slice(0, 30)) {
      if (!/^[\w-]+$/.test(id) || typeof v !== "string") continue;
      let c = v.replace(/[\x00-\x09\x0b-\x1f]/g, " ").trim().slice(0, 600);
      // As when it was sent: a replaced manual left empty takes the last line of its revision list.
      const book = rows.find((r) => r.driveId === id && r.kind === "book");
      if (!c && book) c = book.meta.revs?.[book.meta.revs.length - 1]?.note ?? "";
      changes[id] = c;
    }
    const r = await editNotam(ref, { notes: str("notes", 600), temp: b.temp === true, must: b.must === true, changes });
    if (!r) return bad("not found", 404);
    if (r.after.must) for (const f of r.after.files) {
      const book = rows.find((x) => x.driveId === f.id && x.kind === "book");
      if (book && !book.receipts) await store.setFlag(f.id, "book", "receipts", true, s.name);
    }
    const yes = (v: boolean) => (v ? "sì" : "no");
    const q = (v?: string) => (v ? `«${v}»` : "—");
    const was: string[] = [], now: string[] = [];
    const diff = (k: string, a: string, z: string) => { if (a !== z) { was.push(`${k}: ${a}`); now.push(`${k}: ${z}`); } };
    diff("Note", q(r.before.notes), q(r.after.notes));
    diff("Temporaneo", yes(r.before.temp), yes(r.after.temp));
    diff("Lettura obbligatoria", yes(r.before.must), yes(r.after.must));
    for (const f of r.after.files) diff(`Modifiche ${f.name}`, q(r.before.files.find((x) => x.id === f.id)?.changes), q(f.changes));
    await audit(s, { section: "pubblicazioni", action: "notam-edit", target: ref, targetId: ref, before: was.join(" · ") || null, after: now.join(" · ") || null });
    return NextResponse.json({ ok: true, posted: r.posted });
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
