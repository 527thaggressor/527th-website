"use client";
// Site-styled dropdown for the statistics filters, in place of the browser's own <select>.
import { useEffect, useRef, useState } from "react";

export type DdItem = { v: string; t: string } | { g: string; items: { v: string; t: string }[] };

export function Dropdown({ value, onChange, items, small, label }: { value: string; onChange: (v: string) => void; items: DdItem[]; small?: boolean; label?: string }) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(-1);
  const ref = useRef<HTMLDivElement>(null);
  const flat = items.flatMap((x) => ("g" in x ? x.items : [x]));
  const cur = flat.find((x) => x.v === value) ?? flat[0];
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const pick = (v: string) => { onChange(v); setOpen(false); };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return setOpen(false);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) { setOpen(true); setHi(flat.indexOf(cur)); return; }
      setHi((h) => (h + (e.key === "ArrowDown" ? 1 : -1) + flat.length) % flat.length);
    }
    if ((e.key === "Enter" || e.key === " ") && open && hi >= 0) { e.preventDefault(); pick(flat[hi].v); }
  };
  const opt = (o: { v: string; t: string }) => {
    const i = flat.indexOf(o);
    return <li key={o.v} role="option" aria-selected={o.v === cur?.v} className={`${o.v === cur?.v ? "sel" : ""}${i === hi ? " hv" : ""}`} onMouseEnter={() => setHi(i)} onClick={() => pick(o.v)}>{o.t}</li>;
  };
  return (
    <div ref={ref} className={`sdd${small ? " sm" : ""}${open ? " open" : ""}`}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => { setOpen(!open); setHi(flat.indexOf(cur)); }} onKeyDown={key}>
        <span>{cur?.t}</span>
        <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
      </button>
      {open && <ul role="listbox" className="menu">{items.map((x) => ("g" in x ? [<li key={`g:${x.g}`} className="g" role="presentation">{x.g}</li>, ...x.items.map(opt)] : opt(x)))}</ul>}
    </div>
  );
}
