"use client";
// Operazioni, under the next op: the events I saved as drafts, to pick them up again
// or delete them (with a confirmation). Tommy 7/12/2026.
import { useEffect, useState } from "react";
import { useMe } from "../Zone";

type Draft = { id: string; title: string; date: string; published: boolean; by?: string | null; editor?: string; at: string };
const TX = {
  it: { one: "Hai un evento salvato in bozza", many: "Hai {n} eventi salvati in bozza", hint: "Non è ancora pubblicato: lo vedi solo tu.", edit: "Continua a modificare", del: "Elimina", sure: "Eliminare la bozza?", sureD: "«{t}» viene cancellato del tutto. Non si può annullare.", yes: "Elimina la bozza", no: "Annulla", saved: "salvata il", err: "Non sono riuscito a eliminarla: riprova." },
  en: { one: "You have an event saved as a draft", many: "You have {n} events saved as drafts", hint: "It isn't published yet: only you see it.", edit: "Keep editing", del: "Delete", sure: "Delete the draft?", sureD: "“{t}” is deleted for good. This can't be undone.", yes: "Delete the draft", no: "Cancel", saved: "saved on", err: "Couldn't delete it: try again." },
};

export function DraftsBox({ lang }: { lang: "it" | "en" }) {
  const me = useMe();
  const L = TX[lang];
  const [list, setList] = useState<Draft[]>([]);
  const [ask, setAsk] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  useEffect(() => {
    if (!me || !["officer", "warrant"].includes(me.level)) return;
    fetch("/api/zone/events", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).then((l: Draft[]) =>
      setList(l.filter((e) => !e.published && (e.editor ? e.editor === me.id : e.by === me.name)).sort((a, b) => b.at.localeCompare(a.at)))).catch(() => {});
  }, [me]);
  if (!list.length) return null;
  const when = (d: string) => new Date(d).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const del = async () => {
    if (!ask) return;
    setBusy(true); setErr(false);
    const r = await fetch(`/api/zone/events?id=${encodeURIComponent(ask.id)}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (r?.ok) { setList(list.filter((x) => x.id !== ask.id)); setAsk(null); } else setErr(true);
  };
  return (
    <section className="odrafts" aria-label={L.one}>
      <p className="odrafts-h"><b>✎ {list.length > 1 ? L.many.replace("{n}", String(list.length)) : L.one}</b> <span>{L.hint}</span></p>
      <ul>{list.map((e) => (
        <li key={e.id}>
          <span><b>{e.title}</b> <small>{L.saved} {when(e.at)}</small></span>
          <span className="wrow">
            <a className="btn s" href={`/${lang}/zona/nuovo-evento?id=${encodeURIComponent(e.id)}`}>{L.edit}</a>
            <button type="button" className="btn s o" onClick={() => { setErr(false); setAsk(e); }}>{L.del}</button>
          </span>
        </li>
      ))}</ul>
      {ask && (
        <div className="opmodal" role="dialog" aria-modal aria-labelledby="odraft-del">
          <div className="opmodal-box">
            <h3 id="odraft-del">{L.sure}</h3>
            <p className="meta">{L.sureD.replace("{t}", ask.title)}</p>
            {err && <p className="warn">{L.err}</p>}
            <div className="wrow">
              <button type="button" className="btn s o" disabled={busy} onClick={() => setAsk(null)}>{L.no}</button>
              <button type="button" className="btn s" disabled={busy} onClick={del}>{busy ? "…" : L.yes}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
