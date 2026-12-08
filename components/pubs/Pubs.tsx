"use client";
// Pubblicazioni (Tommy 8/12/2026): manuals and documents of the squadron, from Hangar ›
// Pubblicazioni on Drive. On top the Word manuals (the JATF Operations Manual first), read
// paragraph by paragraph; below, every folder as a section that opens, subfolders inside.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { viewOf } from "@/lib/hangar";
import type { HangarFile } from "@/lib/ftp";

export const PX = {
  it: { title: "Pubblicazioni", lead: "Manuali, procedure e documenti della squadriglia.", off: "Le Pubblicazioni hanno bisogno del Drive e del database del sito.", err: "Non riesco a leggere le Pubblicazioni: riprova tra poco.", none: "Ancora niente qui: le pubblicazioni arrivano dalla cartella Hangar › Pubblicazioni del Drive.",
    open: "Apri", rev: "Revisione", released: "Uscita", read: "Hai letto {n} paragrafi su {t}", files: "file", other: "Altri file", front: "Frontespizio",
    doc: "Documento", docT: "Titolo", code: "Codice", uploaded: "Caricato", pdf: "Scarica il PDF completo", word: "Scarica il Word", revs: "Revisioni", hl: "Evidenzia le modifiche dell'ultima versione",
    who: "Chi l'ha letto", of: "{n} su {t} Aggressor", prev: "←", next: "→", contents: "In questa parte", newTab: "Nuova scheda", download: "Scarica", close: "Chiudi", back: "Pubblicazioni", gone: "Questa pagina non c'è più: forse è cambiata con una nuova revisione." },
  en: { title: "Publications", lead: "The squadron's manuals, procedures and documents.", off: "Publications need the site's Drive and database.", err: "Couldn't read the Publications: try again shortly.", none: "Nothing here yet: publications come from the Hangar › Pubblicazioni folder on Drive.",
    open: "Open", rev: "Revision", released: "Released", read: "You read {n} of {t} paragraphs", files: "files", other: "Other files", front: "Front matter",
    doc: "Document", docT: "Title", code: "Code", uploaded: "Uploaded", pdf: "Download the full PDF", word: "Download the Word file", revs: "Revisions", hl: "Highlight the changes of the latest version",
    who: "Who read it", of: "{n} of {t} Aggressors", prev: "←", next: "→", contents: "In this part", newTab: "New tab", download: "Download", close: "Close", back: "Publications", gone: "This page is gone: maybe it changed with a new revision." },
};
type Lx = (typeof PX)["it"];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
const size = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
export const fileUrl = (id: string, inline = false) => `/api/zone/files/download?src=drive&path=${encodeURIComponent(id)}${inline ? "&inline=1" : ""}`;

export type PubFile = HangarFile & { cadets: boolean; word: boolean };
export type PubBook = { key: string; driveId: string; title: string; code: string; rev: string; date: string; dir: string; name: string; receipts: boolean; cadets: boolean; parts: { sid: string; title: string }[]; first: string | null; pages: number; read: number };
export type PubIndex = { folder: { id: string; url: string } | null; books: PubBook[]; files: PubFile[]; dirs: { path: string; cadets: boolean }[]; manage: boolean; staff: boolean; write: boolean };

export function usePubIndex(): [PubIndex | null | "off" | "err", () => void] {
  const [d, setD] = useState<PubIndex | null | "off" | "err">(null);
  const load = useCallback(() => {
    fetch("/api/zone/pubs", { cache: "no-store" }).then(async (r) => setD(r.status === 503 ? "off" : r.ok ? await r.json() : "err")).catch(() => setD("err"));
  }, []);
  useEffect(load, [load]);
  return [d, load];
}

/** A file: pictures and PDFs open in the viewer, the rest downloads. */
export function FileLink({ f, onView }: { f: HangarFile; onView: (f: HangarFile) => void }) {
  if (f.url) return <a href={f.url} target="_blank" rel="noopener noreferrer"><b>{f.name}</b> ↗</a>;
  if (viewOf(f.name)) return <a href={fileUrl(f.path, true)} onClick={(e) => { e.preventDefault(); onView(f); }}><b>{f.name}</b></a>;
  return <a href={fileUrl(f.path)} download><b>{f.name}</b></a>;
}

