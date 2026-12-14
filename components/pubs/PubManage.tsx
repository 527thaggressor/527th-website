"use client";
// Hangar › "Gestisci pubblicazioni" (Tommy 8/12/2026): officers, warrants and instructors.
// The sections are the folders of Hangar › Pubblicazioni on Drive (that folder is not in the
// Hangar's file browser). Any file can be uploaded into a section, as if dropped on Drive;
// Word files also become manuals split into paragraphs. Per file: read receipts (manuals),
// visible to cadets, new revision; whole folders can be opened to cadets too.
// 14/12/2026 (Tommy, preview gestisci-pubblicazioni-v1): a tree like Google Drive. Sections and
// folders open and close (the .fold style), each with + Cartella, Carica qui and its cadets
// switch; rows keep fixed columns that fit the page, with Nuova revisione, Condividi and a ⋯ menu
// (Rinomina, Sposta in…, Elimina; Titolo e codice and Ridividi for manuals). Open folders are
// remembered on this device.
import { DropPick } from "@/components/DropPick";
import { ShareButton, shareUrl, copyText } from "@/components/ShareLink";
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePubIndex, FileLink, Viewer, PX, type PubIndex, type PubBook, type PubFile } from "./Pubs";
import type { HangarFile } from "@/lib/ftp";

const MX = {
  it: { lead: "Officer, warrant e instructor. Le sezioni sono le cartelle di Hangar › Pubblicazioni sul Drive.", drive: "Apri sul Drive", up: "Carica in Pubblicazioni", upAt: "Carica in {d}", newRev: "Nuova revisione", newRevOf: "Nuova revisione di «{n}»",
    sec: "Sezione", newSec: "+ Nuova sezione…", secName: "Nome della nuova sezione (o Sezione/Sottosezione)", file: "File", any: "Qualsiasi file: PDF, Word, Excel, immagini… I Word diventano manuali divisi in paragrafi.",
    title: "Titolo", rev: "Revisione", date: "Data di uscita", note: "Cosa cambia", auto: "Se li lasci vuoti li leggo dalla tabella delle revisioni del documento.", send: "Carica", cancel: "Annulla", sending: "Caricamento… {p}%", convert: "Divido il Word in paragrafi…",
    done: "Caricato ✓", fail: "Caricamento non riuscito: riprova.", failConv: "File caricato, ma non sono riuscito a dividerlo in paragrafi.", driveOff: "Per caricare serve il collegamento del sito al Drive del 527 (lo script dei debrief).",
    pub: "Pubblicazione", revCol: "Revisione", receipts: "Ricevute", cadets: "Cadetti", receiptsT: "Ricevute di lettura", cadetsT: "Visibile ai cadetti", book: "Word, diviso in paragrafi", split: "Dividi in paragrafi", names: "Titolo e codice", redo: "Ridividi dal Word", code: "Codice", save: "Salva", del: "Elimina", delSure: "Spostarlo nel cestino del Drive?", yes: "Sì, elimina",
    none: "La cartella Hangar › Pubblicazioni non c'è ancora: crea la prima sezione e la faccio io.", create: "Crea", empty: "Cartella vuota.", err: "Non riuscito: riprova.", big: "Troppo grande: massimo 100 MB (mod e livree vanno sull'FTP).",
    newSection: "+ Nuova sezione", addDir: "+ Cartella", upHere: "Carica qui", dirName: "Nome della cartella", inside: "dentro {d}", topLevel: "nuova sezione", mkdir: "Crea cartella", share: "Condividi", copyLink: "Copia il link",
    rename: "Rinomina", move: "Sposta in…", moveTo: "Sposta in", moveBtn: "Sposta", rmdir: "Elimina cartella", rmdirSure: "Eliminare la cartella vuota «{n}»?", notEmpty: "La cartella non è vuota: sposta o elimina prima quello che c'è dentro.", menu: "Altre azioni",
    scriptOld: "Per rinominare, spostare ed eliminare cartelle serve la versione nuova dello script del Drive (Codice.gs del 14/12): incollala in Apps Script e pubblica una nuova versione.", root: "Pubblicazioni", loose: "Senza sezione", search: "Cerca file e cartelle…", noHits: "Niente trovato.", details: "Dettagli", size: "Dimensione", modified: "Modificato", by: "Caricato da", dropHere: "Rilascia per caricarlo in {d}" },
  en: { lead: "Officers, warrants and instructors. The sections are the folders of Hangar › Pubblicazioni on Drive.", drive: "Open on Drive", up: "Upload to Publications", upAt: "Upload to {d}", newRev: "New revision", newRevOf: "New revision of “{n}”",
    sec: "Section", newSec: "+ New section…", secName: "Name of the new section (or Section/Subsection)", file: "File", any: "Any file: PDF, Word, Excel, pictures… Word files become manuals split into paragraphs.",
    title: "Title", rev: "Revision", date: "Release date", note: "What changes", auto: "Leave them empty and I read them from the document's revision table.", send: "Upload", cancel: "Cancel", sending: "Uploading… {p}%", convert: "Splitting the Word file into paragraphs…",
    done: "Uploaded ✓", fail: "Upload failed: try again.", failConv: "File uploaded, but I couldn't split it into paragraphs.", driveOff: "Uploading needs the site's link to the 527 Drive (the debrief script).",
    pub: "Publication", revCol: "Revision", receipts: "Receipts", cadets: "Cadets", receiptsT: "Read receipts", cadetsT: "Visible to cadets", book: "Word, split into paragraphs", split: "Split into paragraphs", names: "Title and code", redo: "Split again from Word", code: "Code", save: "Save", del: "Delete", delSure: "Move it to the Drive bin?", yes: "Yes, delete",
    none: "The Hangar › Pubblicazioni folder isn't there yet: create the first section and I'll make it.", create: "Create", empty: "Empty folder.", err: "Didn't work: try again.", big: "Too big: 100 MB at most (mods and liveries go on the FTP).",
    newSection: "+ New section", addDir: "+ Folder", upHere: "Upload here", dirName: "Folder name", inside: "inside {d}", topLevel: "new section", mkdir: "Create folder", share: "Share", copyLink: "Copy the link",
    rename: "Rename", move: "Move to…", moveTo: "Move to", moveBtn: "Move", rmdir: "Delete folder", rmdirSure: "Delete the empty folder “{n}”?", notEmpty: "The folder isn't empty: move or delete what's inside first.", menu: "More actions",
    scriptOld: "Renaming, moving and deleting folders need the new version of the Drive script (Codice.gs of 14/12): paste it in Apps Script and deploy a new version.", root: "Publications", loose: "No section", search: "Search files and folders…", noHits: "Nothing found.", details: "Details", size: "Size", modified: "Modified", by: "Uploaded by", dropHere: "Drop to upload it to {d}" },
};
type Mx = (typeof MX)["it"];
const CHUNK = 3.5 * 1024 * 1024;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
const OPEN_KEY = "527th.pubs.open";

