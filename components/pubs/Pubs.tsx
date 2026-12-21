"use client";
// Pubblicazioni (Tommy 8/12/2026): manuals and documents of the squadron, from Hangar ›
// Pubblicazioni on Drive. On top the Word manuals (the JATF Operations Manual first), read
// paragraph by paragraph; below, every folder as a section that opens, subfolders inside.
import Link from "next/link";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { viewOf } from "@/lib/hangar";
import type { HangarFile } from "@/lib/ftp";
import { Classified } from "./Classified";
import { AskDownload } from "@/components/AskDownload";
export { Classified };
import { NotamTable } from "./Notams";
import { FindBar, FindCard, FX, flat, markHits, type FindRes, type Pick, type Scope } from "./ManualFind";
import type { FindOpts } from "@/lib/pubs-find";
// Gestisci pubblicazioni opens inside this page (Tommy 21/12/2026); loaded only when asked for.
const PubManage = lazy(() => import("./PubManage").then((m) => ({ default: m.PubManage })));

export const PX = {
  it: { title: "Pubblicazioni", lead: "Manuali, procedure e documenti della squadriglia.", off: "Le Pubblicazioni hanno bisogno del Drive e del database del sito.", err: "Non riesco a leggere le Pubblicazioni: riprova tra poco.", none: "Ancora niente qui: le pubblicazioni arrivano dalla cartella Hangar › Pubblicazioni del Drive.",
    open: "Apri", rev: "Revisione", released: "Uscita", read: "Hai letto {n} paragrafi su {t}", files: "file", other: "Altri file", front: "Frontespizio",
    doc: "Documento", docT: "Titolo", code: "Codice", uploaded: "Caricato", pdf: "Scarica il PDF completo", revs: "Revisioni", hl: "Evidenzia le modifiche dell'ultima versione",
    nuovo: "NUOVO", nuovo1: "1 nuovo", nuovi: "{n} nuovi", who: "Chi l'ha letto", of: "{n} su {t} Aggressor", prev: "←", next: "→", contents: "In questa parte", newTab: "Nuova scheda", download: "Scarica", close: "Chiudi", back: "Pubblicazioni", search: "Cerca in tutte le pubblicazioni… (es. \"case III\", \"tripwire\")", manage: "Gestisci", manageDone: "Fine gestione", manageLead: "Caricare, rinominare e spostare i file, e annunciarli con un NOTAM. «Fine gestione» torna alla consultazione.", noHits: "Niente trovato.", full: "PDF completo", notYet: "non ancora scritta nella rev {r}", chapters: "{c} capitoli · {n} voci", subs: "{n} sottosezioni", sub1: "1 sottosezione", emptyDir: "Ancora niente qui.", hiddenTag: "NASCOSTA", zipTop: "Scarica cartella", zipSub: "Scarica", zipTip: "La cartella si apre su Google Drive. Premere «Scarica tutto» per ricevere tutti i file in un unico ZIP.", gone: "Questa pagina non c'è più: forse è cambiata con una nuova revisione." },
  en: { title: "Publications", lead: "The squadron's manuals, procedures and documents.", off: "Publications need the site's Drive and database.", err: "Couldn't read the Publications: try again shortly.", none: "Nothing here yet: publications come from the Hangar › Pubblicazioni folder on Drive.",
    open: "Open", rev: "Revision", released: "Released", read: "You read {n} of {t} paragraphs", files: "files", other: "Other files", front: "Front matter",
    doc: "Document", docT: "Title", code: "Code", uploaded: "Uploaded", pdf: "Download the full PDF", revs: "Revisions", hl: "Highlight the changes of the latest version",
    nuovo: "NEW", nuovo1: "1 new", nuovi: "{n} new", who: "Who read it", of: "{n} of {t} Aggressors", prev: "←", next: "→", contents: "In this part", newTab: "New tab", download: "Download", close: "Close", back: "Publications", search: "Search all publications… (e.g. \"case III\", \"tripwire\")", manage: "Manage", manageDone: "Done", manageLead: "Upload, rename and move files, and announce them with a NOTAM. «Done» returns to reading.", noHits: "Nothing found.", full: "Full PDF", notYet: "not written yet in rev {r}", chapters: "{c} chapters · {n} entries", subs: "{n} subsections", sub1: "1 subsection", emptyDir: "Nothing here yet.", hiddenTag: "HIDDEN", zipTop: "Download folder", zipSub: "Download", zipTip: "The folder opens on Google Drive. Press «Download all» to get every file in a single ZIP.", gone: "This page is gone: maybe it changed with a new revision." },
};
type Lx = (typeof PX)["it"];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
const size = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
/** NUOVO (Tommy 14/12/2026): uploaded or revised in the last month. */
export const isFresh = (iso?: string) => !!iso && Date.now() - Date.parse(iso) < 31 * 86400_000;
export const fileUrl = (id: string, inline = false) => `/api/zone/files/download?src=drive&path=${encodeURIComponent(id)}${inline ? "&inline=1" : ""}`;

