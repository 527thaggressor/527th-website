"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ACTION_LABEL, SECTION_LABEL, actionLabel, sectionLabel } from "@/lib/audit-labels";
import type { AuditRow } from "@/lib/audit";
import type { AdminRequest } from "@/lib/admin-requests";

// Pannello admin > Registro (Tommy, 8/12/2026): every change made with admin powers, written by
// the site alone. Nobody adds, changes or deletes a line. Filters, Excel, the requests waiting
// for an officer, and «Rimetti» on the parameters.
const TX = {
  it: {
    lead: "Ogni cambiamento fatto con poteri da admin, nel pannello e nel resto del sito. Si scrive da solo: nessuno può aggiungere, cancellare o modificare righe, nemmeno gli officer.",
    waiting: "Richieste in attesa di un officer", noWaiting: "Nessuna richiesta in attesa.", asked: "chiesta da {by} il {at}", confirm: "Conferma", refuse: "Rifiuta",
    own: "è una tua richiesta: la conferma un altro officer", needOfficer: "la conferma un officer", confirmSure: "Confermi? L'azione parte subito.", refuseSure: "Rifiutare la richiesta?", cancel: "Annulla richiesta", cancelSure: "Annullare la tua richiesta? Non cambia niente.",
    who: "Chi l'ha fatto", on: "Su chi", any: "tutti", anyF: "tutte", period: "Periodo", today: "oggi", d7: "ultimi 7 giorni", d30: "ultimi 30 giorni", all: "sempre", custom: "da – a",
    section: "Sezione", action: "Azione", outcome: "Esito", requests: "Solo con conferma", params: "Solo Standard e parametri", search: "Cerca nomi, file, eventi…",
    when: "Quando", by: "Chi", what: "Sezione · azione", target: "Su chi / cosa", change: "Prima → dopo", res: "Esito", det: "Dettagli",
    out: { done: "Fatto", pending: "In attesa", approved: "Confermato", denied: "Rifiutato", cancelled: "Annullato" } as Record<string, string>, by2: "da {who}",
    lv: { officer: "Officer", warrant: "Warrant", aggressor: "Aggressor", cadet: "Cadetto", guest: "Guest", site: "Automatico" } as Record<string, string>,
    more: "Carica altri", xlsx: "Scarica Excel", none: "Nessuna riga con questi filtri.", count: "{n} righe", clear: "Togli i filtri", onX: "solo su {n}",
    undo: "Rimetti {v}", undoSure: "Rimettere «{n}» a {v}?", undone: "Rimesso.", err: "Non riesco a leggere il Registro: riprova tra poco.", saveErr: "Non riuscito: riprova.", self: "Non puoi confermare una tua richiesta.", failed: "Confermata, ma non è riuscita",
  },
  en: {
    lead: "Every change made with admin powers, in the panel and on the rest of the site. It writes itself: nobody can add, delete or change lines, not even the officers.",
    waiting: "Requests waiting for an officer", noWaiting: "No requests waiting.", asked: "asked by {by} on {at}", confirm: "Confirm", refuse: "Refuse",
    own: "your own request: another officer confirms it", needOfficer: "an officer confirms it", confirmSure: "Confirm? It runs at once.", refuseSure: "Refuse the request?", cancel: "Cancel request", cancelSure: "Cancel your request? Nothing changes.",
    who: "Who did it", on: "On whom", any: "everyone", anyF: "all", period: "Period", today: "today", d7: "last 7 days", d30: "last 30 days", all: "always", custom: "from – to",
    section: "Section", action: "Action", outcome: "Outcome", requests: "Only with confirmation", params: "Only Standards and parameters", search: "Search names, files, events…",
    when: "When", by: "Who", what: "Section · action", target: "On whom / what", change: "Before → after", res: "Outcome", det: "Details",
    out: { done: "Done", pending: "Waiting", approved: "Confirmed", denied: "Refused", cancelled: "Cancelled" } as Record<string, string>, by2: "by {who}",
    lv: { officer: "Officer", warrant: "Warrant", aggressor: "Aggressor", cadet: "Cadet", guest: "Guest", site: "Automatic" } as Record<string, string>,
    more: "Load more", xlsx: "Download Excel", none: "No lines with these filters.", count: "{n} lines", clear: "Clear filters", onX: "only on {n}",
    undo: "Put back {v}", undoSure: "Put «{n}» back to {v}?", undone: "Put back.", err: "Can't read the Log: try again shortly.", saveErr: "Didn't work: try again.", self: "You can't confirm your own request.", failed: "Confirmed, but it failed",
  },
};

