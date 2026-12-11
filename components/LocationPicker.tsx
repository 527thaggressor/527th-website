"use client";
// Writing a place for the members' map (Tommy 11/12/2026): the member types it, the site
// finds the town (Open-Meteo, any country) and shows what will go on the map before saving.
import { useEffect, useRef, useState } from "react";
import { placeLabel, type Place } from "@/lib/locations-core";

const TX = {
  it: { ph: "Città o paese", save: "Salva", cancel: "Annulla", none: "Nessun luogo trovato con questo nome.", err: "Ricerca non disponibile, riprova tra poco.", map: "Sulla mappa", pick: "Scegli un luogo dall'elenco." },
  en: { ph: "Town or city", save: "Save", cancel: "Cancel", none: "No place found with this name.", err: "Search not available, try again shortly.", map: "On the map", pick: "Pick a place from the list." },
};

export function LocationPicker({ lang, busy, onSave, onCancel }: { lang: string; busy?: boolean; onSave: (p: Place) => void; onCancel: () => void }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Place[] | null>(null);
  const [err, setErr] = useState(false);
  const [on, setOn] = useState(0);
  const [pick, setPick] = useState<Place | null>(null);
  const [open, setOpen] = useState(false);
  const seq = useRef(0);
  useEffect(() => {
    if (pick && q === pick.name) return;
    setPick(null);
    const t = q.trim();
    if (t.length < 2) { setRes(null); return; }
    const n = ++seq.current;
    const h = setTimeout(() => {
      fetch(`/api/zone/location?q=${encodeURIComponent(t)}&lang=${lang}`).then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((x: Place[]) => { if (n === seq.current) { setRes(x); setErr(false); setOn(0); setOpen(true); } })
        .catch(() => { if (n === seq.current) { setRes([]); setErr(true); } });
    }, 300);
    return () => clearTimeout(h);
  }, [q, lang, pick]);
  const choose = (p: Place) => { setPick(p); setQ(p.name); setOpen(false); };
  return (
    <div className="locpick">
      <div className="lrow">
        <span className="pick">
          <input value={q} placeholder={L.ph} autoFocus maxLength={80} aria-autocomplete="list" aria-expanded={open && !!res?.length}
            onChange={(e) => setQ(e.target.value)} onFocus={() => res?.length && !pick && setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => {
              if (!res?.length) return;
              if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setOn((on + 1) % res.length); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setOn((on - 1 + res.length) % res.length); }
              else if (e.key === "Enter" && open) { e.preventDefault(); choose(res[on]); }
              else if (e.key === "Escape") setOpen(false);
            }} />
          {open && res && res.length > 0 && <ul role="listbox">{res.map((p, i) => (
            <li key={`${p.name}${p.area}${p.country}${p.lat}`} role="option" aria-selected={i === on} className={i === on ? "on" : ""} onMouseDown={(e) => { e.preventDefault(); choose(p); }}>
              {p.name} <small>{[p.area !== p.name ? p.area : "", p.country].filter(Boolean).join(" · ")}</small>
            </li>))}</ul>}
        </span>
        <button type="button" className="btn s" disabled={!pick || busy} onClick={() => pick && onSave(pick)}>{L.save}</button>
        <button type="button" className="btn s o" onClick={onCancel}>{L.cancel}</button>
      </div>
      <p className="hint">{pick ? <>{L.map}: <b>{placeLabel(pick)}</b></> : err ? L.err : res && !res.length && q.trim().length >= 2 ? L.none : L.pick}</p>
    </div>
  );
}
