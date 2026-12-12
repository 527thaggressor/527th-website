"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { callsignTabs, searchCallsigns, type CallsignGroup } from "@/lib/callsigns";
import type { Lang } from "@/lib/i18n";
import { usePopPos } from "./usePopPos";

const TAB_LABEL = { it: { dcs: "DCS {a}", "527": "527th", sugg: "Suggeriti", all: "Tutti", search: "Cerca nome o sezione (es. RAF)…", free: "Scrivi a mano", none: "Nessun callsign trovato." },
  en: { dcs: "DCS {a}", "527": "527th", sugg: "Suggested", all: "All", search: "Search a name or section (e.g. RAF)…", free: "Type it", none: "No callsign found." } };

/** Callsign picker, option C (Tommy 6/12): tabs DCS → 527th → suggested → all, search by name or section, or typed by hand. */
export function CallsignMenu({ aircraft, access, value, onChange, lang, used = [] }: { aircraft: string; access: string[]; value: string; onChange: (v: string) => void; lang: Lang; used?: string[] }) {
  const L = TAB_LABEL[lang];
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"dcs" | "527" | "sugg" | "all">("dcs");
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const pos = usePopPos(open, box, 400);
  const tabs = useMemo(() => callsignTabs(aircraft, access), [aircraft, access]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const groups: CallsignGroup[] = q ? searchCallsigns(tabs, q) : tabs.find((t) => t.id === tab)?.groups ?? [];
  const pick = (n: string) => { onChange(n); setOpen(false); setQ(""); };
  return (
    <div className="csm" ref={box}>
      <button type="button" className="csm-btn" onClick={() => setOpen(!open)} aria-expanded={open}>{value || "—"} <span aria-hidden>▾</span></button>
      {open && (
        <div className="csm-pop" role="dialog" style={pos}>
          <p className="sheet-h"><b>Callsign</b><button type="button" className="x" aria-label="×" onClick={() => setOpen(false)}>×</button></p>
          <input className="csm-q" autoFocus value={q} placeholder={L.search} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (q.trim()) pick(q.trim().replace(/^./, (c) => c.toUpperCase())); } if (e.key === "Escape") setOpen(false); }} />
          {!q && <div className="csm-tabs" role="tablist">{tabs.map((t) => <button type="button" role="tab" key={t.id} aria-selected={tab === t.id} className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)}>{L[t.id].replace("{a}", aircraft)}</button>)}</div>}
          <div className="csm-list">
            {groups.map((g) => (
              <div key={g.label} className="csm-g">
                {(groups.length > 1 || q) && <p className="csm-gl">{g.label}</p>}
                <div className="csm-names">{g.names.map((n) => <button type="button" key={g.label + n} className={n === value ? "on" : used.includes(n) ? "used" : ""} onClick={() => pick(n)}>{n}</button>)}</div>
              </div>
            ))}
            {!groups.length && <p className="meta">{L.none}</p>}
          </div>
          {q.trim() && <button type="button" className="btn s o csm-free" onClick={() => pick(q.trim())}>{L.free}: «{q.trim()}»</button>}
        </div>
      )}
    </div>
  );
}
