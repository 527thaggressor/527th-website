"use client";
// Member menu of the Tacview name matching (Tommy 12/12/2026), in place of the browser's
// <select>: that one opened scrolled to the chosen member, so «— nessuno —» was out of
// sight. This one always opens from the top, keeps «— nessuno —» fixed above the list and
// has a search box; groups: Iscritti, Aggressor, Altri membri, then the extra choices (AI).
import { useEffect, useRef, useState } from "react";

export type MPItem = { v: string; t: string };
export type MPGroup = { g: string; items: MPItem[] };

export function MemberPick({ value, onChange, none, groups, extra = [], search, label }: { value: string; onChange: (v: string) => void; none: string; groups: MPGroup[]; extra?: MPItem[]; search: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const qref = useRef<HTMLInputElement>(null);
  const all = [...groups.flatMap((g) => g.items), ...extra];
  const cur = all.find((x) => x.v === value);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    qref.current?.focus({ preventScroll: true });
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const toggle = () => {
    if (!open) {
      const r = ref.current?.getBoundingClientRect();
      setUp(!!r && r.bottom + 360 > window.innerHeight && r.top > 360);
      setQ("");
    }
    setOpen(!open);
  };
  const pick = (v: string) => { onChange(v); setOpen(false); };
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
  const match = (x: MPItem) => !q || norm(x.t).includes(norm(q));
  const shown = groups.map((g) => ({ ...g, items: g.items.filter(match) })).filter((g) => g.items.length);
  const ex = extra.filter(match);
  const first = shown[0]?.items[0] ?? ex[0];
  const opt = (x: MPItem) => <li key={x.v} role="option" aria-selected={x.v === value} className={x.v === value ? "sel" : ""} onClick={() => pick(x.v)}>{x.t}</li>;
  return (
    // Inside a <label> (the matching rows): a click here must not be sent again to the button.
    <div ref={ref} className={`mpick${open ? " open" : ""}${up ? " up" : ""}`} onClick={(e) => e.preventDefault()}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={label} className={value ? "" : "nobody"} onClick={toggle}
        onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
        <span>{cur?.t ?? none}</span>
        <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
      </button>
      {open && <div className="mpanel">
        <div className="mphead">
          <input ref={qref} value={q} placeholder={search} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); if (e.key === "Enter" && first) { e.preventDefault(); pick(first.v); } }} />
          <button type="button" className={`mpnone${!value ? " sel" : ""}`} onClick={() => pick("")}>{none}</button>
        </div>
        <ul role="listbox">
          {shown.map((g) => [<li key={`g:${g.g}`} className="g" role="presentation">{g.g}</li>, ...g.items.map(opt)])}
          {ex.length > 0 && [<li key="g:-" className="g sep" role="presentation" />, ...ex.map(opt)]}
        </ul>
      </div>}
    </div>
  );
}
