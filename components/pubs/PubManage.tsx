"use client";
// Hangar › "Gestisci pubblicazioni" (Tommy 8/12/2026): officers, warrants and instructors.
// The sections are the folders of Hangar › Pubblicazioni on Drive (that folder is not in the
// Hangar's file browser). Any file can be uploaded into a section, as if dropped on Drive;
// Word files also become manuals split into paragraphs. Per file: read receipts (manuals),
// visible to cadets, new revision; whole folders can be opened to cadets too.
import { DropPick } from "@/components/DropPick";
import { useRef, useState } from "react";
import { usePubIndex, FileLink, Viewer, PX, type PubIndex } from "./Pubs";
import type { HangarFile } from "@/lib/ftp";

const MX = {
  it: { lead: "Officer, warrant e instructor. Le sezioni sono le cartelle di Hangar › Pubblicazioni sul Drive.", drive: "Apri la cartella sul Drive", up: "Carica in Pubblicazioni", newRev: "Nuova revisione", newRevOf: "Nuova revisione di «{n}»",
    sec: "Sezione", newSec: "+ Nuova sezione…", secName: "Nome della nuova sezione (o Sezione/Sottosezione)", file: "File", any: "Qualsiasi file: PDF, Word, Excel, immagini… I Word diventano manuali divisi in paragrafi.",
    title: "Titolo", rev: "Revisione", date: "Data di uscita", note: "Cosa cambia", auto: "Se li lasci vuoti li leggo dalla tabella delle revisioni del documento.", send: "Carica", cancel: "Annulla", sending: "Caricamento… {p}%", convert: "Divido il Word in paragrafi…",
    done: "Caricato ✓", fail: "Caricamento non riuscito: riprova.", failConv: "File caricato, ma non sono riuscito a dividerlo in paragrafi.", driveOff: "Per caricare serve il collegamento del sito al Drive del 527 (lo script dei debrief).",
    pub: "Pubblicazione", revCol: "Revisione", receipts: "Ricevute di lettura", cadets: "Visibile ai cadetti", folder: "cartella", all: "tutta la sezione", book: "Word, diviso in paragrafi", split: "Dividi in paragrafi", names: "Titolo e codice", redo: "Ridividi dal Word", code: "Codice", save: "Salva", del: "Elimina", delSure: "Spostarlo nel cestino del Drive?", yes: "Sì, elimina",
    none: "La cartella Hangar › Pubblicazioni non c'è ancora: crea la prima sezione e la faccio io.", create: "Crea", empty: "Sezione vuota.", err: "Non riuscito: riprova.", big: "Troppo grande: massimo 100 MB (mod e livree vanno sull'FTP)." },
  en: { lead: "Officers, warrants and instructors. The sections are the folders of Hangar › Pubblicazioni on Drive.", drive: "Open the folder on Drive", up: "Upload to Publications", newRev: "New revision", newRevOf: "New revision of “{n}”",
    sec: "Section", newSec: "+ New section…", secName: "Name of the new section (or Section/Subsection)", file: "File", any: "Any file: PDF, Word, Excel, pictures… Word files become manuals split into paragraphs.",
    title: "Title", rev: "Revision", date: "Release date", note: "What changes", auto: "Leave them empty and I read them from the document's revision table.", send: "Upload", cancel: "Cancel", sending: "Uploading… {p}%", convert: "Splitting the Word file into paragraphs…",
    done: "Uploaded ✓", fail: "Upload failed: try again.", failConv: "File uploaded, but I couldn't split it into paragraphs.", driveOff: "Uploading needs the site's link to the 527 Drive (the debrief script).",
    pub: "Publication", revCol: "Revision", receipts: "Read receipts", cadets: "Visible to cadets", folder: "folder", all: "whole section", book: "Word, split into paragraphs", split: "Split into paragraphs", names: "Title and code", redo: "Split again from Word", code: "Code", save: "Save", del: "Delete", delSure: "Move it to the Drive bin?", yes: "Yes, delete",
    none: "The Hangar › Pubblicazioni folder isn't there yet: create the first section and I'll make it.", create: "Create", empty: "Empty section.", err: "Didn't work: try again.", big: "Too big: 100 MB at most (mods and liveries go on the FTP)." },
};
const CHUNK = 3.5 * 1024 * 1024;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));

