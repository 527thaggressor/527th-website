"use client";
// Membri e accessi › positions on the members' map (Tommy 11/12/2026): officers and warrants confirm
// or refuse what aggressors and cadets asked in the Ops desk, and correct or remove anyone's place.
import { useCallback, useEffect, useState } from "react";
import { LocationPicker } from "./LocationPicker";
import { placeLabel, type LocState, type Place } from "@/lib/locations-core";

const TX = {
  it: {
    pend: "📍 Città da confermare", pendD: "Le posizioni che i membri hanno scritto nell'Ops desk: compaiono sulla mappa del Roster solo dopo la conferma.",
    none: "nessuna", asked: "chiesta", ok: "Conferma", no: "Rifiuta", all: "Posizioni sulla mappa", change: "Cambia", off: "Togli", err: "Non salvato, riprova.",
  },
  en: {
    pend: "📍 Places to confirm", pendD: "The places members wrote in the Ops desk: they appear on the Roster map only once confirmed.",
    none: "none", asked: "asked", ok: "Confirm", no: "Refuse", all: "Positions on the map", change: "Change", off: "Remove", err: "Not saved, try again.",
  },
};

export function AdminLocations({ lang, names }: { lang: string; names: Record<string, string> }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const [s, setS] = useState<LocState | null>(null);
  const [edit, setEdit] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => { fetch("/api/zone/admin/locations").then((r) => (r.ok ? r.json() : null)).then(setS).catch(() => setS(null)); }, []);
  useEffect(load, [load]);
  if (!s) return null;
  const nm = (id: string) => names[id] ?? id;
  const loc = lang === "en" ? "en-GB" : "it-IT";
  const when = (iso: string) => { const d = new Date(iso), today = new Date(); return d.toDateString() === today.toDateString() ? `${lang === "en" ? "today at" : "oggi alle"} ${d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" })}` : d.toLocaleDateString(loc, { day: "numeric", month: "short" }); };
  const act = async (id: string, act: string, place?: Place) => {
    setBusy(id); setErr(null);
    const r = await fetch("/api/zone/admin/locations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ act, id, name: nm(id), place }) }).catch(() => null);
    setBusy(null);
    if (r?.ok) { setS(await r.json()); setEdit(null); } else { setErr(id); load(); }
  };
  const pending = Object.entries(s).filter(([, e]) => e.pending).sort((a, b) => a[1].pending!.at.localeCompare(b[1].pending!.at));
  const placed = Object.entries(s).filter(([, e]) => e.place).sort((a, b) => nm(a[0]).localeCompare(nm(b[0]), "it", { sensitivity: "base" }));
  return <>
    {pending.length > 0 && <div className="locq">
      <h4>{L.pend} · {pending.length}</h4>
      <p className="meta">{L.pendD}</p>
      {pending.map(([id, e]) => (
        <div key={id} className="locr">
          <span><b>{nm(id)}</b> <span className="meta">{e.place?.name ?? L.none} →</span> <b>{placeLabel(e.pending!)}</b> <span className="meta">{L.asked} {when(e.pending!.at)}</span>{err === id && <span className="hint err"> {L.err}</span>}</span>
          <span className="acts"><button type="button" className="btn s" disabled={busy === id} onClick={() => act(id, "ok")}>{L.ok}</button><button type="button" className="btn s o" disabled={busy === id} onClick={() => act(id, "no")}>{L.no}</button></span>
        </div>
      ))}
    </div>}
    {placed.length > 0 && <details className="locall fold">
      <summary>{L.all} <span className="fold-n">{placed.length}</span></summary>
      {placed.map(([id, e]) => (
        <div key={id} className="locr">
          {edit === id ? <span className="zloc"><b>{nm(id)}</b><LocationPicker lang={lang} busy={busy === id} onSave={(p) => act(id, "set", p)} onCancel={() => setEdit(null)} /></span> : <>
            <span><b>{nm(id)}</b> <span className="meta">{placeLabel(e.place!)}</span>{err === id && <span className="hint err"> {L.err}</span>}</span>
            <span className="acts"><button type="button" className="btn s o" onClick={() => setEdit(id)}>{L.change}</button><button type="button" className="btn s o" disabled={busy === id} onClick={() => act(id, "remove")}>{L.off}</button></span>
          </>}
        </div>
      ))}
    </details>}
  </>;
}
