"use client";
// Ops desk › La mia posizione sulla mappa (Tommy 11/12/2026): only for the members' map in the
// Roster, shown nowhere else; rounded to ~10 km. Aggressors and cadets wait for an officer or warrant.
import { useEffect, useState } from "react";
import { LocationPicker } from "../LocationPicker";
import { type LocEntry, type Place } from "@/lib/locations-core";

const TX = {
  it: {
    title: "📍 La mia posizione sulla mappa", lead: "Serve solo per la mappa dei membri nel Roster, non compare da nessun'altra parte. Scrivi la tua città o il tuo paese: sulla mappa va la zona, arrotondata a circa 10 km, mai il tuo indirizzo.",
    none: "Non sei sulla mappa.", set: "Imposta", change: "Cambia", off: "Togli dalla mappa", onMap: "sulla mappa", cancel: "Annulla",
    wait: "{p}: in attesa di conferma di un officer o warrant", staff: "Officer e warrant salvano subito.", ask: "La conferma un officer o un warrant.", err: "Non salvato, riprova.",
  },
  en: {
    title: "📍 My position on the map", lead: "Only for the members' map in the Roster, shown nowhere else. Write your town or city: the map shows the area, rounded to about 10 km, never your address.",
    none: "You are not on the map.", set: "Set", change: "Change", off: "Remove from the map", onMap: "on the map", cancel: "Cancel",
    wait: "{p}: waiting for an officer or warrant to confirm", staff: "Officers and warrants save at once.", ask: "An officer or a warrant confirms it.", err: "Not saved, try again.",
  },
};

export function MyLocation({ lang }: { lang: string }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const [e, setE] = useState<(LocEntry & { staff?: boolean }) | null>(null);
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  useEffect(() => { fetch("/api/zone/location").then((r) => (r.ok ? r.json() : null)).then(setE).catch(() => setE(null)); }, []);
  if (!e) return null;
  const post = async (body: object) => {
    setBusy(true); setErr(false);
    const r = await fetch("/api/zone/location", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    if (r?.ok) { setE(await r.json()); setEdit(false); } else setErr(true);
  };
  const place = e.place;
  return (
    <section className="zcard zloc">
      <h3>{L.title}</h3>
      <p className="meta">{L.lead}</p>
      {edit ? <>
        <LocationPicker lang={lang} busy={busy} onSave={(p: Place) => post({ act: "set", place: p })} onCancel={() => setEdit(false)} />
        <p className="hint">{e.staff ? L.staff : L.ask}</p>
      </> : (
        <div className="lrow">
          {place ? <span><b>{place.name}</b>{place.area && place.area !== place.name ? `, ${place.area}` : ""}{place.country ? `, ${place.country}` : ""}</span> : <span className="meta">{L.none}</span>}
          {place && !e.pending && <span className="ok">{L.onMap}</span>}
          {e.pending ? <>
            <span className="pend">{L.wait.replace("{p}", e.pending.name)}</span>
            <button type="button" className="btn s o" disabled={busy} onClick={() => post({ act: "cancel" })}>{L.cancel}</button>
          </> : <button type="button" className="btn s o" onClick={() => setEdit(true)}>{place ? L.change : L.set}</button>}
          {place && !e.pending && <button type="button" className="btn s o" disabled={busy} onClick={() => post({ act: "remove" })}>{L.off}</button>}
        </div>
      )}
      {err && <p className="hint err">{L.err}</p>}
    </section>
  );
}
