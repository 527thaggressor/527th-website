"use client";
// Pannello admin › Gulag (Tommy, 10/12/2026): who is in, since when and when they get out;
// "Manda nel Gulag" to put someone in, "Libera" to let them out before the time, and the
// arrest date corrected by hand. The site's bot gives and takes the Discord role (MEE6
// announces it in #touchdown-zone as always); giving it on Discord keeps working too.
import { useEffect, useMemo, useState } from "react";
import { plateDate, releaseText } from "@/lib/gulag-core";

type M = { id: string; name: string; avatar?: string; since?: string; until?: string };
type Data = { jailed: M[]; members: M[]; days: number };

const TX = {
  it: {
    lead: "Chi è nel Gulag, da quando e quando esce. Il ruolo Discord «Presto nel gulag» lo dà e lo toglie il bot del sito, e MEE6 lo annuncia in #touchdown-zone come sempre. Si può continuare a darlo anche da Discord. Ogni azione finisce nel Registro.",
    days: "Durata: {n} giorni (Standard e parametri › Gulag).",
    inT: "Manda nel Gulag", search: "Cerca un membro del server…", since: "Incarcerato dal", go: "Manda nel Gulag", change: "Cambia",
    listT: "Detenuti", none: "Il Gulag è vuoto.", inmate: "Detenuto", from: "Incarcerato dal {d}",
    edit: "Correggi data", save: "Salva", cancel: "Annulla", free: "Libera", sure: "Liberare {n}?", yes: "Sì, libera", no: "No",
    err: "Non riesco a caricare il Gulag: riprova tra poco.", fail: "Non riuscito", future: "La data non può essere nel futuro.", already: "già dentro",
  },
  en: {
    lead: "Who is in the Gulag, since when and when they get out. The site's bot gives and takes the Discord role “Presto nel gulag”, and MEE6 announces it in #touchdown-zone as always. It can still be given on Discord too. Every action goes in the Log.",
    days: "Sentence: {n} days (Standards and parameters › Gulag).",
    inT: "Send to the Gulag", search: "Search a server member…", since: "Jailed since", go: "Send to the Gulag", change: "Change",
    listT: "Inmates", none: "The Gulag is empty.", inmate: "Inmate", from: "Jailed since {d}",
    edit: "Correct date", save: "Save", cancel: "Cancel", free: "Let out", sure: "Let {n} out?", yes: "Yes, let out", no: "No",
    err: "Couldn't load the Gulag: try again shortly.", fail: "Failed", future: "The date can't be in the future.", already: "already in",
  },
};