export type PubFile = HangarFile & { cadets: boolean; word: boolean; classified?: boolean; hidden?: boolean };
export type PubBook = { key: string; driveId: string; at?: string; title: string; code: string; rev: string; date: string; dir: string; name: string; receipts: boolean; cadets: boolean; classified?: boolean; hidden?: boolean; parts: { sid: string; title: string; n: number; chapters: { sid: string; title: string }[] }[]; pdf: string | null; first: string | null; pages: number; read: number };
export type PubIndex = { folder: { id: string; url: string } | null; books: PubBook[]; files: PubFile[]; dirs: { path: string; cadets: boolean; hidden?: boolean }[]; dirIds?: Record<string, string>;
  /** Folders I may download whole, path → Drive id (only where I see everything inside). */
  zip?: Record<string, string>; manage: boolean; staff: boolean; write: boolean;
  /** For the publishers: next NOTAM number, the channel, the NOTAM of each file (Tommy 14/12/2026). */
  notam?: { next: string; ch: { id: string; name: string; cadets: boolean } | null; byFile: Record<string, { ref: string; temp: boolean; cancelled: string | null }[]> } | null };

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
  // Not viewable: onView opens the "download it?" popup (the Viewer shows AskDownload).
  return <a href={fileUrl(f.path, !!viewOf(f.name))} onClick={(e) => { e.preventDefault(); onView(f); }}><b>{f.name}</b></a>;
}

/** The viewer; `nav` (the files of a NOTAM): ‹ › and the arrow keys go to the others. */
export function Viewer({ f, L, onClose, nav }: { f: HangarFile & { classified?: boolean }; L: Lx; onClose: () => void; nav?: { list: HangarFile[]; go: (f: HangarFile) => void } }) {
  const i = nav ? nav.list.findIndex((x) => x.path === f.path) : -1;
  const step = useCallback((d: number) => { if (nav && i >= 0 && nav.list[i + d]) nav.go(nav.list[i + d]); }, [nav, i]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); else if (e.key === "ArrowLeft") step(-1); else if (e.key === "ArrowRight") step(1); };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, [onClose, step]);
  if (!viewOf(f.name)) return <AskDownload f={f} href={fileUrl(f.path)} lang={L === PX.en ? "en" : "it"} onClose={onClose} />;
  return (
    <div className="opmodal" role="dialog" aria-modal aria-label={f.name} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="opmodal-box wide viewer">
        <div className="vh"><b>{f.name}{f.classified && <Classified />}</b><span className="wrow">{nav && nav.list.length > 1 && i >= 0 && <span className="vnav"><button type="button" disabled={!i} onClick={() => step(-1)} aria-label={L.prev}>‹</button>{i + 1}/{nav.list.length}<button type="button" disabled={i >= nav.list.length - 1} onClick={() => step(1)} aria-label={L.next}>›</button></span>}<a className="btn s o" href={fileUrl(f.path, true)} target="_blank" rel="noopener noreferrer">{L.newTab} ↗</a><a className="btn s o" href={fileUrl(f.path)} download>{L.download}</a><button type="button" className="x" onClick={onClose} aria-label={L.close}>×</button></span></div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {viewOf(f.name) === "image" ? <img src={fileUrl(f.path, true)} alt={f.name} /> : <iframe src={fileUrl(f.path, true)} title={f.name} />}
      </div>
    </div>
  );
}

// ---------- the section ----------
// As the approved preview (pubblicazioni-v3/v4, 8/12): search on top, the manuals as a big card
// with one column per part (A/B/C/D, a part not written yet is dashed), then the Drive folders
// as sections that open and close, files in a grid of cards, subfolders as rows inside.
type Hit = { key: string; sid: string; title: string; book: string; bit: string; classified?: boolean };

