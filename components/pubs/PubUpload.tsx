"use client";
// Upload to Pubblicazioni with the NOTAM (Tommy 14/12/2026, preview annuncio-pubblicazioni-v8).
// - One or more files; each one is new, or replaces a file chosen in a window that browses the
//   Pubblicazioni folders (eye = preview, click = select). A new name that looks like a file of
//   the folder proposes it by itself. A replaced file gets its "Modifiche" field.
// - The NOTAM is filled in before uploading and one button does everything. The site writes the
//   number, the section, date and time and the names; by hand: changes, notes, temporary,
//   mandatory reading, tag. The preview of the message is under the form.
// - "Annuncia NOTAM" from the ⋯ menu uses the same form for files already there (no upload).
import { DropPick } from "@/components/DropPick";
import { useMemo, useRef, useState } from "react";
import { bare, likelyReplace, opensOnSite, type Notam, type NotamFile } from "@/lib/notam-text";
import { dirChain } from "@/lib/pubs";
import { viewOf } from "@/lib/hangar";
import { fileUrl, type PubIndex } from "./Pubs";
import { NotamPreview } from "./Notams";
import { Classified } from "./Pubs";
import { scanFile, type ScanResult } from "@/lib/classified-scan";

const UX = {
  it: { sec: "Sezione", newSec: "+ Nuova sezione…", secName: "Nome della nuova sezione (o Sezione/Sottosezione)", file: "File", files: "File", any: "Qualsiasi file: PDF, Word, Excel, immagini… anche più di uno. I Word diventano manuali divisi in paragrafi.",
    pick: "Scegli i file", more: "+ Aggiungi file", title: "Titolo", rev: "Revisione", date: "Data di uscita", wordAuto: "Titolo, revisione e data: se li lasci vuoti li leggo dal Word.",
    replaces: "Sostituisce…", replacing: "Sostituisce: {p}", proposed: "proposto", unpick: "Non sostituisce niente", remove: "Togli",
    changes: "Modifiche", changesOf: "Modifiche · {n}", changesWord: "Se lo lasci vuoto prendo l'ultima riga della «Lista revisioni» del Word.", fromWord: "(dalla Lista revisioni del Word)",
    notam: "Manda NOTAM su Discord", notamN: "Manda un NOTAM per i {n} file", noCh: "Nessun canale Pubblicazioni: spunta «Pubblicazioni» su un canale in Pannello admin › Integrazioni. Il NOTAM resta comunque sul sito.",
    notes: "Note", opt: "facoltativo", temp: "Temporaneo", must: "Lettura obbligatoria", mustD: "accende anche le ricevute di lettura dei manuali", tag: "Tag", none: "Nessuno", cadOnly: "solo se tutti i file sono visibili ai cadetti",
    prev: "Anteprima del NOTAM", send: "Carica", sendN: "Carica e manda NOTAM", sendNn: "Carica {n} file e manda NOTAM", only: "Manda NOTAM", cancel: "Annulla",
    cadWarn: "I cadetti vedono #{c}, ma «{f}» non è visibile ai cadetti: lo vedranno nel NOTAM ma non potranno aprirlo.", makeVis: "Rendi visibile ai cadetti", makeVisN: "Rendili visibili ai cadetti", cadWarnN: "I cadetti vedono #{c}, ma questi file non sono visibili ai cadetti: li vedranno nel NOTAM ma non potranno aprirli.", skip: "Togli dal NOTAM", skipped: "fuori dal NOTAM", inNotam: "Rimetti nel NOTAM",
    sending: "Caricamento di «{f}»… {p}%", convert: "Divido il Word in paragrafi…", notamSending: "Mando il NOTAM…", done: "Caricato ✓", doneN: "Caricato ✓ · NOTAM {r} mandato", doneNoPost: "Caricato ✓ · NOTAM {r} salvato sul sito (non mandato su Discord: controlla il canale e il bot)",
    fail: "Caricamento non riuscito: riprova.", failConv: "File caricato, ma non sono riuscito a dividerlo in paragrafi.", failNotam: "File caricati, ma il NOTAM non è partito: riprova da ⋯ › Annuncia NOTAM.", big: "Troppo grande: massimo 100 MB (mod e livree vanno sull'FTP).",
    isRev: "È una revisione", cls: "CLASSIFIED", clsName: "trovato nel nome", clsText: "trovato nel testo", clsHeader: "trovato nell'intestazione", clsFooter: "trovato nel piè di pagina", clsCad: "un file CLASSIFIED non è mai visibile ai cadetti", clsWarn: "I cadetti vedono #{c}: leggeranno il NOTAM anche di questi file CLASSIFIED (sul sito non possono aprirli).", announceT: "Annuncia NOTAM", sentOnly: "NOTAM {r} mandato ✓",
    pickT: "Scegli il file da sostituire", pickFor: "per {n}", up: "..", search: "Cerca in tutte le Pubblicazioni…", eye: "Anteprima", select: "Sostituisci {n}", noPrev: "Scegli l'occhio di un file per vederlo qui.", noView: "Anteprima non disponibile per questo tipo di file.", book: "Manuale diviso in paragrafi", openBook: "Apri il manuale ↗", empty: "Cartella vuota.", files_n: "{n} file" },
  en: { sec: "Section", newSec: "+ New section…", secName: "Name of the new section (or Section/Subsection)", file: "File", files: "Files", any: "Any file: PDF, Word, Excel, pictures… more than one too. Word files become manuals split into paragraphs.",
    pick: "Choose the files", more: "+ Add files", title: "Title", rev: "Revision", date: "Release date", wordAuto: "Title, revision and date: leave them empty and I read them from the Word file.",
    replaces: "Replaces…", replacing: "Replaces: {p}", proposed: "proposed", unpick: "Replaces nothing", remove: "Remove",
    changes: "Changes", changesOf: "Changes · {n}", changesWord: "Leave it empty and I take the last line of the Word file's revision list.", fromWord: "(from the Word revision list)",
    notam: "Send a NOTAM on Discord", notamN: "Send one NOTAM for the {n} files", noCh: "No Publications channel: tick “Publications” on a channel in Admin panel › Integrations. The NOTAM stays on the site anyway.",
    notes: "Notes", opt: "optional", temp: "Temporary", must: "Mandatory reading", mustD: "also turns on the read receipts of the manuals", tag: "Tag", none: "None", cadOnly: "only if every file is visible to cadets",
    prev: "NOTAM preview", send: "Upload", sendN: "Upload and send NOTAM", sendNn: "Upload {n} files and send NOTAM", only: "Send NOTAM", cancel: "Cancel",
    cadWarn: "Cadets see #{c}, but “{f}” isn't visible to cadets: they'll see it in the NOTAM but won't be able to open it.", makeVis: "Make it visible to cadets", makeVisN: "Make them visible to cadets", cadWarnN: "Cadets see #{c}, but these files aren't visible to cadets: they'll see them in the NOTAM but won't be able to open them.", skip: "Leave out of the NOTAM", skipped: "left out of the NOTAM", inNotam: "Put back in the NOTAM",
    sending: "Uploading “{f}”… {p}%", convert: "Splitting the Word file into paragraphs…", notamSending: "Sending the NOTAM…", done: "Uploaded ✓", doneN: "Uploaded ✓ · NOTAM {r} sent", doneNoPost: "Uploaded ✓ · NOTAM {r} saved on the site (not sent on Discord: check the channel and the bot)",
    fail: "Upload failed: try again.", failConv: "File uploaded, but I couldn't split it into paragraphs.", failNotam: "Files uploaded, but the NOTAM didn't go: try again from ⋯ › Announce NOTAM.", big: "Too big: 100 MB at most (mods and liveries go on the FTP).",
    isRev: "It's a revision", cls: "CLASSIFIED", clsName: "found in the name", clsText: "found in the text", clsHeader: "found in the header", clsFooter: "found in the footer", clsCad: "a CLASSIFIED file is never visible to cadets", clsWarn: "Cadets see #{c}: they'll read the NOTAM of these CLASSIFIED files (they can't see them on the site). If they mustn't know, leave them out of the NOTAM.", announceT: "Announce NOTAM", sentOnly: "NOTAM {r} sent ✓",
    pickT: "Choose the file to replace", pickFor: "for {n}", up: "..", search: "Search all Publications…", eye: "Preview", select: "Replace {n}", noPrev: "Press the eye of a file to see it here.", noView: "No preview for this kind of file.", book: "Manual split into paragraphs", openBook: "Open the manual ↗", empty: "Empty folder.", files_n: "{n} files" },
};
type Ux = (typeof UX)["it"];
const CHUNK = 3.5 * 1024 * 1024;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
const isWord = (n: string) => /\.docx$/i.test(n);

