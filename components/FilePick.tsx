"use client";
// File picker in the site's style (Tommy 9/12/2026): the browser's own "Choose File" is grey,
// in the browser's language and different on every system. Picking a file is an action, so the
// button is full red; the chosen name sits beside it.
import { useState } from "react";

export function FilePick({ lang, accept, multiple, disabled, onPick }: { lang: string; accept?: string; multiple?: boolean; disabled?: boolean; onPick: (files: FileList | null) => void }) {
  const [name, setName] = useState("");
  const en = lang === "en";
  return (
    <span className="fpick">
      <label className={`btn s${disabled ? " dis" : ""}`}>
        {en ? "Choose a file" : "Scegli il file"}
        <input type="file" hidden accept={accept} multiple={multiple} disabled={disabled} onChange={(e) => { const f = e.target.files; setName(f?.length ? (f.length === 1 ? f[0].name : `${f.length} file`) : ""); onPick(f); }} />
      </label>
      <span className="meta">{name || (en ? "no file chosen" : "nessun file scelto")}</span>
    </span>
  );
}
