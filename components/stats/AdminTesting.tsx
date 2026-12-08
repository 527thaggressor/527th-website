"use client";
// Pannello admin › Testing: the "Modalità testing" switch (Tommy 8/12/2026). On: the test events
// count and demo statistics fill every page for every member, Greenie Board included, to show
// the site. Off: only the official missions, as if the demo had never been there.
import { useEffect, useState } from "react";

const T = {
  it: { title: "Modalità testing", lead: "Accesa, il sito mostra le statistiche come se fossero già piene: contano gli eventi di test e si aggiungono dati di prova per tutti i membri (statistiche di volo, record, classifiche, Il nostro anno in volo, Greenie Board). Serve per presentare il sito. Spenta, quei dati spariscono e restano solo le missioni ufficiali caricate. Vale per tutti quelli che aprono il sito.",
    on: "Accesa", off: "Spenta", turnOn: "Accendi la modalità testing", turnOff: "Spegni la modalità testing", by: "Ultimo cambio: {who}, {when}", busy: "Salvo…", err: "Non riuscito: riprova.", db: "Serve il database." },
  en: { title: "Testing mode", lead: "On, the site shows the statistics as if they were already full: test events count and demo data is added for every member (flight statistics, records, rankings, Our year in the air, Greenie Board). It's for presenting the site. Off, that data disappears and only the official missions uploaded remain. It applies to everyone who opens the site.",
    on: "On", off: "Off", turnOn: "Turn testing mode on", turnOff: "Turn testing mode off", by: "Last change: {who}, {when}", busy: "Saving…", err: "Failed: try again.", db: "Needs the database." },
};

export function AdminTesting({ lang }: { lang: string }) {
  const L = T[lang === "en" ? "en" : "it"];
  const [st, setSt] = useState<{ on: boolean; by?: string; at?: string } | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => { fetch("/api/zone/testing", { cache: "no-store" }).then((r) => (r.ok ? r.json() : r.status === 503 ? Promise.reject("db") : null)).then(setSt).catch((e) => setMsg(e === "db" ? L.db : L.err)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const set = async (on: boolean) => {
    setMsg(L.busy);
    const r = await fetch("/api/zone/testing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on }) }).catch(() => null);
    if (r?.ok) { setSt(await r.json()); setMsg(""); } else setMsg(L.err);
  };
  const when = st?.at ? new Date(st.at).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Rome" }) : "";
  return (
    <div className="stx">
      <h3>{L.title} {st && <span className={`gsrc${st.on ? " lso" : ""}`}>{st.on ? L.on : L.off}</span>}</h3>
      <p className="sub" style={{ maxWidth: 760 }}>{L.lead}</p>
      {st && <p className="sacts" style={{ justifyContent: "flex-start" }}>
        <button type="button" className={`btn s${st.on ? " o" : ""}`} onClick={() => set(!st.on)}>{st.on ? L.turnOff : L.turnOn}</button>
      </p>}
      {st?.by && <p className="meta">{L.by.replace("{who}", st.by).replace("{when}", when)}</p>}
      {msg && <p className="meta">{msg}</p>}
    </div>
  );
}
