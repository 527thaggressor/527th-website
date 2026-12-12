"use client";
import { useEffect, useRef, useState } from "react";
import { TASKS, taskText } from "@/lib/ops";
import type { Lang } from "@/lib/i18n";
import { usePopPos } from "./usePopPos";

const GROUPS = { it: { type: "Scrivi il ruolo", other2: "Altro…", title: "Ruolo" }, en: { type: "Type the role", other2: "Other…", title: "Role" } };

/** Role (task) menu, one list in the OM order (not grouped, Tommy 6/12), with a short description of each one on hover (Tommy 6/12), plus "Altro…" typed by hand. */
export function TaskPicker({ value, onChange, lang }: { value: string; onChange: (v: string) => void; lang: Lang }) {
  const G = GROUPS[lang];
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(value);
  const [free, setFree] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pos = usePopPos(open, box, 480);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const known = TASKS.some((t) => t.id === value);
  if (free || (value && !known)) return (
    <div className="tsk">
      <input value={value} autoFocus={free} placeholder={G.type} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="x" aria-label="↺" onClick={() => { setFree(false); onChange("STRIKE"); }}>↺</button>
    </div>
  );
  return (
    <div className="tsk" ref={box}>
      <button type="button" className="csm-btn" title={taskText(value, lang)} onClick={() => setOpen(!open)} aria-expanded={open}>{value || "—"} <span aria-hidden>▾</span></button>
      {open && (
        <div className="tsk-pop" role="listbox" style={pos}>
          <p className="sheet-h"><b>{G.title}</b><button type="button" className="x" aria-label="×" onClick={() => setOpen(false)}>×</button></p>
          <div className="tsk-list">
            {TASKS.map((t) => (
              <button type="button" role="option" aria-selected={t.id === value} key={t.id} className={t.id === value ? "on" : ""} title={lang === "en" ? t.en : t.it}
                onMouseEnter={() => setHover(t.id)} onFocus={() => setHover(t.id)} onClick={() => { onChange(t.id); setOpen(false); }}>{t.id}<small>{lang === "en" ? t.en : t.it}</small></button>
            ))}
            <button type="button" className="tsk-other" onClick={() => { setFree(true); setOpen(false); onChange(""); }}>{G.other2}</button>
          </div>
          <div className="tsk-desc"><b>{hover}</b><p>{taskText(hover, lang)}</p></div>
        </div>
      )}
    </div>
  );
}