/** A file of Pubblicazioni, as the picker and the form see it (manuals and plain files alike). */
type Entry = { id: string; name: string; dir: string; book?: { key: string; title: string; rev: string; pdf: string | null }; cadets: boolean; classified?: boolean; date?: string };
export type Existing = Entry;
type Rep = { id: string; name: string; dir: string; title: string; auto?: boolean };
type Row = { k: number; file?: File; ex?: Entry; rep: Rep | null; changes: string; title: string; rev: string; date: string; skip: boolean; isRev: boolean; cls: boolean; found?: ScanResult["where"] };

function entries(d: PubIndex): Entry[] {
  return [
    ...d.books.map((b) => ({ id: b.driveId, name: b.name, dir: b.dir, book: { key: b.key, title: b.title, rev: b.rev, pdf: b.pdf }, cadets: b.cadets, classified: b.classified, date: b.at })),
    ...d.files.map((f) => ({ id: f.path, name: f.name, dir: f.dir, cadets: f.cadets, classified: f.classified, date: f.date })),
  ];
}
const label = (e: Pick<Entry, "name" | "book">) => e.book?.title || bare(e.name);

export function Upload({ lang, d, replace, at, first, existing, onClose, onDone }: {
  lang: string; d: PubIndex; replace?: { id: string; name: string; dir: string }; at?: string; first?: File[]; existing?: Entry[]; onClose: () => void; onDone: () => void;
}) {
  const U = UX[lang === "en" ? "en" : "it"];
  const all = useMemo(() => entries(d), [d]);
  const dirOn = (p: string) => !!d.dirs.find((x) => x.path === p)?.cadets;
  const [dir, setDir] = useState(replace?.dir ?? at ?? existing?.[0]?.dir ?? d.dirs[0]?.path ?? "");
  const [nd, setNd] = useState<string | null>(d.dirs.length || existing ? null : "");
  const where = replace?.dir ?? (nd !== null ? nd.trim() : dir);
  const seq = useRef(0);
  const repOf = (e: Entry, auto?: boolean): Rep => ({ id: e.id, name: e.name, dir: e.dir, title: label(e), auto });
  const make = (file: File, w: string): Row => {
    let rep: Rep | null = null;
    if (replace) { const e = all.find((x) => x.id === replace.id); rep = e ? repOf(e) : { ...replace, title: bare(replace.name) }; }
    else { const e = likelyReplace(file.name, all.filter((x) => x.dir === w).map((x) => ({ id: x.id, name: x.name }))); const en = e && all.find((x) => x.id === e.id); if (en) rep = repOf(en, true); }
    const k = ++seq.current;
    // CLASSIFIED: the site looks for the word in the name and, for Word and PDF, in the text; when it
    // finds it the tick goes on by itself. A replaced file that was classified stays so.
    void file.arrayBuffer().then((b) => scanFile(file.name, new Uint8Array(b))).then((x) => { if (x.found) set(k, { cls: true, found: x.where }); }).catch(() => {});
    return { k, file, rep, changes: "", title: "", rev: "", date: "", skip: false, isRev: false, cls: !!(rep && all.find((x) => x.id === rep!.id)?.classified) };
  };
  const [rows, setRows] = useState<Row[]>(() => existing ? existing.map((e) => ({ k: ++seq.current, ex: e, rep: null, changes: "", title: "", rev: "", date: "", skip: false, isRev: false, cls: !!e.classified })) : (first ?? []).map((f) => make(f, replace?.dir ?? at ?? "")));
  const ch = d.notam?.ch ?? null;
  const [nt, setNt] = useState({ on: !!ch || !!existing, temp: false, must: false, tag: "none" as "none" | "agg" | "cad", notes: "" });
  const [pick, setPick] = useState<number | null>(null);
  const [st, setSt] = useState<{ s: "" | "up" | "conv" | "notam" | "ok" | "err" | "conv-err" | "big" | "notam-err"; p: number; f?: string; r?: string; posted?: boolean }>({ s: "", p: 0 });
  const stop = useRef(false);
  const set = (k: number, v: Partial<Row>) => setRows((rs) => rs.map((r) => (r.k === k ? { ...r, ...v } : r)));
  const add = (fs: FileList | File[]) => setRows((rs) => [...(replace ? [] : rs), ...[...fs].slice(0, replace ? 1 : 20).map((f) => make(f, where))]);

  // Visible to cadets: a replaced file keeps the switches of the old one; a new one those of its folder.
  const cadetOk = (r: Row) => {
    const e = r.ex ?? (r.rep ? all.find((x) => x.id === r.rep!.id) : undefined);
    const dirp = e?.dir ?? where;
    if (r.cls) return false; // CLASSIFIED: never to cadets
    return (!!e?.cadets) || dirChain(dirp).some(dirOn);
  };
  const inN = rows.filter((r) => !r.skip);
  const cadAll = inN.length > 0 && inN.every(cadetOk);
  const tag = nt.tag === "cad" && !cadAll ? "agg" : nt.tag;
  const nameOf = (r: Row) => {
    if (r.ex) return label(r.ex);
    if (r.rep) { const e = all.find((x) => x.id === r.rep!.id); if (e?.book && isWord(r.file!.name)) return r.title || e.book.title; }
    return r.title || bare(r.file!.name);
  };
  const kindOf = (r: Row): NotamFile["kind"] => (r.rep || r.isRev ? "rev" : opensOnSite(r.ex?.name ?? r.file!.name) ? "pub" : "file");
  const wordRep = (r: Row) => !!r.rep && !!r.file && isWord(r.file.name);
  const preview: Notam = {
    n: Number(d.notam?.next?.split("/")[1] ?? 0), y: Number(d.notam?.next?.split("/")[2] ?? 0), sec: (where || "").split("/")[0], at: new Date().toISOString(),
    temp: nt.temp, must: nt.must, tag, notes: nt.notes, by: lang === "en" ? "you" : "te", classified: inN.some((r) => r.cls),
    files: (inN.length ? inN : [{ k: 0, rep: null, changes: "", title: "", rev: "", date: "", skip: false, isRev: false, cls: false, file: new File([], "…") } as Row]).map((r) => ({
      id: String(r.k), name: nameOf(r), kind: kindOf(r), rev: r.rev || (r.ex?.book?.rev ?? "") || undefined,
      changes: r.changes || (wordRep(r) || (r.ex?.book && r.isRev) ? U.fromWord : "") || undefined })),
  };

  const sendNotam = async (files: { id: string; name: string; replaced: boolean; changes: string }[]) => {
    setSt({ s: "notam", p: 100 });
    const r = await fetch("/api/zone/pubs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "notam", files, dir: where, temp: nt.temp, must: nt.must, tag, notes: nt.notes }) }).catch(() => null);
    const j = r?.ok ? ((await r.json().catch(() => null)) as { ref?: string; posted?: boolean } | null) : null;
    return j?.ref ? j : null;
  };
  const send = async () => {
    if (existing) {
      const j = await sendNotam(inN.map((r) => ({ id: r.ex!.id, name: r.ex!.name, replaced: r.isRev, changes: r.changes })));
      if (!j) return setSt({ s: "notam-err", p: 0 });
      setSt({ s: "ok", p: 100, r: j.ref, posted: j.posted }); onDone(); return;
    }
    if (!rows.length || !where) return;
    if (rows.some((r) => r.file!.size > 100 * 1024 * 1024)) return setSt({ s: "big", p: 0 });
    stop.current = false;
    const done: { id: string; name: string; replaced: boolean; changes: string; skip: boolean }[] = [];
    let convErr = false;
    for (const row of rows) {
      const file = row.file!;
      const word = isWord(file.name);
      const u = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
      const parts = Math.max(1, Math.ceil(file.size / CHUNK));
      for (let n = 0; n < parts; n++) {
        if (stop.current) return setSt({ s: "", p: 0 });
        const last = n === parts - 1;
        const extra: Record<string, string> = word ? { title: row.title, rev: row.rev, date: row.date, note: row.changes } : {};
        const q = new URLSearchParams({ u, n: String(n), ...(last ? { last: "1", name: file.name, dir: where, mime: file.type, ...(row.rep ? { replace: row.rep.id } : {}), classified: row.cls ? "1" : "0", ...extra } : {}) });
        setSt({ s: last && word ? "conv" : "up", p: Math.round((n / parts) * 100), f: file.name });
        const r = await fetch(`/api/zone/pubs/upload?${q}`, { method: "POST", body: file.slice(n * CHUNK, (n + 1) * CHUNK) }).catch(() => null);
        if (!r?.ok) { onDone(); return setSt({ s: "err", p: 0 }); }
        if (last) {
          const j = (await r.json().catch(() => ({}))) as { id?: string; error?: string };
          if (j.error === "convert") convErr = true;
          if (j.id) done.push({ id: j.id, name: file.name, replaced: !!row.rep, changes: row.changes, skip: row.skip });
        }
      }
    }
    onDone();
    const go = done.filter((x) => !x.skip);
    if (nt.on && go.length) {
      const j = await sendNotam(go.map(({ skip: _s, ...x }) => x));
      if (!j) return setSt({ s: "notam-err", p: 0 });
      onDone();
      return setSt({ s: convErr ? "conv-err" : "ok", p: 100, r: j.ref, posted: j.posted });
    }
    setSt({ s: convErr ? "conv-err" : "ok", p: 100 });
  };
  const working = st.s === "up" || st.s === "conv" || st.s === "notam";
  const flagOn = async (r: Row) => {
    const e = r.ex ?? (r.rep ? all.find((x) => x.id === r.rep!.id) : undefined);
    const body = e ? { op: "flag", id: e.id, kind: e.book ? "book" : "file", flag: "cadets", on: true } : { op: "flag", id: `dir:${where}`, kind: "dir", flag: "cadets", on: true };
    const res = await fetch("/api/zone/pubs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (res?.ok) onDone();
  };
  const title = existing ? U.announceT : replace ? (lang === "en" ? `New revision of “${replace.name}”` : `Nuova revisione di «${replace.name}»`) : at ? (lang === "en" ? `Upload to ${at.replace(/\//g, " › ")}` : `Carica in ${at.replace(/\//g, " › ")}`) : (lang === "en" ? "Upload to Publications" : "Carica in Pubblicazioni");
  const btn = existing ? U.only : !nt.on ? U.send : rows.length > 1 ? fill(U.sendNn, { n: rows.length }) : U.sendN;
  const status = st.s === "up" ? fill(U.sending, { f: bare(st.f ?? ""), p: st.p }) : st.s === "conv" ? U.convert : st.s === "notam" ? U.notamSending
    : st.s === "ok" ? (st.r ? fill(existing ? U.sentOnly : st.posted ? U.doneN : U.doneNoPost, { r: st.r }) : U.done) : "";

  return (
    <div className="zcard pupl">
      <h4>{title}</h4>
      {!replace && !at && !existing && <label>{U.sec}
        {nd === null
          ? <select value={dir} onChange={(e) => (e.target.value === "+" ? setNd("") : setDir(e.target.value))}>{d.dirs.map((x) => <option key={x.path} value={x.path}>{x.path.replace(/\//g, " / ")}</option>)}<option value="+">{U.newSec}</option></select>
          : <input autoFocus value={nd} onChange={(e) => setNd(e.target.value)} placeholder={U.secName} />}
      </label>}
      {!existing && !rows.length && <div className="flab">{U.files}<DropPick lang={lang} multiple={!replace} label={U.pick} hint={U.any} onFiles={add} /></div>}
      {rows.length > 0 && <div className="nfiles">{rows.map((r) => {
        const nm = r.ex ? label(r.ex) : bare(r.file!.name);
        const ext = (/\.([a-z0-9]+)$/i.exec(r.ex?.name ?? r.file!.name)?.[1] ?? "").toUpperCase().slice(0, 4);
        return (
          <div key={r.k} className={`nfile${r.skip ? " skip" : ""}`}>
            <div className="nfr">
              <span className="nic">{r.ex?.book ? "DOC" : ext || "FILE"}</span>
              <b>{nm}</b>
              {r.file && <small className="meta">{(r.file.size / 1e6).toFixed(1)} MB</small>}
              {r.skip && <small className="meta">{U.skipped}</small>}
              {r.file && !replace && <button type="button" className={`nrep${r.rep ? " on" : ""}`} onClick={() => setPick(r.k)}>{r.rep ? <>{fill(U.replacing, { p: [r.rep.dir.replace(/\//g, " › "), r.rep.title].filter(Boolean).join(" › ") })}{r.rep.auto && <i> · {U.proposed}</i>}</> : U.replaces}</button>}
              {r.rep && r.file && !replace && <button type="button" className="nx" aria-label={U.unpick} title={U.unpick} onClick={() => set(r.k, { rep: null })}>✕</button>}
              {r.file && <label className={`ncls${r.cls ? " on" : ""}`} title={U.clsCad} data-guide="hangar-pubs/classified"><input type="checkbox" checked={r.cls} onChange={(e) => set(r.k, { cls: e.target.checked })} /> {U.cls}{r.cls && r.found && <i> · {r.found === "name" ? U.clsName : r.found === "header" ? U.clsHeader : r.found === "footer" ? U.clsFooter : U.clsText}</i>}</label>}
              {r.ex?.classified && <Classified />}
              {r.ex && <label className="nisrev"><input type="checkbox" checked={r.isRev} onChange={(e) => set(r.k, { isRev: e.target.checked })} /> {U.isRev}</label>}
              {!replace && !existing && <button type="button" className="ptb" onClick={() => setRows((rs) => rs.filter((x) => x.k !== r.k))}>{U.remove}</button>}
            </div>
            {r.file && isWord(r.file.name) && <div className="pupw nword">
              <label>{U.title}<input value={r.title} onChange={(e) => set(r.k, { title: e.target.value })} /></label>
              <label>{U.rev}<input value={r.rev} onChange={(e) => set(r.k, { rev: e.target.value })} /></label>
              <label>{U.date}<input value={r.date} onChange={(e) => set(r.k, { date: e.target.value })} placeholder="29/04/2025" /></label>
              <small className="meta wide">{U.wordAuto}</small>
            </div>}
            {(r.rep || r.isRev) && <label className="nchg">{rows.length > 1 ? fill(U.changesOf, { n: nm }) : U.changes}
              <textarea rows={2} value={r.changes} onChange={(e) => set(r.k, { changes: e.target.value })} placeholder={wordRep(r) || r.ex?.book ? U.changesWord : ""} />
            </label>}
          </div>
        );
      })}</div>}
      {rows.length > 0 && !replace && !existing && <DropPick lang={lang} multiple inline label={U.more} onFiles={add} />}

      <div className="nbox">
        {!existing && <label className="nhead"><input type="checkbox" className="pswitch" checked={nt.on} onChange={(e) => setNt({ ...nt, on: e.target.checked })} /> <b>{rows.length > 1 ? fill(U.notamN, { n: inN.length }) : U.notam}</b>{ch && <span className="chip on">#{ch.name}</span>}</label>}
        {existing && ch && <p className="nhead"><b>{U.announceT}</b><span className="chip on">#{ch.name}</span></p>}
        {(nt.on || existing) && <>
          {!ch && <p className="meta">{U.noCh}</p>}
          {rows.length === 1 && !rows[0].rep && !rows[0].isRev && null}
          <label className="nlab"><span>{U.notes} <em>{U.opt}</em></span><input value={nt.notes} maxLength={600} onChange={(e) => setNt({ ...nt, notes: e.target.value })} /></label>
          <div className="nsw">
            <label><input type="checkbox" className="pswitch" checked={nt.temp} onChange={(e) => setNt({ ...nt, temp: e.target.checked })} /> {U.temp}</label>
            <label title={U.mustD}><input type="checkbox" className="pswitch" checked={nt.must} onChange={(e) => setNt({ ...nt, must: e.target.checked })} /> {U.must}</label>
          </div>
          <div className="nlab">{U.tag}
            <div className="chips">
              {(["none", "agg", "cad"] as const).map((v) => (
                <button key={v} type="button" className={`chip${tag === v ? " on" : ""}`} disabled={v === "cad" && !cadAll} title={v === "cad" && !cadAll ? U.cadOnly : undefined} onClick={() => setNt({ ...nt, tag: v })}>{v === "none" ? U.none : v === "agg" ? "@Aggressor" : "+ @Cadetti"}</button>
              ))}
            </div>
          </div>
          {ch?.cadets && (() => {
            const hid = rows.filter((r) => !r.skip && !r.cls && !cadetOk(r));
            const cls = rows.filter((r) => !r.skip && r.cls);
            const nm = (r: Row) => (r.ex ? label(r.ex) : bare(r.file!.name));
            const clsWarn = cls.length > 0 && (
              <div className="warn nwarn">
                <span>⚠ {fill(U.clsWarn, { c: ch.name })}</span>
                <ul>{cls.map((r) => <li key={r.k}>{nm(r)}<Classified />{(rows.length > 1 || existing) && <button type="button" className="ptb" onClick={() => set(r.k, { skip: true })}>{U.skip}</button>}</li>)}</ul>
              </div>
            );
            if (!hid.length) return clsWarn || null;
            return (<>{clsWarn}
              <div className="warn nwarn">
                <span>⚠ {fill(hid.length === 1 ? U.cadWarn : U.cadWarnN, { c: ch.name, f: nm(hid[0]) })}</span>
                {hid.length > 1 && <ul>{hid.map((r) => <li key={r.k}>{nm(r)}<button type="button" className="ptb" onClick={() => set(r.k, { skip: true })}>{U.skip}</button></li>)}</ul>}
                <span><button type="button" className="ptb" onClick={() => hid.forEach(flagOn)}>{hid.length === 1 ? U.makeVis : U.makeVisN}</button>{hid.length === 1 && rows.length > 1 && <button type="button" className="ptb" onClick={() => set(hid[0].k, { skip: true })}>{U.skip}</button>}</span>
              </div>
            </>);
          })()}
          <p className="nlab">{U.prev}</p>
          <NotamPreview x={preview} tag={tag} channel={ch?.name} />
        </>}
      </div>

      <p className="wrow">
        <button type="button" className="btn s" disabled={(!existing && (!rows.length || !where)) || (!!existing && !inN.length) || working || st.s === "ok"} onClick={send}>{btn}</button>
        <button type="button" className="btn s o" onClick={() => { stop.current = true; onClose(); }}>{U.cancel}</button>
        <span className="meta">{status}</span>
        {(st.s === "err" || st.s === "conv-err" || st.s === "big" || st.s === "notam-err") && <span className="warn">{st.s === "err" ? U.fail : st.s === "big" ? U.big : st.s === "notam-err" ? U.failNotam : U.failConv}</span>}
      </p>
      {pick !== null && <Picker U={U} d={d} all={all} start={where} forName={bare(rows.find((r) => r.k === pick)?.file?.name ?? "")} sel={rows.find((r) => r.k === pick)?.rep?.id}
        onPick={(e) => { set(pick, { rep: repOf(e) }); setPick(null); }} onClose={() => setPick(null)} />}
    </div>
  );
}

/** The window to choose the file a new one replaces: the folders of Pubblicazioni, an eye for the preview. */
function Picker({ U, d, all, start, forName, sel: first, onPick, onClose }: { U: Ux; d: PubIndex; all: Entry[]; start: string; forName: string; sel?: string; onPick: (e: Entry) => void; onClose: () => void }) {
  const [path, setPath] = useState(start);
  const [sel, setSel] = useState<string | undefined>(first);
  const [eye, setEye] = useState<string | undefined>(first);
  const [q, setQ] = useState("");
  const dirs = useMemo(() => [...new Set([...d.dirs.map((x) => x.path), ...all.map((e) => e.dir)].filter(Boolean))], [d, all]);
  const kids = dirs.filter((p) => (path ? p.startsWith(`${path}/`) && !p.slice(path.length + 1).includes("/") : !p.includes("/"))).sort();
  const w = q.trim().toLowerCase();
  const list = w.length >= 2 ? all.filter((e) => `${label(e)} ${e.name}`.toLowerCase().includes(w)) : all.filter((e) => e.dir === path);
  const count = (p: string) => all.filter((e) => e.dir === p || e.dir.startsWith(`${p}/`)).length;
  const s = all.find((e) => e.id === sel), v = all.find((e) => e.id === eye);
  const kind = v && !v.book ? viewOf(v.name) : null;
  return (
    <div className="opmodal" role="dialog" aria-modal aria-label={U.pickT} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="opmodal-box wide npick">
        <div className="vh"><b>{U.pickT}</b><span className="meta">{fill(U.pickFor, { n: forName })}</span><button type="button" className="x" onClick={onClose} aria-label={U.cancel}>×</button></div>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={U.search} />
        {w.length < 2 && <p className="ncrumb meta">{["Pubblicazioni", ...path.split("/").filter(Boolean)].map((x, i, a) => (
          <span key={i}>{i > 0 && " › "}<button type="button" className={i === a.length - 1 ? "on" : ""} onClick={() => setPath(a.slice(1, i + 1).join("/"))}>{x}</button></span>
        ))}</p>}
        <div className="npb">
          <div className="npl">
            {w.length < 2 && path && <button type="button" className="npi dir" onClick={() => setPath(path.split("/").slice(0, -1).join("/"))}><span className="nic dir">‹</span><span>{U.up}</span></button>}
            {w.length < 2 && kids.map((p) => <button key={p} type="button" className="npi dir" onClick={() => setPath(p)}><span className="nic dir">▸</span><span>{p.split("/").pop()}</span><small className="meta">{fill(U.files_n, { n: count(p) })}</small></button>)}
            {list.map((e) => (
              <div key={e.id} className={`npi${sel === e.id ? " sel" : ""}`} onDoubleClick={() => onPick(e)}>
                <button type="button" className="npn" onClick={() => setSel(e.id)}><span className="nic">{e.book ? "DOC" : (/\.([a-z0-9]+)$/i.exec(e.name)?.[1] ?? "").toUpperCase().slice(0, 4)}</span><span>{label(e)}{e.classified && <Classified />}{w.length >= 2 && <small className="meta"> · {e.dir.replace(/\//g, " › ")}</small>}</span>
                  <small className="meta">{e.book?.rev ? `rev ${e.book.rev}` : e.date ? new Date(e.date).toLocaleDateString("it-IT") : ""}</small></button>
                <button type="button" className={`neye${eye === e.id ? " on" : ""}`} aria-label={U.eye} title={U.eye} onClick={() => setEye(e.id)}>👁</button>
              </div>
            ))}
            {w.length < 2 && !kids.length && !list.length && <p className="meta">{U.empty}</p>}
          </div>
          <div className="npr">
            {!v ? <p className="meta">{U.noPrev}</p>
              : v.book ? (v.book.pdf ? <iframe src={fileUrl(v.book.pdf, true)} title={label(v)} /> : <div className="nbookp"><b>{v.book.title}</b><span className="meta">{U.book}{v.book.rev ? ` · rev ${v.book.rev}` : ""}</span><a className="btn s o" href={`/it/zona/pubblicazioni/${v.book.key}`} target="_blank" rel="noopener noreferrer">{U.openBook}</a></div>)
              : kind === "image" ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={fileUrl(v.id, true)} alt={label(v)} />
              : kind ? <iframe src={fileUrl(v.id, true)} title={label(v)} /> : <p className="meta">{U.noView}</p>}
          </div>
        </div>
        <p className="wrow"><button type="button" className="btn s o" onClick={onClose}>{U.cancel}</button><button type="button" className="btn s" disabled={!s} onClick={() => s && onPick(s)}>{fill(U.select, { n: s ? label(s) : "" })}</button></p>
      </div>
    </div>
  );
}