export function PubsIndex({ lang, title, lead }: { lang: string; title: string; lead: string }) {
  const L = PX[lang === "en" ? "en" : "it"];
  const [d] = usePubIndex();
  const [view, setView] = useState<HangarFile | null>(null);
  const [mark, setMark] = useState<{ ids: Set<string>; list: HangarFile[] } | null>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const base = `/${lang}/zona/pubblicazioni`;
  // Gestisci (Tommy 21/12/2026): the management opens here, in place of the list (#gestisci), "Fine gestione" goes back.
  const [managing, setManagingS] = useState(false);
  useEffect(() => { if (location.hash === "#gestisci") setManagingS(true); }, []);
  const setManaging = (v: boolean) => { setManagingS(v); history.replaceState(null, "", v ? "#gestisci" : location.pathname + location.search); window.scrollTo({ top: 0 }); };
  // ?apri=<drive id>: the button of a NOTAM opens that file in the viewer.
  useEffect(() => {
    if (!d || typeof d !== "object") return;
    const id = new URLSearchParams(window.location.search).get("apri");
    const f = id ? d.files.find((x) => x.path === id) : null;
    if (f && viewOf(f.name)) setView(f);
    else if (f) document.getElementById(`pf-${f.path}`)?.scrollIntoView({ block: "center" });
    // ?notam=527/0001/26 (the button of a NOTAM with more files, v10): the section open, the files
    // marked, the first one (alphabetical order) in the viewer with ‹ › for the others.
    const ref = new URLSearchParams(window.location.search).get("notam");
    if (!ref) return;
    fetch("/api/zone/pubs?notams=1", { cache: "no-store" }).then(async (r) => {
      if (!r.ok) return;
      const x = ((await r.json()) as { notams: { ref: string; files: { id: string }[] }[] }).notams.find((n) => n.ref === ref);
      if (!x) return;
      const ids = new Set(x.files.map((f) => f.id));
      const list = d.files.filter((f) => ids.has(f.path)).sort((a, b) => a.name.localeCompare(b.name, "it", { numeric: true }));
      setMark({ ids, list: list.filter((f) => viewOf(f.name)) });
      const first = list.find((f) => viewOf(f.name));
      if (first) setView(first);
      setTimeout(() => list[0] && document.getElementById(`pf-${list[0].path}`)?.scrollIntoView({ block: "center" }), 150);
    }).catch(() => {});
  }, [d]);
  useEffect(() => {
    const w = q.trim();
    if (w.length < 2) { setHits(null); return; }
    const t = setTimeout(() => fetch(`/api/zone/pubs?q=${encodeURIComponent(w)}`, { cache: "no-store" }).then(async (r) => setHits(r.ok ? ((await r.json()) as { hits: Hit[] }).hits : [])).catch(() => setHits([])), 300);
    return () => clearTimeout(t);
  }, [q]);
  const head = (
    <div className="pubhead">
      <div><h2 className="disp zh">{title}</h2><p className="lead">{lead}</p></div>
      <div className="pubtools">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={L.search} aria-label={L.search} />
        {d && typeof d === "object" && d.manage && <button type="button" className="btn s" onClick={() => setManaging(true)}>{L.manage}</button>}
      </div>
    </div>
  );
  if (managing && d && typeof d === "object" && d.manage) return (
    <div className="pubs">
      <div className="pubhead">
        <div><h2 className="disp zh">{title}</h2><p className="lead">{L.manageLead}</p></div>
        <div className="pubtools"><button type="button" className="btn s" onClick={() => setManaging(false)}>✓ {L.manageDone}</button></div>
      </div>
      <Suspense fallback={<p className="meta">…</p>}><PubManage lang={lang} /></Suspense>
    </div>
  );
  if (d === null) return <>{head}<p className="meta">…</p></>;
  if (d === "off" || d === "err") return <>{head}<p className="meta">{d === "off" ? L.off : L.err}</p></>;
  const tops = [...new Set(d.dirs.map((x) => x.path.split("/")[0]))];
  const loose = d.files.filter((f) => !f.dir);
  const w = q.trim().toLowerCase();
  const fileHits = w.length >= 2 ? d.files.filter((f) => f.name.toLowerCase().includes(w)) : [];
  return (
    <div className="pubs">
      {head}
      {w.length >= 2 ? (
        <div className="psearch">
          {hits === null ? <p className="meta">…</p> : !hits.length && !fileHits.length ? <p className="meta">{L.noHits}</p> : null}
          {!!hits?.length && <ul className="phits">{hits.map((h) => (
            <li key={`${h.key}/${h.sid}`}><Link prefetch={false} href={`${base}/${h.key}/${h.sid}`}><b>{h.title}</b><span className="meta">{h.book}{h.classified && <Classified />}</span></Link><p>{h.bit}</p></li>
          ))}</ul>}
          {fileHits.length > 0 && <Files list={fileHits} onView={setView} lang={lang} L={L} />}
        </div>
      ) : <>
        <NotamTable lang={lang} manage={d.manage} />
        {!d.books.length && !d.files.length && <p className="meta">{L.none}</p>}
        {d.books.map((b) => <BookCard key={b.key} b={b} base={base} L={L} />)}
        {tops.map((t) => <Folder key={t} path={t} d={d} L={L} lang={lang} onView={setView} mark={mark?.ids} />)}
        {loose.length > 0 && <Section name={L.other} n={loose.length} crumb="Drive › Pubblicazioni" open><Files list={loose} onView={setView} lang={lang} L={L} mark={mark?.ids} /></Section>}
      </>}
      {view && <Viewer f={view} L={L} onClose={() => setView(null)} nav={mark && mark.list.some((x) => x.path === view.path) ? { list: mark.list, go: setView } : undefined} />}
    </div>
  );
}

