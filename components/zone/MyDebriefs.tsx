"use client";
// Zona Aggressors › I miei debrief (Tommy 8/12/2026): "Missioni volate" (the flights
// I had a seat in, mine or written by a flight-mate, the missing ones on top) and
// "Missioni da editor" (one line per event I edited). The vote to the editor is
// never shown to the pilots; officers and warrants get the link to all of them.
import { useEffect, useMemo, useState } from "react";
import type { FlightRow, EventRow } from "@/lib/debrief-index";

type Data = { flown: FlightRow[]; edited: EventRow[]; staff: boolean; admin?: boolean };

const TX = {
  it: {
    next: "In programma", flown: "Volati", edited: "Da editor", all: "Vedi tutti i debrief › Pannello admin",
    nFlown: "missioni volate", nDone: "debrief scritti", nMiss: "da scrivere", nEd: "missioni da editor",
    search: "Cerca missione, volo, pilota…", any: "Tutti", campaign: "Campagna", aircraft: "Aereo", period: "Periodo", outcome: "Esito",
    periods: { all: "Sempre", "30": "Ultimi 30 giorni", "90": "Ultimi 90 giorni", "365": "Ultimo anno" } as Record<string, string>,
    out: { success: "Raggiunto", partial: "Parziale", fail: "Non raggiunto", missing: "Mancante" } as Record<string, string>,
    kinds: { campaign: "Campagna", operation: "Operazione", training: "Training", meeting: "Riunione", impromptu: "Volo improvvisato", free: "Volo libero", jatf: "Operazione JATF" } as Record<string, string>,
    date: "Data", mission: "Missione", flight: "Volo", by: "Scritto da", missing: "Debrief mancante", write: "Scrivi", open: "Apri", fixed: "corretto da un admin",
    debriefs: "Debrief", avg: "Voto medio", comments: "Commenti", att: "Presenze", confirmed: "confermate", toConfirm: "da confermare", excel: "nel foglio Excel", excelD: "Missione precedente al 15/9/2026: le presenze sono già contate nel foglio Excel.", summary: "Riepilogo",
    none: "Nessuna missione qui per ora: compaiono quando un evento con il debrief è finito.", noneF: "Nessuna missione con questi filtri.", err: "Non riesco a caricare i debrief: riprova tra poco.", login: "Accedi per vedere i tuoi debrief.",
    lead: "I debrief li apri dal sito; la copia su Drive è solo l'archivio della squadriglia.",
  },
  en: {
    next: "Upcoming", flown: "Flown", edited: "As editor", all: "See all debriefs › Admin panel",
    nFlown: "missions flown", nDone: "debriefs written", nMiss: "to write", nEd: "missions as editor",
    search: "Search mission, flight, pilot…", any: "All", campaign: "Campaign", aircraft: "Aircraft", period: "Period", outcome: "Outcome",
    periods: { all: "Ever", "30": "Last 30 days", "90": "Last 90 days", "365": "Last year" } as Record<string, string>,
    out: { success: "Achieved", partial: "Partial", fail: "Not achieved", missing: "Missing" } as Record<string, string>,
    kinds: { campaign: "Campaign", operation: "Operation", training: "Training", meeting: "Meeting", impromptu: "Impromptu flight", free: "Free flight", jatf: "JATF operation" } as Record<string, string>,
    date: "Date", mission: "Mission", flight: "Flight", by: "Written by", missing: "Debrief missing", write: "Write", open: "Open", fixed: "corrected by an admin",
    debriefs: "Debriefs", avg: "Average vote", comments: "Comments", att: "Attendance", confirmed: "confirmed", toConfirm: "to confirm", excel: "in the Excel sheet", excelD: "Mission before 15/9/2026: attendance is already counted in the Excel sheet.", summary: "Summary",
    none: "No missions here yet: they show up when an event with the debrief is over.", noneF: "No missions with these filters.", err: "Couldn't load the debriefs: try again shortly.", login: "Sign in to see your debriefs.",
    lead: "Open debriefs on the site; the Drive copy is only the squadron's archive.",
  },
};