type Node = { name: string; path: string; dirs: Node[]; books: PubBook[]; files: PubFile[] };
/** The folders as a tree, with their manuals and files (lib/gdrive listPubs gives flat paths). */
function tree(d: PubIndex): { tops: Node[]; loose: { books: PubBook[]; files: PubFile[] } } {
  const all = new Map<string, Node>();
  const node = (path: string): Node => {
    let n = all.get(path);
    if (!n) { n = { name: path.split("/").pop()!, path, dirs: [], books: [], files: [] }; all.set(path, n); }
    return n;
  };
  const paths = [...new Set([...d.dirs.map((x) => x.path), ...d.books.map((b) => b.dir), ...d.files.map((f) => f.dir)].filter(Boolean))];
  for (const p of paths) { const parts = p.split("/"); for (let i = 1; i <= parts.length; i++) node(parts.slice(0, i).join("/")); }
  const tops: Node[] = [];
  for (const n of [...all.values()].sort((a, b) => a.path.localeCompare(b.path))) {
    const up = n.path.split("/").slice(0, -1).join("/");
    if (up) all.get(up)!.dirs.push(n); else tops.push(n);
  }
  const loose = { books: [] as PubBook[], files: [] as PubFile[] };
  for (const b of d.books) (b.dir ? node(b.dir).books : loose.books).push(b);
  for (const f of d.files) (f.dir ? node(f.dir).files : loose.files).push(f);
  return { tops, loose };
}
const isEmpty = (n: Node) => !n.dirs.length && !n.books.length && !n.files.length;
/** Search (like Drive): only what matches, with the folders around it; a folder whose name matches keeps everything inside. */
function filterTree(n: Node, q: string): Node | null {
  if (n.name.toLowerCase().includes(q)) return n;
  const dirs = n.dirs.map((x) => filterTree(x, q)).filter((x): x is Node => !!x);
  const books = n.books.filter((b) => `${b.title} ${b.name} ${b.code}`.toLowerCase().includes(q));
  const files = n.files.filter((f) => f.name.toLowerCase().includes(q));
  return dirs.length || books.length || files.length ? { ...n, dirs, books, files } : null;
}
const sizeOf = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