export function Viewer({ f, L, onClose }: { f: HangarFile; L: Lx; onClose: () => void }) {
  useEffect(() => { const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", esc); return () => window.removeEventListener("keydown", esc); }, [onClose]);
  return (
    <div className="opmodal" role="dialog" aria-modal aria-label={f.name} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="opmodal-box wide viewer">
        <div className="vh"><b>{f.name}</b><span className="wrow"><a className="btn s o" href={fileUrl(f.path, true)} target="_blank" rel="noopener noreferrer">{L.newTab} ↗</a><a className="btn s o" href={fileUrl(f.path)} download>{L.download}</a><button type="button" className="x" onClick={onClose} aria-label={L.close}>×</button></span></div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {viewOf(f.name) === "image" ? <img src={fileUrl(f.path, true)} alt={f.name} /> : <iframe src={fileUrl(f.path, true)} title={f.name} />}
      </div>
    </div>
  );
}

// ---------- the section ----------
export function PubsIndex({ lang }: { lang: string }) {
  const L = PX[lang === "en" ? "en" : "it"];
  const [d] = usePubIndex();
  const [view, setView] = useState<HangarFile | null>(null);
  const base = `/${lang}/zona/pubblicazioni`;
  if (d === null) return <p className="meta">…</p>;
  if (d === "off" || d === "err") return <p className="meta">{d === "off" ? L.off : L.err}</p>;
  const tops = [...new Set(d.dirs.map((x) => x.path.split("/")[0]))];
  const loose = d.files.filter((f) => !f.dir);
  if (!d.books.length && !d.files.length) return <p className="meta">{L.none}</p>;
  return (
    <div className="pubs">
      {d.books.map((b) => (
        <div key={b.key} className="pbook">
          <div className="pbh">
            <span className="pcode">{b.code || "DOC"}</span>
            <div className="pbt"><h3 className="disp">{b.title}</h3><p className="meta">{[b.rev && `${L.rev} ${b.rev}`, b.date && `${L.released} ${b.date}`].filter(Boolean).join(" · ")}</p></div>
            {b.first && <Link className="btn s" href={`${base}/${b.key}/${b.first}`}>{L.open}</Link>}
          </div>
          {b.parts.length > 0 && <div className="pparts">{b.parts.map((p) => <Link key={p.sid} href={`${base}/${b.key}/${p.sid}`}>{p.sid === "front" ? L.front : p.title}</Link>)}</div>}
          {b.receipts && b.pages > 0 && <div className="pread"><span className="meta">{fill(L.read, { n: b.read, t: b.pages })}</span><div className="pbar"><i style={{ width: `${(b.read / b.pages) * 100}%` }} /></div></div>}
        </div>
      ))}
      {tops.map((t) => <Folder key={t} path={t} d={d} L={L} onView={setView} />)}
      {loose.length > 0 && <details className="psec" open><summary>{L.other} <small className="meta">{loose.length} {L.files}</small></summary><Files list={loose} onView={setView} lang={lang} /></details>}
      {view && <Viewer f={view} L={L} onClose={() => setView(null)} />}
    </div>
  );
}

function Folder({ path, d, L, onView }: { path: string; d: PubIndex; L: Lx; onView: (f: HangarFile) => void }) {
  const name = path.split("/").pop()!;
  const subs = d.dirs.map((x) => x.path).filter((p) => p.startsWith(`${path}/`) && !p.slice(path.length + 1).includes("/"));
  const here = d.files.filter((f) => f.dir === path);
  const count = d.files.filter((f) => f.dir === path || f.dir.startsWith(`${path}/`)).length;
  if (!count) return null;
  return (
    <details className={path.includes("/") ? "psec sub" : "psec"} open={!path.includes("/")}>
      <summary>{name} <small className="meta">{count} {L.files}</small></summary>
      {subs.map((s) => <Folder key={s} path={s} d={d} L={L} onView={onView} />)}
      {here.length > 0 && <Files list={here} onView={onView} lang="" />}
    </details>
  );
}

function Files({ list, onView, lang }: { list: HangarFile[]; onView: (f: HangarFile) => void; lang: string }) {
  const day = (s?: string) => (s && !isNaN(Date.parse(s)) ? new Date(s).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric" }) : "");
  return <ul className="hlist">{list.map((f) => <li key={f.path}><FileLink f={f} onView={onView} /><span /><span className="meta">{f.url ? "" : size(f.size)}</span><span className="meta">{day(f.date)}</span></li>)}</ul>;
}

// ---------- reading a manual ----------
type TocItem = { sid: string; depth: number; parent: string | null; title: string };
type BookData = { key: string; driveId: string; meta: { title?: string; code?: string; rev?: string; date?: string; file?: string; pdf?: string; revs?: { rev: string; date: string; note: string; by?: string; at?: string }[] }; receipts: boolean; toc: TocItem[]; read: string[]; uploaded?: { by: string | null; at: string } };
type Page = { sid: string; title: string; hash: string; html: string; readers: { total: number; list: { id: string; name: string; avatar: string | null; at: string | null }[] } | null };
const HL = "527-pubs-hl";

export function PubReader({ lang, bookKey, sid }: { lang: string; bookKey: string; sid?: string }) {
  const L = PX[lang === "en" ? "en" : "it"];
  const router = useRouter();
  const base = `/${lang}/zona/pubblicazioni`;
  const [book, setBook] = useState<BookData | null | "err">(null);
  const [page, setPage] = useState<Page | null | "gone">(null);
  const [hl, setHl] = useState(true);
  const [tip, setTip] = useState<string | null>(null);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { try { setHl(localStorage.getItem(HL) !== "0"); } catch { /* */ } }, []);
  useEffect(() => {
    fetch(`/api/zone/pubs?book=${encodeURIComponent(bookKey)}`, { cache: "no-store" }).then(async (r) => setBook(r.ok ? await r.json() : "err")).catch(() => setBook("err"));
  }, [bookKey]);
  const cur = sid ?? (book && book !== "err" ? book.toc[0]?.sid : undefined);
  useEffect(() => {
    if (!cur) return;
    setPage(null);
    fetch(`/api/zone/pubs?book=${encodeURIComponent(bookKey)}&s=${encodeURIComponent(cur)}`, { cache: "no-store" }).then(async (r) => setPage(r.ok ? await r.json() : "gone")).catch(() => setPage("gone"));
  }, [bookKey, cur]);
  // Read receipts: a page counts as read after a few seconds on it.
  useEffect(() => {
    if (!book || book === "err" || !book.receipts || !page || page === "gone" || book.read.includes(page.sid)) return;
    const t = setTimeout(() => {
      fetch("/api/zone/pubs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "read", key: book.key, sid: page.sid }) })
        .then((r) => r.ok && setBook((b) => (b && b !== "err" ? { ...b, read: [...b.read, page.sid] } : b))).catch(() => {});
    }, 4000);
    return () => clearTimeout(t);
  }, [book, page]);
  // After the page arrives: to the anchor of a link, else to the top.
  useEffect(() => {
    if (!page || page === "gone") return;
    const h = decodeURIComponent(window.location.hash.slice(1));
    const el = h ? document.getElementById(h) : null;
    if (el) el.scrollIntoView({ block: "start" }); else window.scrollTo(0, 0);
  }, [page]);
  const byId = useMemo(() => new Map(book && book !== "err" ? book.toc.map((t) => [t.sid, t]) : []), [book]);
  if (book === "err") return <p className="meta">{L.err}</p>;
  if (!book) return <p className="meta">…</p>;
  const toc = book.toc;
  const i = toc.findIndex((t) => t.sid === cur);
  const here = byId.get(cur ?? "");
  const chain: TocItem[] = [];
  for (let x = here; x; x = x.parent ? byId.get(x.parent) : undefined) chain.unshift(x);
  const openSids = new Set(chain.map((c) => c.sid));
  const kids = (p: string | null) => toc.filter((t) => t.parent === p);
  const name = (t: TocItem) => (t.sid === "front" ? L.front : t.title);
  const go = (s: string, hash = "") => router.push(`${base}/${book.key}/${s}${hash}`);
  const onClick = (e: React.MouseEvent) => {
    const a = (e.target as Element).closest("a[data-s]");
    if (!a) return;
    e.preventDefault();
    const s = a.getAttribute("data-s")!, h = a.getAttribute("href") ?? "";
    if (s === cur) document.getElementById(h.slice(1))?.scrollIntoView({ block: "start", behavior: "smooth" }); else go(s, h);
  };
  const toggle = () => { setHl(!hl); try { localStorage.setItem(HL, hl ? "0" : "1"); } catch { /* */ } };
  const m = book.meta;
  const empty = page && page !== "gone" && !page.html.replace(/<a id="[^"]*"><\/a>/g, "").trim();
  const readers = page && page !== "gone" ? page.readers : null;
  const done = readers ? readers.list.filter((r) => r.at).length : 0;
  const tree = (p: string | null) => (
    <ul>{kids(p).map((t) => (
      <li key={t.sid} className={`d${t.depth}${t.sid === cur ? " on" : ""}${book.read.includes(t.sid) ? " done" : ""}`}>
        <Link href={`${base}/${book.key}/${t.sid}`}>{name(t)}</Link>
        {openSids.has(t.sid) && kids(t.sid).length > 0 && tree(t.sid)}
      </li>
    ))}</ul>
  );
  return (
    <div className="preader">
      <p className="pcrumbs"><Link href={base}>{L.back}</Link> › <Link href={`${base}/${book.key}/${toc[0]?.sid ?? ""}`}>{m.title}</Link>{chain.slice(0, -1).map((c) => <span key={c.sid}> › <Link href={`${base}/${book.key}/${c.sid}`}>{name(c)}</Link></span>)}</p>
      <div className="pgrid">
        <aside className="ptree">{tree(null)}</aside>
        <main className={`pbody${hl ? " hlchg" : ""}`}>
          <h1 className="disp ptitle">{here ? name(here) : ""}</h1>
          {page === "gone" ? <p className="meta">{L.gone}</p> : !page ? <p className="meta">…</p> : <>
            <div ref={body} className="phtml" onClick={onClick} dangerouslySetInnerHTML={{ __html: page.html }} />
            {empty && kids(page.sid).length > 0 && <div className="pkids"><p className="k">{L.contents}</p><ul>{kids(page.sid).map((k) => <li key={k.sid}><Link href={`${base}/${book.key}/${k.sid}`}>{name(k)}</Link></li>)}</ul></div>}
          </>}
          <div className="ppager">
            {i > 0 ? <Link href={`${base}/${book.key}/${toc[i - 1].sid}`}>← {name(toc[i - 1])}</Link> : <span />}
            {i >= 0 && i < toc.length - 1 ? <Link href={`${base}/${book.key}/${toc[i + 1].sid}`}>{name(toc[i + 1])} →</Link> : <span />}
          </div>
        </main>
        <aside className="pside">
          <div className="zcard"><h4>{L.doc}</h4>
            <div className="kv"><span className="meta">{L.docT}</span><b>{m.title}</b></div>
            {m.code && <div className="kv"><span className="meta">{L.code}</span><span>{m.code}</span></div>}
            {m.rev && <div className="kv"><span className="meta">{L.rev}</span><b>{m.rev}</b></div>}
            {m.date && <div className="kv"><span className="meta">{L.released}</span><span>{m.date}</span></div>}
            {book.uploaded && <div className="kv"><span className="meta">{L.uploaded}</span><span>{new Date(book.uploaded.at).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric" })}{book.uploaded.by ? `, ${book.uploaded.by}` : ""}</span></div>}
            <p className="pdl">{m.pdf ? <a className="btn s" href={fileUrl(m.pdf)} download>{L.pdf}</a> : <a className="btn s o" href={fileUrl(book.driveId)} download>{L.word}</a>}</p>
          </div>
          <div className="zcard"><h4>{L.revs}</h4>
            {!!m.revs?.length && <div className="prevs">{m.revs.map((r) => <div key={r.rev}><b>{r.rev}</b><span className="meta">{r.date}</span><span>{r.note}</span></div>)}</div>}
            <label className="ptog"><span><b>{L.hl}</b></span><input type="checkbox" className="pswitch" checked={hl} onChange={toggle} /></label>
          </div>
          {readers && <div className="zcard"><h4>{L.who}</h4>
            <div className="prd"><span>{fill(L.of, { n: done, t: readers.total })}</span><b>{readers.total ? Math.round((done / readers.total) * 100) : 0}%</b></div>
            <div className="pbar"><i style={{ width: `${readers.total ? (done / readers.total) * 100 : 0}%` }} /></div>
            <div className="pfaces">{readers.list.map((r) => (
              <button type="button" key={r.id} className={`pface${r.at ? "" : " no"}`} title={r.name} aria-label={r.name} onClick={() => setTip(tip === r.id ? null : r.id)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r.avatar ? <img src={r.avatar} alt="" /> : <span>{r.name[0]}</span>}
                {tip === r.id && <span className="ptip">{r.name}</span>}
              </button>
            ))}</div>
          </div>}
        </aside>
      </div>
    </div>
  );
}
