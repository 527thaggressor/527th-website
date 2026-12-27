"use client";
import { useEffect, useState } from "react";

const TX = {
  it: { title: "Dati della mappa Intel", name: "Aerovie e waypoint", lead: "Aerovie, waypoint, spazi aerei e procedure SID e STAR. Li vede solo chi ha effettuato l'accesso.", none: "Nessun dato caricato", some: "{n} file su {of}", at: "Caricati il {d}.", load: "Carica il file dei dati", busy: "Caricamento in corso…", done: "Dati caricati. Chi ha già aperto la mappa li vede entro un giorno.", bad: "Il file non è valido. I dati di prima sono rimasti.", err: "Il caricamento non è riuscito. Riprova." },
  en: { title: "Intel map data", name: "Airways and waypoints", lead: "Airways, waypoints, airspaces and SID and STAR procedures. Only signed-in users see them.", none: "No data loaded", some: "{n} files of {of}", at: "Loaded on {d}.", load: "Load the data file", busy: "Loading…", done: "Data loaded. Whoever has already opened the map sees it within a day.", bad: "The file is not valid. The previous data is still in place.", err: "The upload failed. Try again." },
};
type State = { files: number; of: number; at: string | null };

// Pannello admin › Integrazioni: the data of the Intel map's chart layers, one file for every theatre (Tommy 27/12/2026).
export function ChartData({ lang }: { lang: string }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const [st, setSt] = useState<State | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { fetch("/api/zone/admin/chart").then((r) => (r.ok ? r.json() : null)).then(setSt).catch(() => {}); }, []);
  const send = async (f: File) => {
    setBusy(true); setMsg(null);
    const r = await fetch("/api/zone/admin/chart", { method: "POST", headers: { "Content-Type": "application/gzip" }, body: f }).catch(() => null);
    const j = r?.ok ? ((await r.json().catch(() => null)) as State | null) : null;
    if (j) setSt(j);
    setMsg(j ? { ok: true, text: L.done } : { ok: false, text: r?.status === 400 ? L.bad : L.err }); setBusy(false);
  };
  const full = !!st && st.files >= st.of;
  return <section className="dkslink">
    <h3 className="ikind">{L.title}</h3>
    <ul className="icards"><li className={`ist-${full ? "ok" : st?.files ? "down" : "off"}`}>
      <span className="iname"><i aria-hidden /> <b>{L.name}</b> <em>{st?.files ? L.some.replace("{n}", String(st.files)).replace("{of}", String(st.of)) : L.none}</em></span>
      {st?.at && <small className="meta">{L.at.replace("{d}", new Date(st.at).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }))}</small>}
      <small className="meta">{L.lead}</small>
      <div className="dksform"><label className={`btn s o${busy ? " off" : ""}`}>{busy ? L.busy : L.load}<input type="file" accept=".gz,application/gzip" hidden disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) send(f); }} /></label></div>
      {msg && <small className={msg.ok ? "meta ok" : "warn"} aria-live="polite">{msg.text}</small>}
    </li></ul>
  </section>;
}
