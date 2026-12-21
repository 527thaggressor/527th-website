"use client";
// «Cambiamenti del Day N» (Tommy 21/12/2026, preview intel-campagna-mappa-v2/6): a campaign Day made before the
// previous one was flown («Ripeti» or created early) lacks what came out of that mission. Only its editor sees the
// yellow notice, on the event page and in the Intel step of Crea evento; the window lists only what changed, each
// row with the action written on its two buttons. Nothing is compulsory: ignored, the map stays as it was made.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Lang } from "@/lib/i18n";
import type { OpMap } from "@/lib/intel-map";
import { pendingChanges, elTitle, type Change, type Report } from "@/lib/intel-sync";
import { INTEL_TYPES_EN } from "@/lib/debrief";

const TX = {
  it: {
    notice: "Questo Day è stato creato prima che il Day {d} fosse volato. Per questo la sua mappa Intel non contiene {n} emersi in quella missione. Controllali e scegli quali portare in questo Day.",
    one: "1 cambiamento", many: "{n} cambiamenti", open: "Controlla i cambiamenti",
    title: "Cambiamenti del Day {d} da portare nel Day {c}",
    intro: "Il Day {c} è stato creato copiando il Day {d} prima che fosse volato. Nel frattempo i piloti hanno segnalato nuove Intel, alcuni stati sono cambiati e l'editor del Day {d} può aver modificato la mappa. Per ogni cambiamento, scegli se portarlo nella mappa del Day {c}. Il Day {d} non viene modificato.",
    item: "Voce", what: "Cambiamento nel Day {d}", act: "Cosa fare nel Day {c}",
    fresh: "Nuova segnalazione", from: "Da", to: "a", added: "L'editor del Day {d} l'ha aggiunto", removed: "L'editor del Day {d} l'ha tolto",
    add: "Aggiungi", skip: "Non aggiungere", upd: "Aggiorna", leave: "Lascia", rm: "Togli", keep: "Tieni",
    by: "segnalato da {b}", all: "Porta tutti i cambiamenti", none: "Non portare niente", cancel: "Annulla", ok: "Applica", err: "Operazione non riuscita. Riprova.",
    state: { active: "Attivo", unconfirmed: "Non confermato", destroyed: "Distrutto" } as Record<string, string>,
  },
  en: {
    notice: "This Day was created before Day {d} was flown. So its Intel map lacks {n} that came out of that mission. Check them and choose which ones to bring into this Day.",
    one: "1 change", many: "{n} changes", open: "Check the changes",
    title: "Changes of Day {d} to bring into Day {c}",
    intro: "Day {c} was created by copying Day {d} before it was flown. Meanwhile the pilots reported new Intel, some states changed and the Day {d} editor may have changed the map. For each change, choose whether to bring it into the Day {c} map. Day {d} is not changed.",
    item: "Entry", what: "Change in Day {d}", act: "What to do in Day {c}",
    fresh: "New report", from: "From", to: "to", added: "The Day {d} editor added it", removed: "The Day {d} editor removed it",
    add: "Add", skip: "Don't add", upd: "Update", leave: "Keep", rm: "Remove", keep: "Keep",
    by: "reported by {b}", all: "Bring every change", none: "Bring nothing", cancel: "Cancel", ok: "Apply", err: "It didn't work. Try again.",
    state: { active: "Active", unconfirmed: "Unconfirmed", destroyed: "Destroyed" } as Record<string, string>,
  },
};

type Got = { none?: boolean; prev?: { id: string; day: number; date: string; map?: OpMap }; reports?: Report[]; pvp?: boolean; cur?: { id: string; map?: OpMap } | null };