/** "PART A: REGULATIONS AND RESOURCES" → A, "Regulations and Resources". */
const SMALL = new Set(["and", "or", "of", "the", "to", "for", "in", "on", "a", "an", "e", "di", "del", "della", "per", "il", "la"]);
const KEEP = /^(ATC|GCI|AWACS|JTAC|AAR|IFR|VFR|SOP|RT|CAS|SRS|DCS|JATF|OM|SEAD|DEAD|BVR|WVR|ACM|BFM|CSAR|AI)$/;
export function partName(title: string) {
  const m = /^\s*PART[EI]?\s+([A-Z])\b\s*[:.\-–—]?\s*(.*)$/i.exec(title);
  if (!m) return { L: "", name: title };
  const rest = m[2].trim();
  const name = rest === rest.toUpperCase()
    ? rest.split(/(\s+|\/)/).map((x, i) => (KEEP.test(x) || !/[A-Z]/.test(x) ? x : i > 0 && SMALL.has(x.toLowerCase()) ? x.toLowerCase() : x.charAt(0) + x.slice(1).toLowerCase())).join("")
    : rest;
  return { L: m[1].toUpperCase(), name };
}
const MONTHS = { it: ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"], en: ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"] };
const dayOf = (s: string, it: boolean) => { const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s.trim()); return m ? `${+m[1]} ${(it ? MONTHS.it : MONTHS.en)[+m[2] - 1] ?? m[2]} ${m[3]}` : s; };

function BookCard({ b, base, L }: { b: PubBook; base: string; L: Lx }) {
  const parts = b.parts.filter((p) => p.sid !== "front");
  return (
    <div className="pbig">
      <div className="pbh">
        <span className="pcode">{b.code || "DOC"}</span>
        <Link prefetch={false} className="pbt" href={`${base}/${b.key}${b.first ? `/${b.first}` : ""}`}><h3 className="disp">{b.title}</h3></Link>
        {b.classified && <Classified />}
        {isFresh(b.at) && <span className="ntag">{L.nuovo}</span>}
        {(b.rev || b.date) && <span className="prevpill">{[b.rev && `REV ${b.rev}`, b.date && dayOf(b.date, L === PX.it)].filter(Boolean).join(" · ")}</span>}
        {b.pdf && <a className="btn s o pfull" href={fileUrl(b.pdf)} download>{L.full}</a>}
      </div>
      {parts.length > 0 && <div className="pcols">{parts.map((p) => {
        const { L: letter, name } = partName(p.title);
        if (!p.n) return <div key={p.sid} className="pcol off"><span className="pL">{letter || "·"}</span><h4>{name}</h4><p className="meta">{fill(L.notYet, { r: b.rev })}</p></div>;
        return (
          <div key={p.sid} className="pcol">
            <Link prefetch={false} href={`${base}/${b.key}/${p.sid}`} className="pcolh"><span className="pL">{letter || "·"}</span><h4>{name}</h4></Link>
            <p className="meta">{fill(L.chapters, { c: p.chapters.length, n: p.n })}</p>
            <ul>{p.chapters.map((c) => <li key={c.sid}><Link prefetch={false} href={`${base}/${b.key}/${c.sid}`}>{c.title.replace(/\s+[–—-]\s+/, " ")}</Link></li>)}</ul>
          </div>
        );
      })}</div>}
      {b.receipts && b.pages > 0 && <div className="pread"><span className="meta">{fill(L.read, { n: b.read, t: b.pages })}</span><div className="pbar"><i style={{ width: `${(b.read / b.pages) * 100}%` }} /></div></div>}
    </div>
  );
}