/** Today in Rome as yyyy-mm-dd, and an ISO date of a yyyy-mm-dd (now if it's today). */
const romeDay = (iso?: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(iso ? new Date(iso) : new Date());
const toIso = (d: string, keep?: string) => {
  if (d === romeDay()) return new Date().toISOString();
  const t = keep ? new Date(keep).toISOString().slice(11) : "00:00:00.000Z";
  return new Date(`${d}T${t}`).toISOString();
};

/** The server's messages (lib/gulag.ts, the route) in English for /en. */
const errEn = (e: string) => ({
  "Bot Discord non collegato": "Discord bot not connected",
  "Discord non risponde": "Discord isn't answering",
  "Non è nel Gulag": "Not in the Gulag",
  "La data d'ingresso non può essere nel futuro": "The date in can't be in the future",
  "Al bot del sito manca \"Gestisci ruoli\" o il suo ruolo non è sopra \"Presto nel gulag\"": "The site's bot is missing \"Manage Roles\", or its role isn't above \"Presto nel gulag\"",
} as Record<string, string>)[e] ?? e.replace(/^Discord ha risposto (\d+)$/, "Discord answered $1");

export function AdminGulag({ lang }: { lang: string }) {
  const en = lang === "en";
  const L = en ? TX.en : TX.it;
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [n, setN] = useState(0);
  const [q, setQ] = useState("");
  const [pick, setPick] = useState<M | null>(null);
  const [day, setDay] = useState(romeDay());
  const [edit, setEdit] = useState<{ id: string; d: string } | null>(null);
  const [ask, setAsk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    fetch("/api/zone/admin/gulag").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { setData(d); setErr(false); }).catch(() => setErr(true));
  }, [n]);
  const inside = useMemo(() => new Set(data?.jailed.map((j) => j.id)), [data]);
  const found = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s && data ? data.members.filter((m) => m.name.toLowerCase().includes(s)).slice(0, 8) : [];
  }, [q, data]);

  async function act(body: { act: string; id: string; since?: string }) {
    if (body.since && body.since > new Date(Date.now() + 60_000).toISOString()) { setMsg(L.future); return; }
    setBusy(true); setMsg("");
    const r = await fetch("/api/zone/admin/gulag", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (!r?.ok) { setMsg(`${L.fail}: ${lang === "en" ? errEn(j.error ?? "") : j.error ?? ""}`); return; }
    setPick(null); setQ(""); setEdit(null); setAsk(null); setDay(romeDay()); setN((x) => x + 1);
  }

  if (err) return <p className="warn">{L.err}</p>;
  if (!data) return <p className="meta">…</p>;
  const now = Date.now();
  return (
    <div className="agul">
      <p className="meta">{L.lead}</p>
      <p className="meta">{L.days.replace("{n}", String(data.days))}</p>

      <h3>{L.inT}</h3>
      <div className="agul-in">
        {pick ? (
          <span className="agul-pick">
            {pick.avatar ? <img src={pick.avatar} alt="" /> : <i />}<b>{pick.name}</b>
            <button type="button" className="btn o s" onClick={() => setPick(null)}>{L.change}</button>
          </span>
        ) : (
          <span className="agul-search">
            <input className="hsearch" type="search" placeholder={L.search} value={q} onChange={(e) => setQ(e.target.value)} />
            {found.length > 0 && (
              <ul>
                {found.map((m) => (
                  <li key={m.id}>
                    <button type="button" disabled={inside.has(m.id)} onClick={() => { setPick(m); setQ(""); }}>
                      {m.avatar ? <img src={m.avatar} alt="" /> : <i />}{m.name}{inside.has(m.id) && <em>{L.already}</em>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </span>
        )}
        <label>{L.since}<input type="date" value={day} max={romeDay()} onChange={(e) => setDay(e.target.value)} /></label>
        <button type="button" className="btn s" disabled={!pick || busy} onClick={() => pick && act({ act: "in", id: pick.id, since: toIso(day) })}>⛓ {L.go}</button>
      </div>
      {msg && <p className="warn">{msg}</p>}

      <h3>{L.listT} <span className="agul-n">{data.jailed.length}</span></h3>
      {!data.jailed.length && <p className="meta">{L.none}</p>}
      <ul className="agul-list">
        {data.jailed.map((j) => (
          <li key={j.id}>
            {j.avatar ? <img src={j.avatar} alt="" /> : <i />}
            <span className="agul-who"><b>{j.name}</b><small>{L.from.replace("{d}", plateDate(j.since!))}</small></span>
            <span className="agul-rel">{releaseText(j.until!, now, en)}</span>
            <span className="agul-acts">
              {edit?.id === j.id ? (
                <>
                  <input type="date" value={edit.d} max={romeDay()} onChange={(e) => setEdit({ id: j.id, d: e.target.value })} aria-label={L.since} />
                  <button type="button" className="btn s" disabled={busy} onClick={() => act({ act: "date", id: j.id, since: toIso(edit.d, j.since) })}>{L.save}</button>
                  <button type="button" className="btn o s" onClick={() => setEdit(null)}>{L.cancel}</button>
                </>
              ) : ask === j.id ? (
                <>
                  <span className="agul-sure">{L.sure.replace("{n}", j.name)}</span>
                  <button type="button" className="btn s" disabled={busy} onClick={() => act({ act: "out", id: j.id })}>{L.yes}</button>
                  <button type="button" className="btn o s" onClick={() => setAsk(null)}>{L.no}</button>
                </>
              ) : (
                <>
                  <button type="button" className="btn o s" onClick={() => { setAsk(null); setEdit({ id: j.id, d: romeDay(j.since) }); }}>{L.edit}</button>
                  <button type="button" className="btn s" onClick={() => { setEdit(null); setAsk(j.id); }}>{L.free}</button>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