/** map + onApply: Crea evento (the draft changes, saved with the event). event: the event page (saved here). */
export function IntelSync({ lang, campaign, map, onApply, event, onDone }: {
  lang: Lang; campaign: { name: string; day: number };
  map?: OpMap; onApply?: (shown: Change[], take: Set<string>, pvp: boolean) => void;
  event?: string; onDone?: () => void;
}) {
  const L = TX[lang];
  const [got, setGot] = useState<Got | null>(null);
  const [open, setOpen] = useState(false);
  const [take, setTake] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const load = useCallback(() => {
    if (!campaign.name || campaign.day < 2) return;
    const q = new URLSearchParams({ campaign: campaign.name, day: String(campaign.day), ...(event ? { event } : {}) });
    fetch(`/api/zone/intel-sync?${q}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => setGot(j)).catch(() => {});
  }, [campaign.name, campaign.day, event]);
  useEffect(load, [load]);
  const cur = map ?? got?.cur?.map;
  const list = useMemo(() => (got?.prev && cur?.on ? pendingChanges(cur, { day: got.prev.day, map: got.prev.map }, got.reports ?? []) : []), [got, cur]);
  if (!got?.prev || !list.length) return null;
  const d = got.prev.day, c = campaign.day;
  const f = (t: string) => t.replaceAll("{d}", String(d)).replaceAll("{c}", String(c));
  const count = list.length === 1 ? L.one : L.many.replace("{n}", String(list.length));
  const st = (s: string) => <span className={`ist ${s}`}>{L.state[s]}</span>;
  const show = () => { setTake(new Set(list.map((x) => x.key))); setErr(""); setOpen(true); };
  const pick = (k: string, on: boolean) => setTake((t) => { const n = new Set(t); if (on) n.add(k); else n.delete(k); return n; });
  const apply = async () => {
    if (onApply) { onApply(list, take, !!got.pvp); setOpen(false); return; }
    setBusy(true); setErr("");
    const r = await fetch("/api/zone/intel-sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, take: [...take], shown: list.map((x) => x.key) }) }).catch(() => null);
    setBusy(false);
    if (!r?.ok) { setErr(L.err); return; }
    setOpen(false); load(); onDone?.();
  };
  const row = (x: Change) => {
    const name = x.kind === "new" || x.kind === "state" ? x.report.what || x.report.type : elTitle(x.el);
    const sub = x.kind === "new" || x.kind === "state" ? `${lang === "en" ? INTEL_TYPES_EN[x.report.type] ?? x.report.type : x.report.type} · ${L.by.replace("{b}", x.report.byName)}` : "";
    const what = x.kind === "new" ? <>{L.fresh}, {st(x.report.state)}</> : x.kind === "state" ? <>{L.from} {st(x.from)} {L.to} {st(x.to)}</> : f(x.kind === "add" ? L.added : L.removed);
    const [yes, no] = x.kind === "new" || x.kind === "add" ? [L.add, L.skip] : x.kind === "state" ? [L.upd, <>{L.leave} {st(x.from)}</>] : [L.rm, L.keep];
    const on = take.has(x.key);
    return <div key={x.key} className="isync-row">
      <div><b>{name}</b>{sub && <small>{sub}</small>}</div>
      <div className="isync-what">{what}</div>
      <div className="isync-act">
        <button type="button" className={`chip${on ? " on" : ""}`} aria-pressed={on} onClick={() => pick(x.key, true)}>{yes}</button>
        <button type="button" className={`chip${!on ? " on" : ""}`} aria-pressed={!on} onClick={() => pick(x.key, false)}>{no}</button>
      </div>
    </div>;
  };
  return <>
    <div className="isync-note" role="status" data-guide="wiz-intel/sync">
      <span aria-hidden>⚠</span><p>{f(L.notice).replace("{n}", count)}</p>
      <button type="button" className="btn s" onClick={show}>{L.open}</button>
    </div>
    {open && <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="opmodal-box wide isync">
        <h3>{f(L.title)}</h3>
        <p className="meta">{f(L.intro)}</p>
        <div className="isync-row isync-head"><span>{L.item}</span><span>{f(L.what)}</span><span>{f(L.act)}</span></div>
        {list.map(row)}
        {err && <p className="meta err">{err}</p>}
        <div className="isync-foot">
          <button type="button" className="btn s o" onClick={() => setTake(new Set(list.map((x) => x.key)))}>{L.all}</button>
          <button type="button" className="btn s o" onClick={() => setTake(new Set())}>{L.none}</button>
          <span />
          <button type="button" className="btn s o" onClick={() => setOpen(false)}>{L.cancel}</button>
          <button type="button" className="btn s" disabled={busy} onClick={apply}>{L.ok}</button>
        </div>
      </div>
    </div>}
  </>;
}
