"use client";
// Pannello admin › Debrief (Tommy 8/12/2026): every debrief of every mission, for
// officers and warrants. Filters by mission, pilot, editor, aircraft, outcome and
// period; "Modifica" corrects any debrief (the Drive copy is written again),
// "Sollecita" sends the DM again to who owes one, export to .xlsx. The Drive
// column is only here: for the others Drive is just the archive.
import { useEffect, useMemo, useState } from "react";
import type { FlightRow } from "@/lib/debrief-index";
import type { Debrief, KeyPoint, Outcome } from "@/lib/debrief";
import { missionName, inPeriod } from "./zone/MyDebriefs";

type Data = { rows: FlightRow[]; editors: Record<string, string>; drive: boolean };

const TX = {
  it: {
    lead: "Tutti i debrief delle missioni finite. «Modifica» corregge il testo di qualunque debrief (resta chi l'ha scritto, si segna chi l'ha corretto) e riscrive la copia su Drive.",
    any: "Tutte", anyM: "Tutti", mission: "Missione", pilot: "Pilota", editor: "Editor", aircraft: "Aereo", outcome: "Esito", period: "Periodo",
    groups: { campaign: "Campagne", operation: "Operazioni singole", training: "Training", impromptu: "Voli improvvisati", free: "Voli liberi", jatf: "Operazioni JATF" } as Record<string, string>,
    periods: { all: "Sempre", "30": "Ultimi 30 giorni", "90": "Ultimi 90 giorni", "365": "Ultimo anno" } as Record<string, string>,
    out: { success: "Raggiunto", partial: "Parziale", fail: "Non raggiunto", missing: "Mancante" } as Record<string, string>,
    nRows: "voli", nDone: "debrief scritti", nMiss: "mancanti", nAvg: "voto medio all'editor",
    date: "Data", flight: "Volo", pilots: "Piloti", by: "Scritto da", vote: "Voto", drive: "Drive",
    open: "Apri", edit: "Modifica", nudge: "Sollecita", nudged: "Sollecito mandato a {n}", export: "Esporta .xlsx", resave: "Risalva su Drive", resaving: "Salvo su Drive…", resaved: "Risalvate {n} missioni su Drive", resaveBad: "{n} copie non riuscite: riprova più tardi (il sito ritenta da solo ogni 10 minuti).",
    dOk: "salvato", dQueue: "in coda", dErr: "da ritentare", dOff: "Drive non collegato: mancano DRIVE_SCRIPT_URL o DRIVE_SCRIPT_SECRET su Vercel.",
    none: "Nessun debrief: compaiono quando un evento con il debrief è finito.", noneF: "Nessun volo con questi filtri.", err: "Non riesco a caricare i debrief: riprova tra poco.",
    m: { title: "Modifica debrief", task: "Tipo di missione", outcome: "Esito", note: "Nota sull'esito", aa: "Abbattimenti A/A", ag: "Bersagli a terra", losses: "Perdite", ej: "Eiezioni", recon: "Ricostruzione", points: "Punti chiave", effect: "Effetto", cause: "Causa", fix: "Correzione", addP: "Aggiungi punto", rmP: "Togli", save: "Salva e riscrivi su Drive", cancel: "Chiudi", fail: "Salvataggio non riuscito.", edits: "Corretto da", by: "Scritto da" },
  },
  en: {
    lead: "Every debrief of the missions that are over. «Edit» corrects the text of any debrief (who wrote it stays, who corrected it is noted) and writes the Drive copy again.",
    any: "All", anyM: "All", mission: "Mission", pilot: "Pilot", editor: "Editor", aircraft: "Aircraft", outcome: "Outcome", period: "Period",
    groups: { campaign: "Campaigns", operation: "Single operations", training: "Training", impromptu: "Impromptu flights", free: "Free flights", jatf: "JATF operations" } as Record<string, string>,
    periods: { all: "Ever", "30": "Last 30 days", "90": "Last 90 days", "365": "Last year" } as Record<string, string>,
    out: { success: "Achieved", partial: "Partial", fail: "Not achieved", missing: "Missing" } as Record<string, string>,
    nRows: "flights", nDone: "debriefs written", nMiss: "missing", nAvg: "average vote to the editor",
    date: "Date", flight: "Flight", pilots: "Pilots", by: "Written by", vote: "Vote", drive: "Drive",
    open: "Open", edit: "Edit", nudge: "Remind", nudged: "Reminder sent to {n}", export: "Export .xlsx", resave: "Save again on Drive", resaving: "Saving on Drive…", resaved: "{n} missions saved again on Drive", resaveBad: "{n} copies failed: try again later (the site retries by itself every 10 minutes).",
    dOk: "saved", dQueue: "queued", dErr: "to retry", dOff: "Drive not connected: DRIVE_SCRIPT_URL or DRIVE_SCRIPT_SECRET missing on Vercel.",
    none: "No debriefs: they show up when an event with the debrief is over.", noneF: "No flights with these filters.", err: "Couldn't load the debriefs: try again shortly.",
    m: { title: "Edit debrief", task: "Mission type", outcome: "Outcome", note: "Note on the outcome", aa: "A/A kills", ag: "Ground targets", losses: "Losses", ej: "Ejections", recon: "Reconstruction", points: "Key points", effect: "Effect", cause: "Cause", fix: "Fix", addP: "Add a point", rmP: "Remove", save: "Save and rewrite on Drive", cancel: "Close", fail: "Saving failed.", edits: "Corrected by", by: "Written by" },
  },
};
type L_ = (typeof TX)["it"];

