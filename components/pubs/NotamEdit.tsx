"use client";
// Modifica NOTAM (Tommy 18/12/2026, preview modifica-notam-v1): from the ⋯ menu of any file of a
// NOTAM, the publishers correct it. Same number, section, date and time, files and tag; what can be
// corrected: what changes in each replaced file, the notes, temporary and mandatory reading. The
// same Discord message is updated (Discord shows "(modificato)" and pings nobody again).
import { useEffect, useState } from "react";
import { NotamPreview, useNotams, type NotamItem } from "./Notams";
import type { Notam } from "@/lib/notam-text";

const EX = {
  it: { title: "Modifica NOTAM {r}", files: "{n} file", by: "emesso da {b}", newRev: "nuova revisione", changes: "Modifiche", changesOf: "Modifiche · {n}",
    changesWord: "Se lo lasci vuoto prendo l'ultima riga della «Lista revisioni» del Word.", notes: "Note", opt: "facoltativo", temp: "Temporaneo", must: "Lettura obbligatoria",
    mustD: "accende anche le ricevute di lettura dei manuali", tagNote: "Il tag non si può cambiare: Discord non avvisa di nuovo le persone taggate quando un messaggio viene modificato.",
    prev: "Anteprima del NOTAM", save: "Salva e aggiorna su Discord", saveSite: "Salva", cancel: "Annulla", saving: "Salvo…", done: "NOTAM {r} modificato ✓", doneNoPost: "NOTAM {r} modificato sul sito. Il messaggio su Discord non è stato aggiornato: controlla il canale e il bot.",
    gone: "Questo NOTAM non si trova più o è stato annullato.", fail: "Modifica non riuscita: riprova." },
  en: { title: "Edit NOTAM {r}", files: "{n} files", by: "issued by {b}", newRev: "new revision", changes: "Changes", changesOf: "Changes · {n}",
    changesWord: "Leave it empty and I take the last line of the Word file's revision list.", notes: "Notes", opt: "optional", temp: "Temporary", must: "Mandatory reading",
    mustD: "also turns on the read receipts of the manuals", tagNote: "The tag cannot be changed: Discord does not notify tagged people again when a message is edited.",
    prev: "NOTAM preview", save: "Save and update on Discord", saveSite: "Save", cancel: "Cancel", saving: "Saving…", done: "NOTAM {r} corrected ✓", doneNoPost: "NOTAM {r} corrected on the site. The Discord message was not updated: check the channel and the bot.",
    gone: "This NOTAM no longer exists or was withdrawn.", fail: "Edit failed: try again." },
};
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));

export function NotamEdit({ lang, nref, channel, onClose, onDone }: { lang: string; nref: string; channel?: string; onClose: () => void; onDone: () => void }) {
  const E = EX[lang === "en" ? "en" : "it"];
  const list = useNotams(false);
  const x: NotamItem | null = Array.isArray(list) ? list.find((n) => n.ref === nref && !n.cancelled) ?? null : null;
  const [f, setF] = useState<{ notes: string; temp: boolean; must: boolean; changes: Record<string, string> } | null>(null);
  const [st, setSt] = useState<"" | "busy" | "ok" | "nopost" | "err">("");
  useEffect(() => {
    if (x && !f) setF({ notes: x.notes, temp: x.temp, must: x.must, changes: Object.fromEntries(x.files.filter((y) => y.kind === "rev").map((y) => [y.id, y.changes])) });
  }, [x, f]);
  if (list === null) return <div className="zcard pupl"><p className="meta">…</p></div>;
  if (!x || !f) return <div className="zcard pupl"><p className="warn">{E.gone}</p><p className="wrow"><button type="button" className="btn s o" onClick={onClose}>{E.cancel}</button></p></div>;

  const [, no, yy] = x.ref.split("/");
  const preview: Notam = {
    n: Number(no), y: Number(yy), sec: x.sec, at: x.at, temp: f.temp, must: f.must, tag: x.tag ?? "none", notes: f.notes, by: x.by, classified: x.files.some((y) => y.classified),
    files: x.files.map((y) => ({ id: y.id, name: y.name, kind: y.kind, rev: y.rev || undefined, changes: (y.kind === "rev" ? f.changes[y.id] : y.changes) || undefined })),
  };
  const revs = x.files.filter((y) => y.kind === "rev");
  const save = async () => {
    setSt("busy");
    const r = await fetch("/api/zone/pubs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "notam-edit", ref: x.ref, ...f }) }).catch(() => null);
    const j = r?.ok ? ((await r.json().catch(() => null)) as { posted?: boolean | null } | null) : null;
    if (!j) { setSt("err"); return; }
    setSt(j.posted === false ? "nopost" : "ok");
    onDone();
  };
  const dtg = new Date(x.at);
  const p = (n: number) => String(n).padStart(2, "0");
  const when = `${p(dtg.getUTCFullYear() % 100)}${p(dtg.getUTCMonth() + 1)}${p(dtg.getUTCDate())} ${p(dtg.getUTCHours())}${p(dtg.getUTCMinutes())}Z`;
  return (
    <div className="zcard pupl nedit">
      <h4>{fill(E.title, { r: x.ref })}</h4>
      <p className="meta"><b>{x.sec}</b> · {when} · <b>{x.files.length === 1 ? x.files[0].name : fill(E.files, { n: x.files.length })}</b> · {fill(E.by, { b: x.by })}</p>
      {revs.length > 0 && <div className="nfiles">{revs.map((y) => (
        <div key={y.id} className="nfile">
          <div className="nfr"><span className="nic">{y.key ? "DOC" : "FILE"}</span><b>{y.name}</b><small className="meta">{E.newRev}</small></div>
          <label className="nchg">{x.files.length > 1 ? fill(E.changesOf, { n: y.name }) : E.changes}
            <textarea rows={2} value={f.changes[y.id] ?? ""} maxLength={600} placeholder={y.key ? E.changesWord : ""} onChange={(e) => setF({ ...f, changes: { ...f.changes, [y.id]: e.target.value } })} />
          </label>
        </div>
      ))}</div>}
      <div className="nbox">
        <label className="nlab"><span>{E.notes} <em>{E.opt}</em></span><input value={f.notes} maxLength={600} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
        <div className="nsw">
          <label><input type="checkbox" className="pswitch" checked={f.temp} onChange={(e) => setF({ ...f, temp: e.target.checked })} /> {E.temp}</label>
          <label title={E.mustD}><input type="checkbox" className="pswitch" checked={f.must} onChange={(e) => setF({ ...f, must: e.target.checked })} /> {E.must}</label>
        </div>
        {(x.tag ?? "none") !== "none" && <p className="meta">{E.tagNote}</p>}
        <p className="nlab">{E.prev}</p>
        <NotamPreview x={preview} tag={x.tag ?? "none"} channel={channel} />
      </div>
      <p className="wrow">
        <button type="button" className="btn s" disabled={st === "busy" || st === "ok" || st === "nopost"} onClick={save}>{st === "busy" ? E.saving : channel ? E.save : E.saveSite}</button>
        <button type="button" className="btn s o" onClick={onClose}>{E.cancel}</button>
        {(st === "ok" || st === "nopost") && <span className={st === "ok" ? "meta" : "warn"}>{fill(st === "ok" ? E.done : E.doneNoPost, { r: x.ref })}</span>}
        {st === "err" && <span className="warn">{E.fail}</span>}
      </p>
    </div>
  );
}