export function PubManage({ lang }: { lang: string }) {
  const M = MX[lang === "en" ? "en" : "it"], L = PX[lang === "en" ? "en" : "it"];
  const [d, reload] = usePubIndex();
  const [form, setForm] = useState<{ replace?: { id: string; name: string; dir: string } } | null>(null);
  const [view, setView] = useState<HangarFile | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [ask, setAsk] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [names, setNames] = useState<{ key: string; title: string; code: string } | null>(null);
  const post = async (body: Record<string, unknown>) => (await fetch("/api/zone/pubs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null))?.ok;
  if (d === null) return <p className="meta">…</p>;
  if (d === "off" || d === "err") return <p className="meta">{d === "off" ? L.off : L.err}</p>;
  const act = async (k: string, body: Record<string, unknown>) => { setBusy(k); setNote(""); if (!(await post(body))) setNote(M.err); setBusy(null); reload(); };
  const sw = (k: string, on: boolean, body: Record<string, unknown>) => (
    <input type="checkbox" className="pswitch" checked={on} disabled={busy === k} onChange={(e) => act(k, { ...body, on: e.target.checked })} aria-label={k} />
  );
  const tops = [...new Set(d.dirs.map((x) => x.path.split("/")[0]))];
  const rows = (top: string) => {
    const under = (dir: string) => dir === top || dir.startsWith(`${top}/`);
    const sub = (dir: string) => (dir === top ? "" : `${dir.slice(top.length + 1)} / `);
    return [
      ...d.books.filter((b) => under(b.dir)).map((b) => [
        <tr key={b.key}>
          <td><span className="meta">{sub(b.dir)}</span><b>{b.title}</b><span className="ptag">{M.book}</span></td>
          <td>{[b.rev, b.date].filter(Boolean).join(" · ") || "—"}</td>
          <td className="c">{sw(`r${b.key}`, b.receipts, { op: "flag", id: b.driveId, kind: "book", flag: "receipts" })}</td>
          <td className="c">{sw(`c${b.key}`, b.cadets, { op: "flag", id: b.driveId, kind: "book", flag: "cadets" })}</td>
          <td className="pact"><button type="button" disabled={busy === `i${b.driveId}`} onClick={() => act(`i${b.driveId}`, { op: "import", id: b.driveId, name: b.name, dir: b.dir })}>{busy === `i${b.driveId}` ? "…" : M.redo}</button><button type="button" onClick={() => setNames(names?.key === b.key ? null : { key: b.key, title: b.title, code: b.code })}>{M.names}</button><button type="button" onClick={() => setForm({ replace: { id: b.driveId, name: b.name, dir: b.dir } })}>{M.newRev}</button>{d.staff && del(b.driveId, b.name)}</td>
        </tr>,
        names?.key === b.key && (
          <tr key={`n${b.key}`} className="pnames"><td colSpan={5}>
            <form onSubmit={(e) => { e.preventDefault(); const n = names; setNames(null); act(`n${b.key}`, { op: "names", key: n.key, title: n.title, code: n.code }); }}>
              <label>{M.title}<input value={names.title} maxLength={200} required onChange={(e) => setNames({ ...names, title: e.target.value })} /></label>
              <label>{M.code}<input value={names.code} maxLength={40} onChange={(e) => setNames({ ...names, code: e.target.value })} /></label>
              <button type="submit" className="btn s">{M.save}</button><button type="button" className="btn s o" onClick={() => setNames(null)}>{M.cancel}</button>
            </form>
          </td></tr>
        ),
      ]).flat().filter(Boolean),
      ...d.files.filter((f) => under(f.dir)).map((f) => (
        <tr key={f.path}>
          <td><span className="meta">{sub(f.dir)}</span><FileLink f={f} onView={setView} /></td>
          <td>—</td>
          <td className="c">—</td>
          <td className="c">{sw(`c${f.path}`, f.cadets, { op: "flag", id: f.path, kind: "file", flag: "cadets" })}</td>
          <td className="pact">
            {f.word && <button type="button" className="psplit" disabled={busy === `i${f.path}`} onClick={() => act(`i${f.path}`, { op: "import", id: f.path, name: f.name, dir: f.dir })}>{busy === `i${f.path}` ? "…" : M.split}</button>}
            <button type="button" onClick={() => setForm({ replace: { id: f.path, name: f.name, dir: f.dir } })}>{M.newRev}</button>{d.staff && del(f.path, f.name)}
          </td>
        </tr>
      )),
    ];
  };
  const del = (id: string, name: string) => ask === id
    ? <span className="pdel"><span className="warn">{M.delSure}</span><button type="button" className="btn s danger" onClick={() => { setAsk(null); act(`d${id}`, { op: "trash", id, name }); }}>{M.yes}</button><button type="button" className="btn s o" onClick={() => setAsk(null)}>×</button></span>
    : <button type="button" className="pdelb" onClick={() => setAsk(id)}>{M.del}</button>;
  return (
    <div className="pman">
      <div className="htool">
        <p className="meta">{M.lead}</p>
        {d.folder && <a className="btn s o" href={d.folder.url} target="_blank" rel="noopener noreferrer">{M.drive} ↗</a>}
        <button type="button" className="btn s" onClick={() => setForm(form ? null : {})} disabled={!d.write} title={d.write ? undefined : M.driveOff}>{M.up}</button>
      </div>
      {!d.write && <p className="meta">{M.driveOff}</p>}
      {form && <Upload lang={lang} key={form.replace?.id ?? "new"} M={M} d={d} replace={form.replace} onClose={() => setForm(null)} onDone={reload} />}
      {note && <p className="warn">{note}</p>}
      {!d.folder ? <NewSection M={M} onDone={reload} /> : (
        <div className="tblwrap"><table className="admtbl ptbl">
          <thead><tr><th>{M.pub}</th><th>{M.revCol}</th><th className="c">{M.receipts}</th><th className="c">{M.cadets}</th><th /></tr></thead>
          <tbody>{tops.map((top) => {
            const dk = `dir:${top}`, on = !!d.dirs.find((x) => x.path === top)?.cadets;
            const r = rows(top);
            return [
              <tr key={dk} className="psecr"><td colSpan={3}>📁 {top} <small className="meta">· {M.all}</small></td><td className="c"><span title={M.all}>{sw(`c${dk}`, on, { op: "flag", id: dk, kind: "dir", flag: "cadets" })}</span></td><td /></tr>,
              ...(r.length ? r : [<tr key={`${dk}-e`}><td colSpan={5} className="meta">{M.empty}</td></tr>]),
            ];
          })}</tbody>
        </table></div>
      )}
      {view && <Viewer f={view} L={L} onClose={() => setView(null)} />}
    </div>
  );
}

function NewSection({ M, onDone }: { M: (typeof MX)["it"]; onDone: () => void }) {
  const [v, setV] = useState("");
  const [st, setSt] = useState<"" | "busy" | "err">("");
  const go = async () => {
    setSt("busy");
    const r = await fetch("/api/zone/pubs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "mkdir", path: v }) }).catch(() => null);
    if (r?.ok) { setV(""); setSt(""); onDone(); } else setSt("err");
  };
  return <div className="zcard"><p className="meta">{M.none}</p><p className="wrow"><input value={v} onChange={(e) => setV(e.target.value)} placeholder={M.secName} /><button type="button" className="btn s" disabled={!v.trim() || st === "busy"} onClick={go}>{M.create}</button></p>{st === "err" && <p className="warn">{M.err}</p>}</div>;
}

function Upload({ M, lang, d, replace, onClose, onDone }: { M: (typeof MX)["it"]; lang: string; d: PubIndex; replace?: { id: string; name: string; dir: string }; onClose: () => void; onDone: () => void }) {
  const [dir, setDir] = useState(replace?.dir ?? d.dirs[0]?.path ?? "");
  const [nd, setNd] = useState<string | null>(d.dirs.length ? null : "");
  const [file, setFile] = useState<File | null>(null);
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
      <h4>{replace ? fill(M.newRevOf, { n: replace.name }) : M.up}</h4>
      {!replace && <label>{M.sec}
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