type Edit = { kind: "rename" | "move"; key: string; id: string; dir?: string; old: string; value: string } | { kind: "names"; key: string; title: string; code: string } | { kind: "mkdir"; at: string; value: string } | { kind: "del"; key: string; id: string; name: string; dir?: string } | { kind: "info"; key: string; lines: [string, string][] };

export function PubManage({ lang }: { lang: string }) {
  const M = MX[lang === "en" ? "en" : "it"], L = PX[lang === "en" ? "en" : "it"];
  const [d, reload] = usePubIndex();
  const [form, setForm] = useState<{ replace?: { id: string; name: string; dir: string }; at?: string; file?: File; n: number } | null>(null);
  const [view, setView] = useState<HangarFile | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [menu, setMenu] = useState<string | null>(null);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [over, setOver] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  // Open folders are remembered on this device (Drive does the same).
  useEffect(() => { try { setOpen(new Set(JSON.parse(localStorage.getItem(OPEN_KEY) ?? "[]") as string[])); } catch { /* none */ } }, []);
  const toggle = (path: string, on: boolean) => setOpen((o) => {
    if (o.has(path) === on) return o;
    const n = new Set(o); if (on) n.add(path); else n.delete(path);
    try { localStorage.setItem(OPEN_KEY, JSON.stringify([...n])); } catch { /* full */ }
    return n;
  });
  // A ⋯ menu closes with a click anywhere else or Esc.
  useEffect(() => {
    if (!menu) return;
    const off = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest?.(".ptmenu,.ptdots")) setMenu(null); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    document.addEventListener("mousedown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); };
  }, [menu]);
  useEffect(() => { if (form) formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [form]);
  const t = useMemo(() => (d && typeof d === "object" ? tree(d) : null), [d]);
  const ql = q.trim().toLowerCase();
  const shown = useMemo(() => (t && ql ? t.tops.map((n) => filterTree(n, ql)).filter((x): x is Node => !!x) : t?.tops ?? []), [t, ql]);
  if (d === null) return <p className="meta">…</p>;
  if (d === "off" || d === "err") return <p className="meta">{d === "off" ? L.off : L.err}</p>;

  const post = async (body: Record<string, unknown>) => {
    const r = await fetch("/api/zone/pubs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (r?.ok) return "";
    const j = (await r?.json().catch(() => null)) as { error?: string } | null;
    return j?.error === "script-old" ? M.scriptOld : j?.error === "not-empty" ? M.notEmpty : M.err;
  };
  const act = async (k: string, body: Record<string, unknown>) => { setBusy(k); setNote(""); setMenu(null); const e = await post(body); if (e) setNote(e); setBusy(null); reload(); return !e; };
  const sw = (k: string, on: boolean, body: Record<string, unknown>, label: string) => (
    <input type="checkbox" className="pswitch" checked={on} disabled={busy === k} onChange={(e) => act(k, { ...body, on: e.target.checked })} aria-label={label} title={label} />
  );
  const dirOn = (path: string) => !!d.dirs.find((x) => x.path === path)?.cadets;
  const allDirs = d.dirs.map((x) => x.path);
  const day = (x?: string) => (x && !isNaN(Date.parse(x)) ? new Date(x).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
  const upload = (at: string) => { setEdit(null); setForm({ at, n: Date.now() }); toggle(at, true); };

  // ⋯ menu: the items shown only on phones repeat the row's buttons (hidden there).
  const Menu = ({ k, children }: { k: string; children: ReactNode }) => (
    <>
      <button type="button" className={`ptdots${menu === k ? " on" : ""}`} aria-label={M.menu} aria-expanded={menu === k} onClick={(e) => { e.preventDefault(); setMenu(menu === k ? null : k); }}>⋯</button>
      {menu === k && <div className="ptmenu" role="menu">{children}</div>}
    </>
  );
  const mi = (label: string, go: () => void, cls = "") => <button type="button" role="menuitem" className={cls} onClick={(e) => { e.preventDefault(); setMenu(null); go(); }}>{label}</button>;

  // The line under a row (or a folder) to rename it, move it, title and code, or confirm a delete.
  const editRow = (k: string, depth: number) => {
    if (!edit || ("key" in edit ? edit.key !== k : true)) return null;
    const pad = { "--d": depth } as React.CSSProperties;
    if (edit.kind === "rename") return (
      <form className="ptedit" style={pad} onSubmit={(e) => { e.preventDefault(); const x = edit; setEdit(null); if (x.value.trim() && x.value.trim() !== x.old) act(`n${k}`, { op: "rename", id: x.id, name: x.value.trim(), dir: x.dir, old: x.old }); }}>
        <span className="meta">{M.rename}</span><input autoFocus value={edit.value} maxLength={150} onChange={(e) => setEdit({ ...edit, value: e.target.value })} />
        <button type="submit" className="btn s">{M.save}</button><button type="button" className="btn s o" onClick={() => setEdit(null)}>{M.cancel}</button>
      </form>
    );
    if (edit.kind === "move") {
      const opts = allDirs.filter((p) => !(edit.dir && (p === edit.dir || p.startsWith(`${edit.dir}/`))));
      return (
        <form className="ptedit" style={pad} onSubmit={(e) => { e.preventDefault(); const x = edit; setEdit(null); if (x.value) act(`m${k}`, { op: "move", id: x.id, to: x.value, dir: x.dir, old: x.old }).then((ok) => ok && toggle(x.value, true)); }}>
          <span className="meta">{M.moveTo}</span>
          <select autoFocus value={edit.value} onChange={(e) => setEdit({ ...edit, value: e.target.value })}>{opts.map((p) => <option key={p} value={p}>{p.replace(/\//g, " › ")}</option>)}</select>
          <button type="submit" className="btn s">{M.moveBtn}</button><button type="button" className="btn s o" onClick={() => setEdit(null)}>{M.cancel}</button>
        </form>
      );
    }
    if (edit.kind === "names") return (
      <form className="ptedit" style={pad} onSubmit={(e) => { e.preventDefault(); const n = edit; setEdit(null); act(`t${k}`, { op: "names", key: n.key, title: n.title, code: n.code }); }}>
        <label>{M.title}<input value={edit.title} maxLength={200} required onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></label>
        <label>{M.code}<input className="short" value={edit.code} maxLength={40} onChange={(e) => setEdit({ ...edit, code: e.target.value })} /></label>
        <button type="submit" className="btn s">{M.save}</button><button type="button" className="btn s o" onClick={() => setEdit(null)}>{M.cancel}</button>
      </form>
    );
    if (edit.kind === "info") return (
      <div className="ptedit ptinfo" style={pad}>
        {edit.lines.map(([a, b]) => <span key={a}><span className="meta">{a}</span> {b}</span>)}
        <button type="button" className="btn s o" onClick={() => setEdit(null)}>{L.close}</button>
      </div>
    );
    if (edit.kind === "del") return (
      <div className="ptedit warnrow" style={pad}>
        <span className="warn">{edit.dir ? fill(M.rmdirSure, { n: edit.name }) : `${edit.name}: ${M.delSure}`}</span>
        <button type="button" className="btn s danger" onClick={() => { const x = edit; setEdit(null); act(`d${k}`, x.dir ? { op: "rmdir", id: x.id, dir: x.dir } : { op: "trash", id: x.id, name: x.name }); }}>{M.yes}</button>
        <button type="button" className="btn s o" onClick={() => setEdit(null)}>{M.cancel}</button>
      </div>
    );
    return null;
  };
  const mkdirRow = (at: string, depth: number) => edit?.kind === "mkdir" && edit.at === at && (
    <form className="ptnew" style={{ "--d": depth } as React.CSSProperties} onSubmit={(e) => { e.preventDefault(); const x = edit; const name = x.value.trim(); if (!name) return; setEdit(null); act(`k${at}`, { op: "mkdir", path: [at, name].filter(Boolean).join("/") }).then((ok) => { if (ok) { if (at) toggle(at, true); toggle([at, name].filter(Boolean).join("/"), true); } }); }}>
      <span aria-hidden>📁</span><input autoFocus value={edit.value} placeholder={M.dirName} maxLength={120} onChange={(e) => setEdit({ ...edit, value: e.target.value })} />
      <span className="meta">{at ? fill(M.inside, { d: at.replace(/\//g, " › ") }) : M.topLevel}</span>
      <button type="submit" className="btn s" disabled={!edit.value.trim()}>{M.mkdir}</button><button type="button" className="btn s o" onClick={() => setEdit(null)}>{M.cancel}</button>
    </form>
  );

  const bookRow = (b: PubBook, depth: number) => {
    const k = `b${b.key}`;
    const link = `${typeof window === "undefined" ? "" : window.location.origin}/${lang}/zona/pubblicazioni/${b.key}`;
    return (
      <Fragment key={k}>
        <div className="ptrow" style={{ "--d": depth } as React.CSSProperties} onContextMenu={(e) => { e.preventDefault(); setMenu(k); }}>
          <div className="ptn"><span className="pti" aria-hidden>📘</span><a href={`/${lang}/zona/pubblicazioni/${b.key}`}><b>{b.title}</b></a><span className="ptag">{M.book}</span></div>
          <div className="ptr">{[b.rev, b.date].filter(Boolean).join(" · ") || "—"}</div>
          <div className="ptc">{sw(`r${b.key}`, b.receipts, { op: "flag", id: b.driveId, kind: "book", flag: "receipts" }, M.receiptsT)}</div>
          <div className="ptc">{sw(`c${b.key}`, b.cadets, { op: "flag", id: b.driveId, kind: "book", flag: "cadets" }, M.cadetsT)}</div>
          <div className="pta">
            <button type="button" className="ptb ptnr" onClick={() => setForm({ replace: { id: b.driveId, name: b.name, dir: b.dir }, n: Date.now() })}>{M.newRev}</button>
            <ShareButton lang={lang} className="ptb ptsh" plain url={link} />
            <Menu k={k}>
              {mi(M.newRev, () => setForm({ replace: { id: b.driveId, name: b.name, dir: b.dir }, n: Date.now() }), "mo ptmnr")}
              {mi(M.copyLink, () => { void copyText(link); }, "mo ptmsh")}
              {mi(M.details, () => setEdit({ kind: "info", key: k, lines: [[M.revCol, [b.rev, b.date].filter(Boolean).join(" · ") || "—"], [M.file, b.name], [M.sec, b.dir.replace(/\//g, " › ")]] }))}
              {mi(M.names, () => setEdit({ kind: "names", key: k, title: b.title, code: b.code }))}
              {mi(busy === `i${b.driveId}` ? "…" : M.redo, () => act(`i${b.driveId}`, { op: "import", id: b.driveId, name: b.name, dir: b.dir }))}
              {mi(M.rename, () => setEdit({ kind: "rename", key: k, id: b.driveId, old: b.name, value: b.name }))}
              {mi(M.move, () => setEdit({ kind: "move", key: k, id: b.driveId, old: b.name, value: b.dir }))}
              {d.staff && <><hr />{mi(M.del, () => setEdit({ kind: "del", key: k, id: b.driveId, name: b.name }), "red")}</>}
            </Menu>
          </div>
        </div>
        {editRow(k, depth)}
      </Fragment>
    );
  };
  const fileRow = (f: PubFile, depth: number) => {
    const k = `f${f.path}`;
    return (
      <Fragment key={k}>
        <div className="ptrow" style={{ "--d": depth } as React.CSSProperties} onContextMenu={(e) => { e.preventDefault(); setMenu(k); }}>
          <div className="ptn"><span className="pti" aria-hidden>📄</span><FileLink f={f} onView={setView} /></div>
          <div className="ptr">—</div>
          <div className="ptc">—</div>
          <div className="ptc">{sw(`c${f.path}`, f.cadets, { op: "flag", id: f.path, kind: "file", flag: "cadets" }, M.cadetsT)}</div>
          <div className="pta">
            {f.word && <button type="button" className="ptb psplit" disabled={busy === `i${f.path}`} onClick={() => act(`i${f.path}`, { op: "import", id: f.path, name: f.name, dir: f.dir })}>{busy === `i${f.path}` ? "…" : M.split}</button>}
            <button type="button" className="ptb ptnr" onClick={() => setForm({ replace: { id: f.path, name: f.name, dir: f.dir }, n: Date.now() })}>{M.newRev}</button>
            <ShareButton lang={lang} className="ptb ptsh" plain src="drive" path={f.path} url={f.url} />
            <Menu k={k}>
              {f.word && mi(M.split, () => act(`i${f.path}`, { op: "import", id: f.path, name: f.name, dir: f.dir }), "mo")}
              {mi(M.newRev, () => setForm({ replace: { id: f.path, name: f.name, dir: f.dir }, n: Date.now() }), "mo ptmnr")}
              {mi(M.copyLink, () => { void copyText(f.url ?? shareUrl("drive", f.path)); }, "mo ptmsh")}
              {mi(M.details, () => setEdit({ kind: "info", key: k, lines: [[M.size, f.url ? "—" : sizeOf(f.size)], [M.modified, day(f.date)], [M.sec, f.dir.replace(/\//g, " › ")]] }))}
              {mi(M.rename, () => setEdit({ kind: "rename", key: k, id: f.path, old: f.name, value: f.name }))}
              {mi(M.move, () => setEdit({ kind: "move", key: k, id: f.path, old: f.name, value: f.dir }))}
              {d.staff && <><hr />{mi(M.del, () => setEdit({ kind: "del", key: k, id: f.path, name: f.name }), "red")}</>}
            </Menu>
          </div>
        </div>
        {editRow(k, depth)}
      </Fragment>
    );
  };
  const folder = (n: Node, depth: number): ReactNode => {
    const k = `d${n.path}`, id = d.dirIds?.[n.path];
    const items = n.books.length + n.files.length;
    return (
      <details key={k} className={`fold pf${depth ? "" : " top"}${over === n.path ? " over" : ""}`} style={{ "--d": depth } as React.CSSProperties} open={!!ql || open.has(n.path)}
        onToggle={(e) => { if (!ql) toggle(n.path, (e.currentTarget as HTMLDetailsElement).open); }}
        // Files dragged from the computer onto a folder are uploaded there (like Drive).
        onDragOver={(e) => { if (!d.write || !e.dataTransfer.types.includes("Files")) return; e.preventDefault(); e.stopPropagation(); setOver(n.path); }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as globalThis.Node | null)) setOver((o) => (o === n.path ? null : o)); }}
        onDrop={(e) => { if (!d.write || !e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); setOver(null); setEdit(null); setForm({ at: n.path, file: e.dataTransfer.files[0], n: Date.now() }); toggle(n.path, true); }}>
        <summary onContextMenu={(e) => { e.preventDefault(); setMenu(k); }} data-drop={over === n.path ? fill(M.dropHere, { d: n.name }) : undefined}>
          <span className="ptfn"><span aria-hidden>📁</span> {n.name}{!n.dirs.length && items > 0 && <span className="fold-n">{items}</span>}</span>
          <span className="ptfa">
            <button type="button" className="ptb" onClick={(e) => { e.preventDefault(); setForm(null); setEdit({ kind: "mkdir", at: n.path, value: "" }); toggle(n.path, true); }}>{M.addDir}</button>
            <button type="button" className="ptb" disabled={!d.write} onClick={(e) => { e.preventDefault(); upload(n.path); }}>{M.upHere}</button>
          </span>
          <span className="ptc">{sw(`c${k}`, dirOn(n.path), { op: "flag", id: `dir:${n.path}`, kind: "dir", flag: "cadets" }, `${M.cadetsT}: ${n.name}`)}</span>
          <span className="pta">
            <Menu k={k}>
              {mi(M.addDir, () => { setEdit({ kind: "mkdir", at: n.path, value: "" }); toggle(n.path, true); }, "mo")}
              {d.write && mi(M.upHere, () => upload(n.path), "mo")}
              {id && mi(M.rename, () => setEdit({ kind: "rename", key: k, id, dir: n.path, old: n.name, value: n.name }))}
              {id && allDirs.length > 1 && mi(M.move, () => setEdit({ kind: "move", key: k, id, dir: n.path, old: n.name, value: allDirs.find((p) => p !== n.path && !p.startsWith(`${n.path}/`)) ?? "" }))}
              {id && isEmpty(n) && <><hr />{mi(M.rmdir, () => setEdit({ kind: "del", key: k, id, name: n.name, dir: n.path }), "red")}</>}
            </Menu>
          </span>
        </summary>
        <div className="pfin">
          {editRow(k, depth + 1)}
          {mkdirRow(n.path, depth + 1)}
          {form?.at === n.path && <div ref={formRef} className="ptup" style={{ "--d": depth + 1 } as React.CSSProperties}><Upload lang={lang} key={form.n} M={M} d={d} at={n.path} first={form.file} onClose={() => setForm(null)} onDone={reload} /></div>}
          {n.dirs.map((x) => folder(x, depth + 1))}
          {n.books.map((b) => bookRow(b, depth + 1))}
          {n.files.map((f) => fileRow(f, depth + 1))}
          {isEmpty(n) && !(edit?.kind === "mkdir" && edit.at === n.path) && form?.at !== n.path && <p className="meta ptempty" style={{ "--d": depth + 1 } as React.CSSProperties}>{M.empty}</p>}
        </div>
      </details>
    );
  };

  return (
    <div className="pman">
      <div className="htool">
        <p className="meta">{M.lead}</p>
        {d.folder && <a className="btn s o" href={d.folder.url} target="_blank" rel="noopener noreferrer">{M.drive} ↗</a>}
        {d.folder && <button type="button" className="btn s o" onClick={() => { setForm(null); setEdit({ kind: "mkdir", at: "", value: "" }); }}>{M.newSection}</button>}
        <button type="button" className="btn s" onClick={() => setForm(form && !form.at && !form.replace ? null : { n: Date.now() })} disabled={!d.write} title={d.write ? undefined : M.driveOff}>{M.up}</button>
      </div>
      {d.folder && <input className="hsearch ptsearch" type="search" placeholder={M.search} value={q} onChange={(e) => setQ(e.target.value)} />}
      {!d.write && <p className="meta">{M.driveOff}</p>}
      {form && !form.at && <div ref={formRef}><Upload lang={lang} key={form.n} M={M} d={d} replace={form.replace} onClose={() => setForm(null)} onDone={reload} /></div>}
      {note && <p className="warn">{note}</p>}
      {!d.folder ? <NewSection M={M} onDone={reload} /> : (
        <div className="pgtree">
          <div className="pthead"><span>{M.pub}</span><span>{M.revCol}</span><span className="c">{M.receipts}</span><span className="c">{M.cadets}</span><span /></div>
          {mkdirRow("", 0)}
          {shown.map((n) => folder(n, 0))}
          {ql && !shown.length && <p className="meta">{M.noHits}</p>}
          {!ql && (t!.loose.books.length > 0 || t!.loose.files.length > 0) && <div className="ptloose"><p className="meta">{M.loose}</p>{t!.loose.books.map((b) => bookRow(b, 0))}{t!.loose.files.map((f) => fileRow(f, 0))}</div>}
        </div>
      )}
      {view && <Viewer f={view} L={L} onClose={() => setView(null)} />}
    </div>
  );
}

function NewSection({ M, onDone }: { M: Mx; onDone: () => void }) {
  const [v, setV] = useState("");
  const [st, setSt] = useState<"" | "busy" | "err">("");
  const go = async () => {
    setSt("busy");
    const r = await fetch("/api/zone/pubs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "mkdir", path: v }) }).catch(() => null);
    if (r?.ok) { setV(""); setSt(""); onDone(); } else setSt("err");
  };
  return <div className="zcard"><p className="meta">{M.none}</p><p className="wrow"><input value={v} onChange={(e) => setV(e.target.value)} placeholder={M.secName} /><button type="button" className="btn s" disabled={!v.trim() || st === "busy"} onClick={go}>{M.create}</button></p>{st === "err" && <p className="warn">{M.err}</p>}</div>;
}

function Upload({ M, lang, d, replace, at, first, onClose, onDone }: { M: Mx; lang: string; d: PubIndex; replace?: { id: string; name: string; dir: string }; at?: string; first?: File; onClose: () => void; onDone: () => void }) {
  const [dir, setDir] = useState(replace?.dir ?? at ?? d.dirs[0]?.path ?? "");
  const [nd, setNd] = useState<string | null>(d.dirs.length ? null : "");
  const [file, setFile] = useState<File | null>(first ?? null);
  const [f, setF] = useState({ title: "", rev: "", date: "", note: "" });
  const [st, setSt] = useState<{ s: "" | "up" | "conv" | "ok" | "err" | "conv-err" | "big"; p: number }>({ s: "", p: 0 });
  const stop = useRef(false);
  const word = !!file && /\.docx$/i.test(file.name);
  const where = replace?.dir ?? (nd !== null ? nd.trim() : dir);
  const send = async () => {
    if (!file || !where) return;
    if (file.size > 100 * 1024 * 1024) return setSt({ s: "big", p: 0 });
    const u = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const parts = Math.max(1, Math.ceil(file.size / CHUNK));
    stop.current = false;
    for (let n = 0; n < parts; n++) {
      if (stop.current) return setSt({ s: "", p: 0 });
      const last = n === parts - 1;
      const q = new URLSearchParams({ u, n: String(n), ...(last ? { last: "1", name: file.name, dir: where, mime: file.type, ...(replace ? { replace: replace.id } : {}), ...f } : {}) });
      setSt({ s: last && word ? "conv" : "up", p: Math.round((n / parts) * 100) });
      const r = await fetch(`/api/zone/pubs/upload?${q}`, { method: "POST", body: file.slice(n * CHUNK, (n + 1) * CHUNK) }).catch(() => null);
      if (!r?.ok) return setSt({ s: "err", p: 0 });
      if (last) { const j = await r.json().catch(() => ({})); setSt({ s: j.error === "convert" ? "conv-err" : "ok", p: 100 }); onDone(); }
    }
  };
  const working = st.s === "up" || st.s === "conv";
  return (
    <div className="zcard pupl">
      <h4>{replace ? fill(M.newRevOf, { n: replace.name }) : at ? fill(M.upAt, { d: at.replace(/\//g, " › ") }) : M.up}</h4>
      {!replace && !at && <label>{M.sec}
        {nd === null
          ? <select value={dir} onChange={(e) => (e.target.value === "+" ? setNd("") : setDir(e.target.value))}>{d.dirs.map((x) => <option key={x.path} value={x.path}>{x.path.replace(/\//g, " / ")}</option>)}<option value="+">{M.newSec}</option></select>
          : <input autoFocus value={nd} onChange={(e) => setNd(e.target.value)} placeholder={M.secName} />}
      </label>}
      <div className="flab">{M.file}<DropPick lang={lang} label={lang === "en" ? "Choose a file" : "Scegli il file"} hint={file ? <>✓ <b>{file.name}</b></> : M.any} onFiles={(fs) => setFile(fs[0] ?? null)} /></div>
      {word && <div className="pupw">
        <label>{M.title}<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
        <label>{M.rev}<input value={f.rev} onChange={(e) => setF({ ...f, rev: e.target.value })} /></label>
        <label>{M.date}<input value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} placeholder="29/04/2025" /></label>
        <label className="wide">{M.note}<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
        <small className="meta wide">{M.auto}</small>
      </div>}
      <p className="wrow">
        <button type="button" className="btn s" disabled={!file || !where || working} onClick={send}>{M.send}</button>
        <button type="button" className="btn s o" onClick={() => { stop.current = true; onClose(); }}>{M.cancel}</button>
        <span className="meta">{st.s === "up" ? fill(M.sending, { p: st.p }) : st.s === "conv" ? M.convert : st.s === "ok" ? M.done : ""}</span>
        {(st.s === "err" || st.s === "conv-err" || st.s === "big") && <span className="warn">{st.s === "err" ? M.fail : st.s === "big" ? M.big : M.failConv}</span>}
      </p>
    </div>
  );
}