type Period = "all" | "today" | "d7" | "d30" | "custom";
type Data = { rows: AuditRow[]; more: boolean; people?: { id: string; name: string }[]; requests?: AdminRequest[]; me: string; officer: boolean; superAdmin?: boolean };

export function AdminRegistro({ lang, section0 = "" }: { lang: string; section0?: string }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const loc = lang === "en" ? "en-GB" : "it-IT";
  const fmt = (d: string) => new Date(d).toLocaleString(loc, { dateStyle: "short", timeStyle: "short" });
  const [by, setBy] = useState(""), [on, setOn] = useState<{ id: string; name: string } | null>(null);
  const [period, setPeriod] = useState<Period>(section0 ? "all" : "d30"), [from, setFrom] = useState(""), [to, setTo] = useState("");
  const [section, setSection] = useState(section0), [action, setAction] = useState(""), [outcome, setOutcome] = useState("");
  const [requests, setRequests] = useState(false), [q, setQ] = useState(""), [qq, setQq] = useState("");
  const [d, setD] = useState<Data | null>(null), [people, setPeople] = useState<{ id: string; name: string }[]>([]), [reqs, setReqs] = useState<AdminRequest[]>([]);
  const [err, setErr] = useState(""), [msg, setMsg] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false);
  useEffect(() => { const h = setTimeout(() => setQq(q.trim()), 350); return () => clearTimeout(h); }, [q]);

  const params = useMemo(() => {
    const p = new URLSearchParams();
    if (by) p.set("by", by);
    if (on) p.set("on", on.id);
    const day = 864e5, now = Date.now();
    if (period === "today") { const t = new Date(); t.setHours(0, 0, 0, 0); p.set("from", t.toISOString()); }
    if (period === "d7") p.set("from", new Date(now - 7 * day).toISOString());
    if (period === "d30") p.set("from", new Date(now - 30 * day).toISOString());
    if (period === "custom") { if (from) p.set("from", new Date(`${from}T00:00:00`).toISOString()); if (to) p.set("to", new Date(`${to}T23:59:59`).toISOString()); }
    if (section) p.set("section", section);
    if (action) p.set("action", action);
    if (outcome) p.set("outcome", outcome);
    if (requests) p.set("requests", "1");
    if (qq) p.set("q", qq);
    return p;
  }, [by, on, period, from, to, section, action, outcome, requests, qq]);

  const load = useCallback((more?: string) => {
    const p = new URLSearchParams(params);
    if (more) p.set("before", more);
    fetch(`/api/zone/admin/registro?${p}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject())).then((j: Data) => {
      setErr("");
      setD((old) => (more && old ? { ...j, rows: [...old.rows, ...j.rows] } : j));
      if (j.people) setPeople(j.people);
      if (j.requests) setReqs(j.requests);
    }).catch(() => setErr(L.err));
  }, [params, L.err]);
  useEffect(() => { load(); }, [load]);

  const decide = async (r: AdminRequest, approve: boolean, cancel = false) => {
    if (!confirm(cancel ? L.cancelSure : approve ? L.confirmSure : L.refuseSure)) return;
    setBusy(true); setMsg((x) => ({ ...x, [r.id]: "…" }));
    const res = await fetch("/api/zone/admin/registro", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id, approve, cancel }) }).catch(() => null);
    const j = (await res?.json().catch(() => null)) as { error?: string; message?: string } | null;
    setBusy(false);
    setMsg((x) => ({ ...x, [r.id]: res?.ok ? "" : j?.error === "self" ? L.self : j?.error === "failed" ? `${L.failed}: ${j.message ?? ""}` : L.saveErr }));
    load();
  };
  const undo = async (r: AuditRow) => {
    if (!r.targetId || !r.before || !confirm(L.undoSure.replace("{n}", r.target ?? r.targetId).replace("{v}", r.before))) return;
    setMsg((x) => ({ ...x, [r.id]: "…" }));
    const res = await fetch("/api/zone/stats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ act: "params", undo: true, values: { [r.targetId]: r.before } }) }).catch(() => null);
    setMsg((x) => ({ ...x, [r.id]: res?.ok ? L.undone : L.saveErr }));
    if (res?.ok) load();
  };

  const sections = Object.keys(SECTION_LABEL).sort((a, b) => sectionLabel(a, lang).localeCompare(sectionLabel(b, lang)));
  const actions = Object.keys(ACTION_LABEL).filter((a) => !/^(pm|file)-(request|approve|deny|edit|auto|name|confirm|undo)$/.test(a)).sort((a, b) => actionLabel(a, lang).localeCompare(actionLabel(b, lang)));
  const filtered = !!(by || on || period !== "d30" || section || action || outcome || requests || qq);
  // The filter chip stays on one line (Tommy 18/12/2026): only the first part of the target
  // (a NOTAM's number, not its list of files), the whole of it in the tooltip.
  const short = (t: string) => { const a = t.split(" · ")[0].trim(); return a.length > 40 ? `${a.slice(0, 39)}…` : a; };
  const clear = () => { setBy(""); setOn(null); setPeriod("d30"); setSection(""); setAction(""); setOutcome(""); setRequests(false); setQ(""); };
  const paramsOnly = section === "parametri";

  return (
    <div className="registro">
      <p className="meta">{L.lead}</p>
      {d && <div className="rgwait">
        <h3 className="disp">{L.waiting}{reqs.length > 0 && <small> ({reqs.length})</small>}</h3>
        {!reqs.length ? <p className="meta">{L.noWaiting}</p> : <ul className="mcards rreqs">{reqs.map((r) => (
          <li key={r.id}>
            <span><b>{sectionLabel(r.section, lang)}</b> · {r.summary}</span>
            <small className="meta">{L.asked.replace("{by}", r.by).replace("{at}", fmt(r.at))}</small>
            {d.officer && (r.byId !== d.me || d.superAdmin) ? <span className="wrow">
              <button type="button" className="btn s" disabled={busy || r.state !== "pending"} onClick={() => decide(r, true)}>{L.confirm}</button>
              <button type="button" className="btn s o" disabled={busy || r.state !== "pending"} onClick={() => decide(r, false)}>{L.refuse}</button>
            </span> : <small className="meta">{r.byId === d.me ? L.own : L.needOfficer}</small>}
            {r.byId === d.me && <span className="wrow"><button type="button" className="btn s o" disabled={busy || r.state !== "pending"} onClick={() => decide(r, false, true)}>{L.cancel}</button></span>}
            {msg[r.id] && <small className="warn" aria-live="polite">{msg[r.id]}</small>}
          </li>
        ))}</ul>}
      </div>}

      <div className="mtools rgf">
        <label>{L.who} <select value={by} onChange={(e) => setBy(e.target.value)}><option value="">{L.any}</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>{L.period} <select value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
          {(["today", "d7", "d30", "all", "custom"] as const).map((k) => <option key={k} value={k}>{L[k]}</option>)}
        </select></label>
        {period === "custom" && <span className="rgdates"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="da" /> – <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="a" /></span>}
        <label>{L.section} <select value={section} onChange={(e) => { setSection(e.target.value); setAction(""); }}><option value="">{L.anyF}</option>{sections.map((s) => <option key={s} value={s}>{sectionLabel(s, lang)}</option>)}</select></label>
        <label>{L.action} <select value={action} onChange={(e) => setAction(e.target.value)}><option value="">{L.anyF}</option>{actions.map((a) => <option key={a} value={a}>{actionLabel(a, lang)}</option>)}</select></label>
        <label>{L.outcome} <select value={outcome} onChange={(e) => setOutcome(e.target.value)}><option value="">{L.any}</option>{["done", "pending", "approved", "denied", "cancelled"].map((o) => <option key={o} value={o}>{L.out[o]}</option>)}</select></label>
        <label className="chip"><input type="checkbox" checked={requests} onChange={(e) => setRequests(e.target.checked)} /> {L.requests}</label>
        <button type="button" className={paramsOnly ? "chip on" : "chip"} aria-pressed={paramsOnly} onClick={() => { setSection(paramsOnly ? "" : "parametri"); setAction(""); }}>{L.params}</button>
        <input className="hsearch" type="search" placeholder={L.search} value={q} onChange={(e) => setQ(e.target.value)} />
        {on && <button type="button" className="chip on rgon" title={L.onX.replace("{n}", on.name)} onClick={() => setOn(null)}>{L.onX.replace("{n}", short(on.name))} ✕</button>}
        {filtered && <button type="button" className="chip" onClick={clear}>{L.clear}</button>}
        <a className="btn s" href={`/api/zone/admin/registro?${params}&format=xlsx&lang=${lang === "en" ? "en" : "it"}`}>{L.xlsx}</a>
      </div>

      {err && <p className="warn">{err}</p>}
      {!d && !err && <p className="meta">…</p>}
      {d && <>
        <p className="meta">{L.count.replace("{n}", `${d.rows.length}${d.more ? "+" : ""}`)}</p>
        {!d.rows.length ? <p className="meta">{L.none}</p> : <div className="rgscroll"><table className="rlog rgtab">
          <thead><tr><th>{L.when}</th><th>{L.by}</th><th>{L.what}</th><th>{L.target}</th><th>{L.change}</th><th>{L.res}</th><th>{L.det}</th></tr></thead>
          <tbody>{d.rows.map((r) => (
            <tr key={r.id}>
              <td className="nowrap">{fmt(r.at)}</td>
              <td><b>{r.by}</b><small className="meta">{L.lv[r.byLevel ?? ""] ?? r.byLevel ?? ""}</small></td>
              <td>{sectionLabel(r.section, lang)}<small className="meta">{actionLabel(r.action, lang)}</small></td>
              <td>{r.target ? (r.targetId && r.section !== "parametri" ? <button type="button" className="linkish" title={L.onX.replace("{n}", r.target)} onClick={() => setOn({ id: r.targetId!, name: r.target! })}>{r.target}</button> : r.target) : "—"}</td>
              <td>{r.before || r.after ? <>{r.before ?? "—"} <span aria-hidden>→</span> {r.after ?? "—"}</> : "—"}</td>
              <td><em className={`st st-${r.outcome}`}>{L.out[r.outcome] ?? r.outcome}</em>{r.who && <small className="meta">{L.by2.replace("{who}", r.who)}</small>}</td>
              <td>{r.details && <small className="meta rgdet">{r.details}</small>}
                {r.section === "parametri" && r.outcome === "done" && r.before && r.targetId && <button type="button" className="btn s o" onClick={() => undo(r)}>↶ {L.undo.replace("{v}", r.before)}</button>}
                {msg[r.id] && <small className="meta" aria-live="polite">{msg[r.id]}</small>}
              </td>
            </tr>
          ))}</tbody>
        </table></div>}
        {d.more && <p><button type="button" className="btn s o" onClick={() => load(d.rows[d.rows.length - 1]?.at)}>{L.more}</button></p>}
      </>}
    </div>
  );
}