// Blocchi apribili del sito (Tommy 11/12): capitolo = sezione (.foldh), sottocartella = gruppo (.fold);
// il numero solo se il blocco contiene direttamente i file, non se ha sottocartelle.
function Section({ name, n, crumb, open, sub, fresh, hid, zip, children }: { name: string; n?: number; crumb?: string; open?: boolean; sub?: boolean; fresh?: string; hid?: string; zip?: { url: string; label: string; tip: string }; children: React.ReactNode }) {
  return (
    <details className={sub ? "psub fold" : "psec foldh"} open={open}>
      <summary><span>{name}</span>{n !== undefined && <span className="fold-n">{n}</span>}{fresh && <span className="ntag">{fresh}</span>}{hid && <span className="ntag pthid">{hid}</span>}{crumb && <span className="pcrumb meta">{crumb}</span>}
        {/* Scarica cartella (Tommy 17/12/2026): Drive makes the ZIP; the click must not open or close the section. */}
        {zip && <a className="btn s o pzip" href={zip.url} target="_blank" rel="noopener noreferrer" aria-label={`${zip.label}: ${name}`} onClick={(e) => e.stopPropagation()}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M8 2v8M4.5 6.8 8 10.3l3.5-3.5M2.5 13.5h11" /></svg><span className="pzl">{zip.label}</span><span className="pztip" role="tooltip">{zip.tip}</span>
        </a>}
      </summary>
      <div className="pbody">{children}</div>
    </details>
  );
}

function Folder({ path, d, L, lang, onView, mark }: { path: string; d: PubIndex; L: Lx; lang: string; onView: (f: HangarFile) => void; mark?: Set<string> }) {
  const name = path.split("/").pop()!;
  // Le cartelle vuote si vedono lo stesso (Tommy 14/12/2026: aveva creato "Comms" e non la trovava).
  const subs = d.dirs.map((x) => x.path).filter((p) => p.startsWith(`${path}/`) && !p.slice(path.length + 1).includes("/"));
  const here = d.files.filter((f) => f.dir === path);
  const total = d.files.filter((f) => f.dir === path || f.dir.startsWith(`${path}/`)).length;
  const top = !path.includes("/");
  const n = subs.length || !total ? undefined : here.length;
  const fresh = d.files.filter((f) => (f.dir === path || f.dir.startsWith(`${path}/`)) && isFresh(f.date)).length;
  const zid = d.zip?.[path];
  const zip = zid ? { url: `https://drive.google.com/drive/folders/${encodeURIComponent(zid)}`, label: top ? L.zipTop : L.zipSub, tip: L.zipTip } : undefined;
  return (
    <Section name={name} n={n} zip={zip} crumb={top ? `Drive › Pubblicazioni › ${name}` : undefined} hid={d.dirs.find((x) => x.path === path)?.hidden ? L.hiddenTag : undefined} sub={!top} fresh={fresh ? (fresh === 1 ? L.nuovo1 : fill(L.nuovi, { n: fresh })) : undefined}
      open={!!mark && d.files.some((f) => mark.has(f.path) && (f.dir === path || f.dir.startsWith(`${path}/`)))}>
      {subs.map((s) => <Folder key={s} path={s} d={d} L={L} lang={lang} onView={onView} mark={mark} />)}
      {here.length > 0 && <Files list={here} onView={onView} lang={lang} L={L} mark={mark} />}
      {!total && !subs.length && <p className="meta">{L.emptyDir}</p>}
    </Section>
  );
}