export function AdminDebriefs({ lang }: { lang: string }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const loc = lang === "en" ? "en-GB" : "it-IT";
  const day = (s: string) => new Date(s).toLocaleDateString(loc, { day: "2-digit", month: "short", year: "numeric" });
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [reload, setReload] = useState(0);
  const [f, setF] = useState({ mission: "", pilot: "", editor: "", aircraft: "", outcome: "", period: "all" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<FlightRow | null>(null);
  useEffect(() => { fetch("/api/zone/debriefs?scope=all").then((r) => (r.ok ? r.json() : Promise.reject())).then(setD).catch(() => setErr(true)); }, [reload]);
  const opts = useMemo(() => {
    const rows = d?.rows ?? [];
    const ev = new Map<string, FlightRow>();
    for (const r of rows) if (!ev.has(r.event)) ev.set(r.event, r);
    const evs = [...ev.values()];
    const camps = [...new Set(evs.flatMap((r) => (r.campaign ? [r.campaign.name] : [])))].sort();
    const pilots = new Map<string, string>();
    for (const r of rows) for (const p of r.pilots) pilots.set(p.id, p.name);
    return {
      camps, campDays: (c: string) => evs.filter((r) => r.campaign?.name === c).sort((a, b) => a.campaign!.day - b.campaign!.day),
      single: (k: string) => evs.filter((r) => !r.campaign && r.kind === k),
      pilots: [...pilots].sort((a, b) => a[1].localeCompare(b[1])),
      editors: [...new Set(rows.flatMap((r) => (r.editor ? [r.editor] : [])))].map((id) => [id, d?.editors[id] ?? id] as const).sort((a, b) => a[1].localeCompare(b[1])),
      aircraft: [...new Set(rows.map((r) => r.aircraft).filter(Boolean))].sort(),
    };
  }, [d]);
  if (err) return <p className="warn">{L.err}</p>;
  if (!d) return <p className="meta">…</p>;
  const rows = d.rows.filter((r) => {
    const m = f.mission;
    if (m && !(m === `e:${r.event}` || m === `c:${r.campaign?.name}` || (m === `k:${r.kind}` && !r.campaign))) return false;
    if (f.pilot && !(r.pilots.some((p) => p.id === f.pilot) || r.debrief?.owner === f.pilot)) return false;
    if (f.editor && r.editor !== f.editor) return false;
    if (f.aircraft && r.aircraft !== f.aircraft) return false;
    if (f.outcome && !(f.outcome === "missing" ? !r.debrief : r.debrief?.outcome === f.outcome)) return false;
    return inPeriod(r.date, f.period);
  });
  const votes = rows.flatMap((r) => (r.vote ? [r.vote.vote] : []));
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const nudge = async (r: FlightRow) => {
    setBusy(true);
    const res = await fetch("/api/zone/debriefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ act: "nudge", event: r.event, flight: r.flight }) }).then((x) => x.json()).catch(() => ({}));
    setBusy(false);
    setMsg(res.ok ? L.nudged.replace("{n}", r.pilots.map((p) => p.name).join(", ")) : L.err);
  };
  const resave = async () => {
    setBusy(true); setMsg(L.resaving);
    const evs = [...new Set(rows.filter((r) => r.debrief).map((r) => r.event))];
    let bad = 0, ok = 0;
    for (const ev of evs) {
      const res = await fetch("/api/zone/debrief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ act: "drive", event: ev, all: true }) }).then((x) => x.json()).catch(() => ({ bad: 1 }));
      if (res.ok) ok++;
      bad += Number(res.bad ?? (res.ok ? 0 : 1));
    }
    setBusy(false);
    setMsg(bad ? L.resaveBad.replace("{n}", String(bad)) : L.resaved.replace("{n}", String(ok)));
    setReload((n) => n + 1);
  };
  const ids = rows.map((r) => `${r.event}/${r.flight}`).join(",");
  return (
    <div className="mydeb">
      <p className="meta">{L.lead}</p>
      {!d.drive && <p className="warn">{L.dOff}</p>}
      <div className="mdnums">
        <span><b>{rows.length}</b>{L.nRows}</span>
        <span><b>{rows.filter((r) => r.debrief).length}</b>{L.nDone}</span>
        <span className={rows.some((r) => !r.debrief) ? "bad" : ""}><b>{rows.filter((r) => !r.debrief).length}</b>{L.nMiss}</span>
        <span><b>{votes.length ? (Math.round((votes.reduce((a, b) => a + b, 0) / votes.length) * 10) / 10) : "—"}</b>{L.nAvg}</span>
        <span className="wrow mdall">
          <a className="btn s o" href={`/api/zone/debriefs?scope=all&format=xlsx&lang=${lang}${rows.length !== d.rows.length ? `&ids=${encodeURIComponent(ids)}` : ""}`}>{L.export}</a>
          {d.drive && <button type="button" className="btn s o" disabled={busy || !rows.some((r) => r.debrief)} onClick={resave}>{L.resave}</button>}
        </span>
      </div>
      <div className="mdfilt">
        <label>{L.mission}<select value={f.mission} onChange={set("mission")}><option value="">{L.any}</option>
          {opts.camps.map((c) => <optgroup key={c} label={c}><option value={`c:${c}`}>{c} · {L.any.toLowerCase()}</option>{opts.campDays(c).map((r) => <option key={r.event} value={`e:${r.event}`}>Day {r.campaign!.day} · {r.title}</option>)}</optgroup>)}
          {(["training", "operation", "impromptu", "free", "jatf"] as const).map((k) => opts.single(k).length > 0 && <optgroup key={k} label={L.groups[k]}><option value={`k:${k}`}>{L.groups[k]} · {L.any.toLowerCase()}</option>{opts.single(k).map((r) => <option key={r.event} value={`e:${r.event}`}>{day(r.date)} · {r.title}</option>)}</optgroup>)}
        </select></label>
        <label>{L.pilot}<select value={f.pilot} onChange={set("pilot")}><option value="">{L.anyM}</option>{opts.pilots.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
        <label>{L.editor}<select value={f.editor} onChange={set("editor")}><option value="">{L.anyM}</option>{opts.editors.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
        <label>{L.aircraft}<select value={f.aircraft} onChange={set("aircraft")}><option value="">{L.anyM}</option>{opts.aircraft.map((a) => <option key={a}>{a}</option>)}</select></label>
        <label>{L.outcome}<select value={f.outcome} onChange={set("outcome")}><option value="">{L.anyM}</option>{Object.entries(L.out).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>{L.period}<select value={f.period} onChange={set("period")}>{Object.entries(L.periods).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      {msg && <p className="meta">{msg}</p>}
      {!d.rows.length ? <p className="meta">{L.none}</p> : !rows.length ? <p className="meta">{L.noneF}</p> :
        <div className="pmwrap"><table className="rlog mdtable">
          <thead><tr><th>{L.date}</th><th>{L.mission}</th><th>{L.flight}</th><th>{L.pilots}</th><th>{L.outcome}</th><th>{L.by}</th><th>{L.vote}</th><th>{L.drive}</th><th /></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={`${r.event}/${r.flight}`} className={r.debrief ? "" : "miss"}>
              <td>{day(r.date)}</td>
              <td><b>{missionName(r)}</b>{r.editor && <><br /><span className="meta">{L.editor}: {d.editors[r.editor] ?? r.editor}</span></>}</td>
              <td>{r.label}<br /><span className="meta">{r.aircraft}{r.task ? ` · ${r.task}` : ""}</span></td>
              <td>{r.pilots.map((p) => p.name).join(", ") || "—"}</td>
              <td><span className={`mdout o-${r.debrief?.outcome ?? "missing"}`}>{L.out[r.debrief?.outcome ?? "missing"]}</span></td>
              <td>{r.debrief?.byName ?? "—"}</td>
              <td>{r.vote ? <span title={r.vote.comment}>{r.vote.vote}{r.vote.comment ? " 💬" : ""}</span> : "—"}</td>
              <td>{!r.debrief ? "—" : r.drive?.url && !r.drive.err ? <a href={r.drive.url} target="_blank" rel="noreferrer" className="mdout o-success">{L.dOk} ↗</a> : r.drive?.err ? <span className="mdout o-fail">{L.dErr}</span> : <span className="mdout o-partial">{L.dQueue}</span>}</td>
              <td className="act"><span className="wrow">
                <a className="btn s o" href={`/${lang}/operazioni/${r.event}#debrief`}>{L.open}</a>
                {r.debrief ? <button type="button" className="btn s o" onClick={() => setEditing(r)}>{L.edit}</button>
                  : r.pilots.length > 0 && <button type="button" className="btn s" disabled={busy} onClick={() => nudge(r)}>{L.nudge}</button>}
              </span></td>
            </tr>))}</tbody>
        </table></div>}
      {editing && <EditDebrief L={L} row={editing} onClose={(changed) => { setEditing(null); if (changed) setReload((n) => n + 1); }} />}
    </div>
  );
}

type Full = Debrief & { id: string };
function EditDebrief({ L, row, onClose }: { L: L_; row: FlightRow; onClose: (changed: boolean) => void }) {
  const M = L.m;
  const [x, setX] = useState<Full | null>(null);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState(false);
  useEffect(() => {
    fetch(`/api/zone/debrief?event=${encodeURIComponent(row.event)}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((j: { debriefs: Full[] }) => setX(j.debriefs.find((b) => b.id === row.debrief?.id) ?? null)).catch(() => setFail(true));
  }, [row]);
  const save = async () => {
    if (!x) return;
    setBusy(true);
    const r = await fetch("/api/zone/debrief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ act: "edit-debrief", event: row.event, id: x.id, data: { task: x.task, outcome: x.outcome, outcomeNote: x.outcomeNote ?? "", stats: x.stats, recon: x.recon, points: x.points } }) }).catch(() => null);
    setBusy(false);
    if (r?.ok) onClose(true); else setFail(true);
  };
  const st = (k: keyof Debrief["stats"]) => (e: React.ChangeEvent<HTMLInputElement>) => x && setX({ ...x, stats: { ...x.stats, [k]: Math.max(0, Number(e.target.value) || 0) } });
  const pt = (i: number, k: keyof KeyPoint) => (e: React.ChangeEvent<HTMLTextAreaElement>) => x && setX({ ...x, points: x.points.map((p, j) => (j === i ? { ...p, [k]: e.target.value } : p)) });
  return (
    <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && onClose(false)}>
      <div className="opmodal-box wide mdedit">
        <h3 className="disp">{M.title} · {row.label}</h3>
        <p className="meta">{missionName(row)} · {M.by} {row.debrief?.byName}{x?.edits?.length ? ` · ${M.edits} ${x.edits.map((e) => e.by).join(", ")}` : ""}</p>
        {fail && <p className="warn">{M.fail}</p>}
        {!x ? !fail && <p className="meta">…</p> : <>
          <div className="opgrid c3">
            <label>{M.task}<input value={x.task} onChange={(e) => setX({ ...x, task: e.target.value })} /></label>
            <label>{M.outcome}<select value={x.outcome} onChange={(e) => setX({ ...x, outcome: e.target.value as Outcome })}>{(["success", "partial", "fail"] as const).map((o) => <option key={o} value={o}>{L.out[o]}</option>)}</select></label>
            <label>{M.note}<input value={x.outcomeNote ?? ""} onChange={(e) => setX({ ...x, outcomeNote: e.target.value })} /></label>
          </div>
          <div className="opgrid c3 mdstats">
            <label>{M.aa}<input type="number" min={0} value={x.stats.aa} onChange={st("aa")} /></label>
            <label>{M.ag}<input type="number" min={0} value={x.stats.ag} onChange={st("ag")} /></label>
            <label>{M.losses}<input type="number" min={0} value={x.stats.losses} onChange={st("losses")} /></label>
            <label>{M.ej}<input type="number" min={0} value={x.stats.ejections} onChange={st("ejections")} /></label>
          </div>
          <label className="wlab">{M.recon}<textarea rows={6} value={x.recon} onChange={(e) => setX({ ...x, recon: e.target.value })} /></label>
          <p className="wlab">{M.points}</p>
          {x.points.map((p, i) => (
            <div className="opgrid c3 mdpoint" key={i}>
              <label>{M.effect}<textarea rows={2} value={p.effect} onChange={pt(i, "effect")} /></label>
              <label>{M.cause}<textarea rows={2} value={p.cause} onChange={pt(i, "cause")} /></label>
              <label>{M.fix}<textarea rows={2} value={p.fix} onChange={pt(i, "fix")} /></label>
              <button type="button" className="linkish" onClick={() => setX({ ...x, points: x.points.filter((_, j) => j !== i) })}>{M.rmP}</button>
            </div>))}
          {x.points.length < 12 && <button type="button" className="btn s o" onClick={() => setX({ ...x, points: [...x.points, { effect: "", cause: "", fix: "" }] })}>+ {M.addP}</button>}
        </>}
        <div className="wrow"><button type="button" className="btn s o" onClick={() => onClose(false)}>{M.cancel}</button><button type="button" className="btn s" disabled={busy || !x} onClick={save}>{M.save}</button></div>
      </div>
    </div>
  );
}
