"use client";
// Files the site can't show (Word, Excel, archives…): a popup asks before downloading
// (Tommy 14/12/2026, anteprima pubblicazioni-azioni-v1), instead of starting the download on click.
import { useEffect } from "react";

const L = {
  it: { title: "Anteprima non disponibile", q: "Questo tipo di file non si può vedere nel sito. Vuoi scaricarlo?", no: "Annulla", yes: "Scarica", close: "Chiudi" },
  en: { title: "Preview not available", q: "This kind of file can't be shown on the site. Do you want to download it?", no: "Cancel", yes: "Download", close: "Close" },
};
const KIND: Record<string, { it: string; en: string }> = {
  doc: { it: "Word", en: "Word" }, docx: { it: "Word", en: "Word" }, odt: { it: "Documento", en: "Document" }, rtf: { it: "Documento", en: "Document" },
  xls: { it: "Excel", en: "Excel" }, xlsx: { it: "Excel", en: "Excel" }, ods: { it: "Foglio di calcolo", en: "Spreadsheet" }, csv: { it: "Tabella", en: "Table" },
  ppt: { it: "PowerPoint", en: "PowerPoint" }, pptx: { it: "PowerPoint", en: "PowerPoint" }, zip: { it: "Archivio", en: "Archive" }, rar: { it: "Archivio", en: "Archive" }, "7z": { it: "Archivio", en: "Archive" },
  miz: { it: "Missione DCS", en: "DCS mission" }, trk: { it: "Traccia DCS", en: "DCS track" }, acmi: { it: "Tacview", en: "Tacview" }, lua: { it: "Script Lua", en: "Lua script" },
};
const size = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

export function AskDownload({ f, href, lang, onClose }: { f: { name: string; size?: number; dir?: string }; href: string; lang: string; onClose: () => void }) {
  const t = lang === "en" ? L.en : L.it;
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const ext = (/\.([a-z0-9]+)$/i.exec(f.name)?.[1] ?? "").toLowerCase();
  const sub = [KIND[ext]?.[lang === "en" ? "en" : "it"] ?? (ext ? ext.toUpperCase() : ""), f.size ? size(f.size) : "", f.dir ? f.dir.replace(/\//g, " › ") : ""].filter(Boolean).join(" · ");
  return (
    <div className="opmodal" role="dialog" aria-modal aria-label={t.title} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="opmodal-box nodlbox">
        <h3>{t.title}</h3>
        <div className="nodl"><span className="ext">{ext.slice(0, 4) || "file"}</span><div><b>{f.name}</b>{sub && <span className="meta">{sub}</span>}</div></div>
        <p>{t.q}</p>
        <div className="wrow"><button type="button" className="btn s o" onClick={onClose}>{t.no}</button><a className="btn s" href={href} download onClick={() => setTimeout(onClose, 0)}>{t.yes}</a></div>
      </div>
    </div>
  );
}