const KIND: Record<string, [string, string]> = { pdf: ["PDF", ""], doc: ["DOC", "doc"], docx: ["DOC", "doc"], odt: ["DOC", "doc"], txt: ["TXT", "doc"], md: ["TXT", "doc"], rtf: ["DOC", "doc"],
  xls: ["XLS", "xls"], xlsx: ["XLS", "xls"], ods: ["XLS", "xls"], csv: ["CSV", "xls"], ppt: ["PPT", ""], pptx: ["PPT", ""], odp: ["PPT", ""],
  png: ["IMG", "img"], jpg: ["IMG", "img"], jpeg: ["IMG", "img"], gif: ["IMG", "img"], webp: ["IMG", "img"], zip: ["ZIP", "zip"], rar: ["ZIP", "zip"], "7z": ["ZIP", "zip"], miz: ["MIZ", "zip"] };
const TYPE: Record<string, { it: string; en: string }> = { PDF: { it: "PDF", en: "PDF" }, DOC: { it: "Documento", en: "Document" }, TXT: { it: "Testo", en: "Text" }, XLS: { it: "Excel", en: "Spreadsheet" }, CSV: { it: "Tabella", en: "Table" },
  PPT: { it: "Presentazione", en: "Presentation" }, IMG: { it: "Immagine", en: "Picture" }, ZIP: { it: "Archivio", en: "Archive" }, MIZ: { it: "Missione DCS", en: "DCS mission" }, WEB: { it: "Modulo online", en: "Online form" } };

function Files({ list, onView, lang, L, mark }: { list: (HangarFile & { classified?: boolean; hidden?: boolean })[]; onView: (f: HangarFile) => void; lang: string; L: Lx; mark?: Set<string> }) {
  const it = L === PX.it;
  return (
    <div className="pfiles">{list.map((f) => {
      const ext = (/\.([a-z0-9]+)$/i.exec(f.name)?.[1] ?? "").toLowerCase();
      const [k, cls] = f.url ? ["WEB", "web"] : KIND[ext] ?? [ext.toUpperCase().slice(0, 4) || "FILE", "zip"];
      const name = f.url ? f.name : f.name.replace(/\.[a-z0-9]+$/i, "");
      const sub = [TYPE[k]?.[it ? "it" : "en"] ?? k, !f.url && f.size ? size(f.size) : ""].filter(Boolean).join(" · ");
      const inner = <><span className={`pic ${cls}`}>{k}</span><span className="pft"><b>{name}{f.classified && <Classified />}{!f.url && isFresh(f.date) && <span className="ntag">{L.nuovo}</span>}{f.hidden && <span className="ntag pthid">{L.hiddenTag}</span>}</b><i>{sub}</i></span></>;
      const id = `pf-${f.path}`;
      const c = mark?.has(f.path) ? "pfile hl" : "pfile";
      if (f.url) return <a key={f.path} id={id} className={c} href={f.url} target="_blank" rel="noopener noreferrer" lang={lang}>{inner}</a>;
      return <a key={f.path} id={id} className={c} href={fileUrl(f.path, !!viewOf(f.name))} onClick={(e) => { e.preventDefault(); onView(f); }}>{inner}</a>;
    })}</div>
  );
}

// ---------- reading a manual ----------
type TocItem = { sid: string; depth: number; parent: string | null; title: string };
type BookData = { key: string; driveId: string; meta: { title?: string; code?: string; rev?: string; date?: string; file?: string; pdf?: string; classified?: boolean; revs?: { rev: string; date: string; note: string; by?: string; at?: string }[] }; receipts: boolean; toc: TocItem[]; read: string[]; uploaded?: { by: string | null; at: string } };
type Page = { sid: string; title: string; hash: string; html: string; readers: { total: number; list: { id: string; name: string; avatar: string | null; at: string | null }[] } | null };
const HL = "527-pubs-hl";

