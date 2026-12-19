"use client";
// Pannello admin › Standard e parametri (Tommy 8/12/2026): the numbers the site
// judges with. For each one the standard (correct value + its source), the value
// in use, unit and tolerance. A changed row turns yellow with "↺ Ripristina".
// Officers and warrants change them; the history says who changed what.
import { useEffect, useState } from "react";
import { PARAMS, PARAM_GROUPS, DEFAULTS, fmtParam, same, paramEn, type Params, type ParamChange } from "@/lib/stats-params";
import { TOP_MODES, topRule, topRuleText } from "@/lib/top-rule";

const TX = {
  it: { lead: "I valori con cui il sito giudica e conta: circuito e appontaggi, atterraggi (voto a punti e finestre per velivolo: ● verde manuale DCS o guida di Chuck, ● giallo forum, ● rosso valore di categoria), rifornimenti, classifiche. Nella colonna Standard c'è il valore corretto con la sua fonte; In uso è quello che il sito usa adesso. Si possono usare anche per altre statistiche in futuro.", std: "Standard", src: "Fonte dello standard", use: "In uso", unit: "Unità", tol: "Tolleranza", reset: "↺ Ripristina", save: "Salva le modifiche", saved: "Salvato.", bad: "Valore non valido", hist: "Storico delle modifiche", none: "Nessuna modifica finora.", only: "Solo officer e warrant possono cambiarli.", err: "Non riesco a caricare i parametri.", changed: "modificato" },
  en: { lead: "The values the site judges and counts with: pattern and traps, landings (points and windows by aircraft: ● green DCS manual or Chuck's guide, ● yellow forum, ● red category value), refuelling, rankings. The Standard column holds the correct value and its source; In use is what the site uses now. They can serve other statistics later.", std: "Standard", src: "Source of the standard", use: "In use", unit: "Unit", tol: "Tolerance", reset: "↺ Reset", save: "Save changes", saved: "Saved.", bad: "Not a valid value", hist: "Change history", none: "No changes so far.", only: "Only officers and warrants can change them.", err: "Couldn't load the parameters.", changed: "changed" },
};

const DOT = { g: "#3fbf6a", y: "#e3b53b", r: "#e5484d" };
const DOT_T = { it: { g: "confermato da manuale DCS o guida di Chuck", y: "solo forum o incompleto", r: "non trovato: valore di categoria" }, en: { g: "confirmed by the DCS manual or Chuck's guide", y: "forum only or partial", r: "not found: category value" } };

export function AdminParams({ lang }: { lang: string }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const [vals, setVals] = useState<Params | null>(null);
  const [log, setLog] = useState<ParamChange[]>([]);
  const [staff, setStaff] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = () => fetch("/api/zone/stats?params=1").then((r) => r.ok ? r.json() : Promise.reject()).then((d) => { setVals({ ...DEFAULTS, ...d.values }); setLog(d.log ?? []); setStaff(!!d.staff); setDraft({}); }).catch(() => setErr(true));
  useEffect(() => { load(); }, []);
  if (err) return <p className="warn">{L.err}</p>;
  if (!vals) return <p className="meta">…</p>;
  const save = async (values: Record<string, string | null>) => {
    setBusy(true); setMsg("");
    const r = await fetch("/api/zone/stats", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ act: "params", values }) });
    setBusy(false);
    if (!r.ok) { const d = await r.json().catch(() => ({})); const p = PARAMS.find((x) => x.id === d.id); setMsg(`${L.bad}${p ? `: ${lang === "en" ? p.en : p.it}` : ""}`); return; }
    setMsg(L.saved); load();
  };
  const name = (id: string) => { const p = PARAMS.find((x) => x.id === id); return p ? (lang === "en" ? p.en : p.it) : id; };
  return (
    <div className="stx">
      <p className="meta">{L.lead}</p>
      {!staff && <p className="warn">{L.only}</p>}
      {PARAM_GROUPS.map((g) => g.id === "top" ? <TopRules key={g.id} lang={lang} vals={vals} draft={draft} setDraft={setDraft} staff={staff} title={lang === "en" ? g.en : g.it} /> : (
        <details key={g.id} className="fold pgrp">
          <summary>{lang === "en" ? g.en : g.it} <span className="fold-n">{PARAMS.filter((p) => p.group === g.id).length}</span></summary>
          <div className="swrap"><table className="stbl sparams">
            <thead><tr><th></th><th className="std">{L.std}</th><th>{L.src}</th><th>{L.use}</th><th>{L.unit}</th><th>{L.tol}</th><th></th></tr></thead>
            <tbody>{PARAMS.filter((p) => p.group === g.id).map((p) => {
              const v = vals[p.id] ?? p.std, changed = !same(v, p.std);
              return <tr key={p.id} className={changed ? "chg" : ""}>
                <td>{p.dot && <b style={{ color: DOT[p.dot] }} title={DOT_T[lang === "en" ? "en" : "it"][p.dot]}>● </b>}{lang === "en" ? p.en : p.it}</td>
                <td className="std" data-l={L.std}>{fmtParam(p.std, lang)}</td>
                <td className="meta" data-l={L.src}>{lang === "en" ? paramEn(p.src) : p.src}</td>
                <td data-l={L.use}>{staff ? <input size={9} value={draft[p.id] ?? fmtParam(v, lang)} onChange={(e) => setDraft({ ...draft, [p.id]: e.target.value })} /> : fmtParam(v, lang)}{changed && <span className="meta"> · {L.changed}</span>}</td>
                <td className="meta" data-l={L.unit}>{lang === "en" ? paramEn(p.unit) : p.unit}</td>
                <td className="meta" data-l={L.tol}>{lang === "en" ? paramEn(p.tol ?? "") : p.tol ?? ""}</td>
                <td>{staff && changed && <button type="button" className="btn s o" disabled={busy} onClick={() => save({ [p.id]: null })}>{L.reset}</button>}</td>
              </tr>;
            })}</tbody>
          </table></div>
        </details>
      ))}
      {staff && <p className="sacts"><button type="button" className="btn s" disabled={busy || !Object.keys(draft).length} onClick={() => save(draft)}>{busy ? "…" : L.save}</button> <span className="meta">{msg}</span></p>}
      <h3 className="disp">{L.hist}</h3>
      {log.length ? <ul className="plog">{log.slice(0, 50).map((c, i) => <li key={i}><span className="meta">{new Date(c.at).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span> · <b>{c.by}</b> · {name(c.id)}: {c.from} → {c.to}</li>)}</ul> : <p className="meta">{L.none}</p>}
    </div>
  );
}