export const missionName = (r: { title: string; campaign?: { name: string; day: number } }) => (r.campaign ? `${r.campaign.name} · Day ${r.campaign.day}` : r.title);
export const inPeriod = (date: string, p: string) => p === "all" || Date.now() - Date.parse(date) <= Number(p) * 864e5;

// I miei voli (Tommy 21/12/2026): one page with three tabs, In programma (the upcoming
// flights, given by MyFlights), Volati (with the state of each debrief), Da editor.
// The address keeps the tab: #volati, #editor.
type Tab = "next" | "flown" | "edited";
const HASH: Record<Tab, string> = { next: "", flown: "volati", edited: "editor" };
export function MyDebriefs({ lang, upcoming, nNext }: { lang: string; upcoming?: React.ReactNode; nNext?: number }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const loc = lang === "en" ? "en-GB" : "it-IT";
  const day = (s: string) => new Date(s).toLocaleDateString(loc, { day: "2-digit", month: "short", year: "numeric" });
  const href = (ev: string) => `/${lang}/operazioni/${ev}#debrief`;
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<"" | "err" | "login">("");
  const [tab, setTabS] = useState<Tab>(upcoming ? "next" : "flown");
  useEffect(() => { const h = location.hash.slice(1); const k = (Object.keys(HASH) as Tab[]).find((x) => HASH[x] && HASH[x] === h); if (k) setTabS(k); }, []);
  const setTab = (k: Tab) => { setTabS(k); history.replaceState(null, "", HASH[k] ? `#${HASH[k]}` : location.pathname + location.search); };
  const [q, setQ] = useState("");
  const [camp, setCamp] = useState("");
  const [ac, setAc] = useState("");
  const [per, setPer] = useState("all");
  const [out, setOut] = useState("");
  useEffect(() => {
    fetch("/api/zone/debriefs?scope=mine").then((r) => (r.status === 401 ? Promise.reject("login") : r.ok ? r.json() : Promise.reject("err"))).then(setD).catch((e) => setErr(e === "login" ? "login" : "err"));
  }, []);
  const camps = useMemo(() => [...new Set((d?.flown ?? []).flatMap((r) => (r.campaign ? [r.campaign.name] : [])))].sort(), [d]);
  const acs = useMemo(() => [...new Set((d?.flown ?? []).map((r) => r.aircraft).filter(Boolean))].sort(), [d]);
  const tabs = (n: Record<Tab, number | undefined>) => <div className="htabs" role="tablist">
    {(["next", "flown", "edited"] as Tab[]).filter((k) => k !== "next" || upcoming).map((k) => <button type="button" role="tab" key={k} aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{L[k]}{n[k] != null && <small>{n[k]}</small>}</button>)}
  </div>;
  if (tab === "next" && upcoming) return <div className="mydeb">{tabs({ next: nNext, flown: d?.flown.length, edited: d?.edited.length })}{upcoming}</div>;
  if (err) return <p className="meta">{err === "login" ? L.login : L.err}</p>;
  if (!d) return <p className="meta">…</p>;
  const s = q.trim().toLowerCase();
  const flown = d.flown.filter((r) => (!camp || r.campaign?.name === camp) && (!ac || r.aircraft === ac) && inPeriod(r.date, per)
    && (!out || (out === "missing" ? !r.debrief : r.debrief?.outcome === out))
    && (!s || [r.title, r.label, r.aircraft, r.task, r.debrief?.byName ?? "", ...r.pilots.map((p) => p.name)].some((x) => x.toLowerCase().includes(s))));
  const ordered = [...flown.filter((r) => !r.debrief), ...flown.filter((r) => r.debrief)];
  const edited = d.edited.filter((e) => (!camp || e.campaign?.name === camp) && inPeriod(e.date, per) && (!s || e.title.toLowerCase().includes(s)));
  const miss = d.flown.filter((r) => !r.debrief).length;
  return (
    <div className="mydeb">
      <p className="meta">{L.lead}</p>
      <div className="mdnums">
        <span><b>{d.flown.length}</b>{L.nFlown}</span>
        <span><b>{d.flown.length - miss}</b>{L.nDone}</span>
        <span className={miss ? "bad" : ""}><b>{miss}</b>{L.nMiss}</span>
        {d.edited.length > 0 && <span><b>{d.edited.length}</b>{L.nEd}</span>}
        {d.admin && <a className="mdall" href={`/${lang}/zona/admin#debrief`}>{L.all}</a>}
      </div>
      {tabs({ next: nNext, flown: d.flown.length, edited: d.edited.length })}
      <div className="mdfilt">
        <input className="pmsearch" type="search" value={q} placeholder={L.search} onChange={(e) => setQ(e.target.value)} />
        {camps.length > 0 && <label>{L.campaign}<select value={camp} onChange={(e) => setCamp(e.target.value)}><option value="">{L.any}</option>{camps.map((c) => <option key={c}>{c}</option>)}</select></label>}
        {tab === "flown" && acs.length > 1 && <label>{L.aircraft}<select value={ac} onChange={(e) => setAc(e.target.value)}><option value="">{L.any}</option>{acs.map((c) => <option key={c}>{c}</option>)}</select></label>}
        <label>{L.period}<select value={per} onChange={(e) => setPer(e.target.value)}>{Object.entries(L.periods).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {tab === "flown" && <label>{L.outcome}<select value={out} onChange={(e) => setOut(e.target.value)}><option value="">{L.any}</option>{Object.entries(L.out).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
      </div>
      {tab === "flown" && (!d.flown.length ? <p className="meta">{L.none}</p> : !ordered.length ? <p className="meta">{L.noneF}</p> :
        <div className="pmwrap"><table className="rlog mdtable">
          <thead><tr><th>{L.date}</th><th>{L.mission}</th><th>{L.flight}</th><th>{L.outcome}</th><th>{L.by}</th><th /></tr></thead>
          <tbody>{ordered.map((r) => (
            <tr key={`${r.event}/${r.flight}`} className={r.debrief ? "" : "miss"}>
              <td>{day(r.date)}</td>
              <td><b>{missionName(r)}</b><br /><span className="meta">{L.kinds[r.kind] ?? r.kind}{r.campaign ? ` · ${r.title}` : ""}</span></td>
              <td>{r.label}<br /><span className="meta">{r.aircraft}{r.task ? ` · ${r.task}` : ""}</span></td>
              <td>{r.debrief ? <span className={`mdout o-${r.debrief.outcome}`}>{L.out[r.debrief.outcome]}</span> : <span className="mdout o-missing">{L.missing}</span>}</td>
              <td>{r.debrief ? <>{r.debrief.byName}{r.debrief.edited && <><br /><span className="meta">{L.fixed}</span></>}</> : "—"}</td>
              <td className="act"><a className={r.debrief ? "btn s o" : "btn s"} href={href(r.event)}>{r.debrief ? L.open : L.write}</a></td>
            </tr>))}</tbody>
        </table></div>)}
      {tab === "edited" && (!edited.length ? <p className="meta">{L.noneF}</p> :
        <div className="pmwrap"><table className="rlog mdtable">
          <thead><tr><th>{L.date}</th><th>{L.mission}</th><th>{L.debriefs}</th><th>{L.avg}</th><th>{L.comments}</th><th>{L.att}</th><th /></tr></thead>
          <tbody>{edited.map((e) => (
            <tr key={e.event}>
              <td>{day(e.date)}</td>
              <td><b>{missionName(e)}</b><br /><span className="meta">{L.kinds[e.kind] ?? e.kind}</span></td>
              <td><b>{e.done}/{e.flights}</b>{e.missing.length > 0 && <><br /><span className="bad">{e.missing.join(", ")}</span></>}</td>
              <td>{e.avg ?? "—"}</td>
              <td>{e.comments || "—"}</td>
              <td>{e.confirmed ? <span className="mdout o-success">{L.confirmed}</span> : e.excel ? <span className="mdout" title={L.excelD}>{L.excel}</span> : <span className="mdout o-partial">{L.toConfirm}</span>}</td>
              <td className="act"><span className="wrow"><a className="btn s o" href={href(e.event)}>{L.open}</a>{e.summary && <a className="btn s o" href={e.summary} target="_blank" rel="noreferrer">{L.summary} ↗</a>}</span></td>
            </tr>))}</tbody>
        </table></div>)}
    </div>
  );
}
