"use client";
// Drop zone for a Tacview file (Tommy 10/12/2026): drag the .acmi / .zip.acmi on it or choose it
// from the computer. Same dashed box as the photo upload in Media, red while the file is over it.
// Once read it shows the file name, what was found in it and "Change".
import { useRef, useState, type ReactNode } from "react";

const TX = {
  it: { drop: "Trascina qui il Tacview", or: "o", choose: "Scegli dal computer", hint: ".acmi o .zip.acmi, così come lo salva Tacview", release: "Rilascia per caricarlo", change: "Cambia", discard: "Scarta", other: "o trascina qui un altro file" },
  en: { drop: "Drop the Tacview here", or: "or", choose: "Choose from the computer", hint: ".acmi or .zip.acmi, as Tacview saves it", release: "Drop to upload", change: "Change", discard: "Discard", other: "or drop another file here" },
};

export function TacDrop({ lang, name, info, disabled, onPick, onDiscard, texts, accept = ".acmi,.zip" }: { lang: string; name?: string | null; info?: ReactNode; disabled?: boolean; onPick: (f: File) => void; /** "Scarta" (Tommy 11/12): drop the file read and start again */ onDiscard?: () => void;
  /** The same box for other files (Stats DCS, Tommy 14/12): its own words and file types. */ texts?: Partial<(typeof TX)["it"]>; accept?: string }) {
  const L = { ...TX[lang === "en" ? "en" : "it"], ...texts };
  const [over, setOver] = useState(false);
  const inp = useRef<HTMLInputElement>(null);
  const take = (fs: FileList | null) => { const f = fs?.[0]; if (f && !disabled) onPick(f); };
  const input = <input ref={inp} type="file" hidden accept={accept} disabled={disabled} onChange={(e) => { take(e.target.files); e.target.value = ""; }} />;
  const drag = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (!disabled) setOver(true); },
    // Leaving for a child of the box is not leaving the box (Tommy 11/12: it flickered).
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); },
  };
  if (name && !over) return (
    <div className="mdrop tdrop done" {...drag}>
      <span className="tok" aria-hidden>✓</span>
      <span className="tname"><b>{name}</b>{info && <small className="meta">{info}</small>}{onDiscard && <small className="meta">{L.other}</small>}</span>
      <span className="tacts">
        <button type="button" className="btn s o" disabled={disabled} onClick={() => inp.current?.click()}>{L.change}</button>
        {onDiscard && <button type="button" className="btn s o" disabled={disabled} onClick={onDiscard}>{L.discard}</button>}
      </span>
      {input}
    </div>
  );
  return (
    <div className={`mdrop tdrop${over ? " over" : ""}`} {...drag}>
      <svg className="tarr" width="26" height="26" viewBox="0 0 24 24" aria-hidden><path d="M12 3v13m0 0-5-5m5 5 5-5M4 20h16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      {over ? <p><b>{L.release}</b></p> : <p><b>{L.drop}</b> <span className="meta">{L.or}</span> <button type="button" className="btn s o" disabled={disabled} onClick={() => inp.current?.click()}>{L.choose}</button></p>}
      <p className="meta">{L.hint}</p>
      {input}
    </div>
  );
}
