"use client";
// Drop zone + button for every file upload of the site (Tommy 10/12/2026): drag the files on it
// or click the button to choose them. Same dashed box as Media, red while files are over it.
// `inline` is the small version for tight rows (file slots, Intel photos, toolbars).
import { useRef, useState, type ReactNode } from "react";

const TX = {
  it: { one: "Trascina qui il file", many: "Trascina qui i file", or: "o", release: "Rilascia per caricarlo", releaseN: "Rilascia per caricarli", drag: "trascina o" },
  en: { one: "Drop the file here", many: "Drop the files here", or: "or", release: "Drop to upload", releaseN: "Drop to upload", drag: "drop or" },
};

export function DropPick({ lang, label, accept, multiple, disabled, onFiles, inline, hint, className }: {
  lang: string; label: ReactNode; accept?: string; multiple?: boolean; disabled?: boolean; onFiles: (files: FileList) => void; inline?: boolean; hint?: ReactNode; className?: string;
}) {
  const L = TX[lang === "en" ? "en" : "it"];
  const [over, setOver] = useState(false);
  const inp = useRef<HTMLInputElement>(null);
  const take = (fs: FileList | null) => { if (fs?.length && !disabled) onFiles(fs); };
  const drag = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (!disabled) setOver(true); },
    // Leaving for a child of the box is not leaving the box (Tommy 11/12: it flickered).
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); },
  };
  const input = <input ref={inp} type="file" hidden accept={accept} multiple={multiple} disabled={disabled} onChange={(e) => { take(e.target.files); e.target.value = ""; }} />;
  const btn = <button type="button" className="btn s o" disabled={disabled} onClick={() => inp.current?.click()}>{label}</button>;
  if (inline) return (
    <span className={`dpick in${over ? " over" : ""}${className ? ` ${className}` : ""}`} {...drag}>
      {over ? <b>{multiple ? L.releaseN : L.release}</b> : <><span className="meta">⤓ {L.drag}</span>{btn}</>}
      {input}
    </span>
  );
  return (
    <div className={`mdrop dpick${over ? " over" : ""}${className ? ` ${className}` : ""}`} {...drag}>
      {over ? <p><b>{multiple ? L.releaseN : L.release}</b></p> : <p><b>{multiple ? L.many : L.one}</b> <span className="meta">{L.or}</span> {btn}</p>}
      {hint && <p className="meta">{hint}</p>}
      {input}
    </div>
  );
}