// Top Hook and Top Landing by period (Tommy 9/12/2026, preview top-hook-periodo-v1): for each, what the
// average is taken on (last N, weeks or months, year, latest campaign, two dates) and the minimum.
const MODE_T = { it: ["Ultimi N", "Settimane", "Mesi", "Anno", "Campagna", "Dal … al"], en: ["Last N", "Weeks", "Months", "Year", "Campaign", "From … to"] };
const toIso = (v: number) => (v ? `${Math.floor(v / 10000)}-${String(Math.floor(v / 100) % 100).padStart(2, "0")}-${String(v % 100).padStart(2, "0")}` : "");
const fromIso = (s: string) => (s ? s.replace(/-/g, "") : "0");
function TopRules({ lang, vals, draft, setDraft, staff, title }: { lang: string; vals: Params; draft: Record<string, string>; setDraft: (d: Record<string, string>) => void; staff: boolean; title: string }) {
  const en = lang === "en", T = MODE_T[en ? "en" : "it"];
  const cur: Params = { ...vals };
  for (const [k, v] of Object.entries(draft)) if (/^(th|tl)|^topHook$/.test(k) && v !== "" && isFinite(Number(v))) cur[k] = Number(v);
  const set = (k: string, v: string | number) => setDraft({ ...draft, [k]: String(v) });
  const row = (k: "th" | "tl") => {
    const r = topRule(cur, k), minId = k === "th" ? "topHook" : "tlMin";
    const unit = k === "th" ? (en ? "traps" : "trap") : (en ? "landings" : "atterraggi");
    return <tr key={k}>
      <td><b>{k === "th" ? "Top Hook" : "Top Landing"}</b></td>
      <td className="std">{k === "th" ? (en ? "by period (cruise / line period), min. 5 traps" : "a periodo (crociera / line period), min. 5 trap") : (en ? "as the Top Hook" : "come il Top Hook")}</td>
      <td>
        <div className="thm">{TOP_MODES.map((m) => <button key={m} type="button" className={`chip${r.mode === m ? " on" : ""}`} disabled={!staff} onClick={() => set(`${k}Mode`, m)}>{T[m]}</button>)}</div>
        <div className="thv">
          {(r.mode === 0 || r.mode === 1 || r.mode === 2) && <><span className="meta">{en ? "last" : r.mode === 1 ? "ultime" : "ultimi"}</span><input type="number" min={1} value={draft[`${k}N`] ?? String(r.n)} disabled={!staff} onChange={(e) => set(`${k}N`, e.target.value)} style={{ width: 70 }} /><span className="meta">{r.mode === 0 ? unit.replace(/^trap$/, "appontaggi") : r.mode === 1 ? (en ? "weeks" : "settimane") : (en ? "months" : "mesi")}</span></>}
          {r.mode === 5 && <><span className="meta">{en ? "from" : "dal"}</span><input type="date" value={toIso(r.from)} disabled={!staff} onChange={(e) => set(`${k}From`, fromIso(e.target.value))} /><span className="meta">{en ? "to" : "al"}</span><input type="date" value={toIso(r.to)} disabled={!staff} onChange={(e) => set(`${k}To`, fromIso(e.target.value))} /></>}
          {(r.mode === 3 || r.mode === 4) && <span className="meta">{topRuleText(r, lang)}</span>}
        </div>
      </td>
      <td className="thmin"><input type="number" min={1} value={draft[minId] ?? String(r.min)} disabled={!staff} onChange={(e) => set(minId, e.target.value)} style={{ width: 70 }} /> <span className="meta">{unit}</span></td>
    </tr>;
  };
  return (
    <details className="fold pgrp">
      <summary>{title} <span className="fold-n">2</span></summary>
      <div className="swrap"><table className="stbl sparams thtbl">
        <thead><tr><th></th><th className="std">Standard</th><th>{en ? "What the average is taken on" : "Su quali passaggi si calcola la media"}</th><th>{en ? "Minimum in the period" : "Minimo nel periodo"}</th></tr></thead>
        <tbody>{row("th")}{row("tl")}</tbody>
      </table></div>
      <p className="meta">{en ? "Each Top Hook and Top Landing goes, aircraft by aircraft, to the best average on these passes. The boards say what it is taken on." : "Ogni Top Hook e Top Landing va, velivolo per velivolo, alla media migliore su questi passaggi. Nei board c'è scritto su cosa è calcolato."}</p>
    </details>
  );
}