export function PubReader({ lang, bookKey, sid }: { lang: string; bookKey: string; sid?: string }) {
  const L = PX[lang === "en" ? "en" : "it"];
  const base = `/${lang}/zona/pubblicazioni`;
  const [book, setBook] = useState<BookData | null | "err">(null);
  const [page, setPage] = useState<Page | null | "gone">(null);
  const [hl, setHl] = useState(true);
  const [tip, setTip] = useState<string | null>(null);
  const body = useRef<HTMLDivElement>(null);
  // ?hl=1 (the button of a NOTAM): highlight the changes, whatever was chosen before.
  useEffect(() => { try { setHl(new URLSearchParams(window.location.search).get("hl") === "1" || localStorage.getItem(HL) !== "0"); } catch { /* */ } }, []);
  useEffect(() => {
    fetch(`/api/zone/pubs?book=${encodeURIComponent(bookKey)}`, { cache: "no-store" }).then(async (r) => setBook(r.ok ? await r.json() : "err")).catch(() => setBook("err"));
  }, [bookKey]);
  // Changing page only swaps the text in the middle (Tommy 8/12): no new page from the server,
  // the address follows with pushState, and the old text stays until the new one arrives.
  const [at, setAt] = useState<string | undefined>(sid);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const back = () => { const m = window.location.pathname.split("/zona/pubblicazioni/")[1]?.split("/"); if (m?.[0] === bookKey) setAt(m[1] ? decodeURIComponent(m[1]) : undefined); };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [bookKey]);
  const cur = at ?? (book && book !== "err" ? book.toc[0]?.sid : undefined);
  useEffect(() => {
    if (!cur) return;
    let live = true;
    setLoading(true);
    fetch(`/api/zone/pubs?book=${encodeURIComponent(bookKey)}&s=${encodeURIComponent(cur)}`, { cache: "no-store" })
      .then(async (r) => { const v = r.ok ? await r.json() : "gone"; if (live) setPage(v); }).catch(() => live && setPage("gone")).finally(() => live && setLoading(false));
    return () => { live = false; };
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
    if (el) { el.scrollIntoView({ block: "start" }); return; }
    // Back to the title of the new page, only if it is out of sight.
    const top = body.current?.closest(".pgrid")?.getBoundingClientRect().top ?? 0;
    if (top < 0) body.current?.closest(".preader")?.scrollIntoView({ block: "start" });
  }, [page]);
  // «Cerca nel manuale» (Tommy 14/12/2026): the card on the right, the marks in the text, the bar.
  const [fq, setFq] = useState("");
  const [fo, setFo] = useState<FindOpts>({ mode: "all", whole: false, cased: false, fmt: "any" });
  const [scope, setScope] = useState<Scope>("all");
  const [fres, setFres] = useState<FindRes | null | "wait">(null);
  const [sel, setSel] = useState<Pick | null>(null);
  const [fshow, setFshow] = useState(false);
  const scopeSid = useMemo(() => {
    if (scope === "all" || !book || book === "err" || !cur) return "";
    const m = new Map(book.toc.map((t) => [t.sid, t]));
    const ch: TocItem[] = [];
    for (let x = m.get(cur); x; x = x.parent ? m.get(x.parent) : undefined) ch.unshift(x);
    return (scope === "part" ? ch[0] : ch[1] ?? ch[0])?.sid ?? "";
  }, [scope, book, cur]);
  useEffect(() => {
    const w = fq.trim();
    setSel(null);
    if (w.length < 2) { setFres(null); return; }
    setFres("wait");
    let live = true;
    const p = new URLSearchParams({ book: bookKey, find: w, mode: fo.mode, ...(fo.whole ? { whole: "1" } : {}), ...(fo.cased ? { case: "1" } : {}), ...(fo.fmt !== "any" ? { fmt: fo.fmt } : {}), ...(scopeSid ? { in: scopeSid } : {}) });
    const t = setTimeout(() => fetch(`/api/zone/pubs?${p}`, { cache: "no-store" }).then(async (r) => live && setFres(r.ok ? await r.json() : { total: 0, pages: [] })).catch(() => live && setFres({ total: 0, pages: [] })), 300);
    return () => { live = false; clearTimeout(t); };
  }, [fq, fo, scopeSid, bookKey]);
  const hitsAll = useMemo(() => flat(fres && fres !== "wait" ? fres : null), [fres]);
  useEffect(() => {
    const el = body.current;
    if (!el || !page || page === "gone") return;
    const on = fq.trim().length >= 2 && fres && fres !== "wait" && fres.total > 0;
    const k = sel && sel.sid === page.sid ? sel.k : null;
    const m = markHits(el, on ? fq : "", fo, k);
    if (m) m.scrollIntoView({ block: "center" });
    else if (k === -1) el.closest(".preader")?.scrollIntoView({ block: "start" });
  }, [page, fres, sel, fq, fo]);
  const pick = (p: Pick) => { setSel(p); setFshow(false); if (p.sid !== cur) goRef.current(p.sid); };
  const step = (d: number) => {
    if (!hitsAll.length) return;
    const at = sel ? hitsAll.findIndex((h) => h.sid === sel.sid && h.k === sel.k) : -1;
    const from = at >= 0 ? at : d > 0 ? Math.max(-1, hitsAll.findIndex((h) => h.sid === cur) - 1) : Math.max(0, hitsAll.findIndex((h) => h.sid === cur));
    pick(hitsAll[(from + d + hitsAll.length) % hitsAll.length]);
  };
  const goRef = useRef<(s: string) => void>(() => {});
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
  const go = (s: string, hash = "") => {
    window.history.pushState(null, "", `${base}/${book.key}/${s}${hash}`);
    setAt(s);
  };
  goRef.current = go;
  // A link to another page of this manual: same text swap, and still a real link (new tab, copy).
  const P = ({ s, children }: { s: string; children: React.ReactNode }) => (
    <a href={`${base}/${book.key}/${s}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); if (s !== cur) go(s); }}>{children}</a>
  );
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
        <P s={t.sid}>{name(t)}</P>
        {openSids.has(t.sid) && kids(t.sid).length > 0 && tree(t.sid)}
      </li>
    ))}</ul>
  );
  return (
    <div className="preader">
      <p className="pcrumbs"><Link href={base}>{L.back}</Link> › <P s={toc[0]?.sid ?? ""}>{m.title}</P>{chain.slice(0, -1).map((c) => <span key={c.sid}> › <P s={c.sid}>{name(c)}</P></span>)}</p>
      <div className="pgrid">
        <aside className="ptree">{tree(null)}</aside>
        <main className={`pbody${hl ? " hlchg" : ""}${loading && page ? " pload" : ""}`}>
          {fq.trim().length >= 2 && <FindBar lang={lang} q={fq.trim()} i={sel ? hitsAll.findIndex((h) => h.sid === sel.sid && h.k === sel.k) : -1} n={hitsAll.length} onStep={step} onClose={() => setFq("")} />}
          <h1 className="disp ptitle">{here ? name(here) : ""}{m.classified && <Classified />}<button type="button" className="pfbtn" onClick={() => setFshow(true)} aria-label={FX[lang === "en" ? "en" : "it"].btn}>⌕</button></h1>
          {page === "gone" ? <p className="meta">{L.gone}</p> : !page ? <p className="meta">…</p> : <>
            <div ref={body} className="phtml" onClick={onClick} dangerouslySetInnerHTML={{ __html: page.html }} />
            {empty && kids(page.sid).length > 0 && <div className="pkids"><p className="k">{L.contents}</p><ul>{kids(page.sid).map((k) => <li key={k.sid}><P s={k.sid}>{name(k)}</P></li>)}</ul></div>}
          </>}
          <div className="ppager">
            {i > 0 ? <P s={toc[i - 1].sid}>← {name(toc[i - 1])}</P> : <span />}
            {i >= 0 && i < toc.length - 1 ? <P s={toc[i + 1].sid}>{name(toc[i + 1])} →</P> : <span />}
          </div>
        </main>
        <aside className="pside">
          <FindCard lang={lang} q={fq} setQ={setFq} o={fo} setO={setFo} scope={scope} setScope={setScope} res={fres} sel={sel} onPick={pick} show={fshow} setShow={setFshow} />
          <div className="zcard"><h4>{L.doc}</h4>
            <div className="kv"><span className="meta">{L.docT}</span><b>{m.title}{m.classified && <Classified />}</b></div>
            {m.code && <div className="kv"><span className="meta">{L.code}</span><span>{m.code}</span></div>}
            {m.rev && <div className="kv"><span className="meta">{L.rev}</span><b>{m.rev}</b></div>}
            {m.date && <div className="kv"><span className="meta">{L.released}</span><span>{m.date}</span></div>}
            {book.uploaded && <div className="kv"><span className="meta">{L.uploaded}</span><span>{new Date(book.uploaded.at).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric" })}{book.uploaded.by ? `, ${book.uploaded.by}` : ""}</span></div>}
            {m.pdf && <p className="pdl"><a className="btn s" href={fileUrl(m.pdf)} download>{L.pdf}</a></p>}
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
