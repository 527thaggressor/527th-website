"use client";
// Intel of a campaign (design 6/12/2026; joined with the editor's map on 21/12, previews intel-campagna-mappa-v2):
// - «Tutta la campagna» = the situation today: the Intel map of the last Day published, every pilot report with
//   today's state, and «Aggiornamenti Intel», what came out of each Day flown (closed by default).
// - a Day = the situation before that mission: its Intel map as the editor made it (the reports he brought in keep
//   the state they had then) and, below, those reports. A Day without a map shows the earlier reports as they are now.
import { useEffect, useMemo, useState } from "react";
import { theatreOf, intelColor } from "@/lib/dcs-maps";
import { IntelMap, Diamond, type MapPoint } from "./IntelMap";
import { EventIntel } from "./EventIntel";
import type { Lang } from "@/lib/i18n";
import type { SquadEvent } from "@/lib/data";
import type { Intel } from "@/lib/debrief";
import { INTEL_TYPES_EN } from "@/lib/debrief";
import type { OpMap } from "@/lib/intel-map";
import { elState, type DayUpdate } from "@/lib/intel-sync";
import { COORD_FORMATS, formatCoord } from "@/lib/coords";
import { useMe, MembersOnly } from "../Zone";
import { useCoordFormat } from "./CoordInput";
import { GuideButton } from "../guide/Guide";
import { zt } from "@/lib/zone";

type Rep = Intel & { id: string; at: string };
type DayRow = { id: string; day: number; date: string; title: string; over: boolean; map: boolean; ev: SquadEvent };
type Data = { name: string; theatre?: string; pvp: boolean; ended: boolean; hidden: number; staff: boolean; days: DayRow[]; intel: Rep[] };
type Upd = DayUpdate & { day: number; date: string };
const TX = {
  it: { k: "Intel della campagna", all: "Tutta la campagna", next: "prossimo", type: "Tipo", allTypes: "Tutti i tipi", state: { active: "Attivo", unconfirmed: "Non confermato", destroyed: "Distrutto" } as Record<string, string>, allStates: "Tutti gli stati", fmt: "Coordinate in", none: "Nessuna segnalazione.", by: "da", src: { debrief: "debrief", editor: "editor" } as Record<string, string>, hidden: "{n} voci dell'altra coalizione sono CLASSIFIED fino alla fine della campagna.", print: "Esporta PDF", approx: "posizione approssimata", alt: "ft",
    now: "Situazione attuale", before: "Situazione prima del Day {n}", mapL: "Mappa", repL: "Segnalazioni", noMap: "Questo Day non ha la mappa dell'editor", noMapAll: "Nessun Day ha la mappa dell'editor", allNow: "Tutti i Day, con lo stato attuale", upTo: "Fino al Day {n}, con lo stato di allora", upToNow: "Fino al Day {n}, con lo stato attuale", firstDay: "Nessuna: è il primo Day",
    reports: "Segnalazioni dei piloti", updates: "Aggiornamenti Intel", loading: "Caricamento…", noUpd: "Nessun Day è stato ancora volato.",
    fresh: "{n} nuove segnalazioni", fresh1: "1 nuova segnalazione", changed: "{n} stati cambiati", changed1: "1 stato cambiato", added: "{n} elementi aggiunti dall'editor", added1: "1 elemento aggiunto dall'editor", removed: "{n} elementi tolti dall'editor", removed1: "1 elemento tolto dall'editor", nothing: "Nessun cambiamento.", edMap: "mappa dell'editor", from: "da", to: "a" },
  en: { k: "Campaign Intel", all: "Whole campaign", next: "next", type: "Type", allTypes: "All types", state: { active: "Active", unconfirmed: "Unconfirmed", destroyed: "Destroyed" } as Record<string, string>, allStates: "All states", fmt: "Coordinates in", none: "No reports.", by: "by", src: { debrief: "debrief", editor: "editor" } as Record<string, string>, hidden: "{n} entries of the other coalition are CLASSIFIED until the campaign ends.", print: "Export PDF", approx: "approximate position", alt: "ft",
    now: "Current situation", before: "Situation before Day {n}", mapL: "Map", repL: "Reports", noMap: "This Day has no editor's map", noMapAll: "No Day has an editor's map", allNow: "Every Day, with today's state", upTo: "Up to Day {n}, with the state they had then", upToNow: "Up to Day {n}, with today's state", firstDay: "None: this is the first Day",
    reports: "Pilot reports", updates: "Intel updates", loading: "Loading…", noUpd: "No Day has been flown yet.",
    fresh: "{n} new reports", fresh1: "1 new report", changed: "{n} states changed", changed1: "1 state changed", added: "{n} elements added by the editor", added1: "1 element added by the editor", removed: "{n} elements removed by the editor", removed1: "1 element removed by the editor", nothing: "No changes.", edMap: "editor's map", from: "from", to: "to" },
};

export function IntelPage({ lang, campaign }: { lang: Lang; campaign: string }) {
  const L = TX[lang];
  const me = useMe();
  const [d, setD] = useState<Data | null>(null);
  const [day, setDay] = useState(0);
  const [type, setType] = useState("");
  const [state, setState] = useState("");
  const [fmt, setFmt] = useCoordFormat();
  const [big, setBig] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [snap, setSnap] = useState<OpMap | undefined>(undefined);
  const [upd, setUpd] = useState<Upd[] | null | "wait">(null);
  useEffect(() => { if (me) fetch(`/api/zone/intel?campaign=${encodeURIComponent(campaign)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then(setD).catch(() => {}); }, [me, campaign]);
  const T = theatreOf(d?.theatre);
  const intel = useMemo(() => d?.intel ?? [], [d]);
  const latest = useMemo(() => [...(d?.days ?? [])].reverse().find((x) => x.map), [d]);
  const shown = day ? d?.days.find((x) => x.day === day) : latest;
  const withMap = !!(shown?.map && T);
  useEffect(() => setSnap(undefined), [shown?.id]);
  // The reports of a Day: those its editor brought into the map, with the state they had then.
  const cards: Rep[] = useMemo(() => {
    if (!day) return intel;
    if (!withMap) return intel.filter((x) => x.day != null && x.day < day);
    const els = new Map((snap?.els ?? []).flatMap((e) => (e.iref ? [[e.iref, e] as const] : [])));
    return intel.flatMap((x) => { const e = els.get(x.id); return e ? [{ ...x, state: elState(e) ?? x.state }] : []; });
  }, [day, intel, withMap, snap]);
  const list = cards.filter((x) => (!type || x.type === type) && (!state || x.state === state));
  const points: MapPoint[] = list.filter((x) => x.lat != null && x.lon != null).map((x) => ({ id: x.id, lat: x.lat!, lon: x.lon!, label: x.what, color: intelColor(x), approx: x.approx, state: x.state }));
  const pick = (id: string | null) => { setSel(id); if (id) document.getElementById(`intel-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }); };
  const types = [...new Set(intel.map((x) => x.type))];
  const setSt = async (x: Rep, s: string) => {
    await fetch("/api/zone/debrief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: x.event, act: "intel-state", id: x.id, state: s }) });
    setD((o) => o && { ...o, intel: o.intel.map((y) => (y.id === x.id ? { ...y, state: s as Intel["state"] } : y)) });
  };
  const loadUpd = () => {
    if (upd) return;
    setUpd("wait");
    fetch(`/api/zone/intel-updates?campaign=${encodeURIComponent(campaign)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => setUpd(j?.days ?? [])).catch(() => setUpd([]));
  };
  const date = (iso: string) => new Date(iso).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { weekday: "short", day: "numeric", month: "short" });
  const nextDay = d?.days.find((x) => !x.over)?.day;
  const st = (s: string) => <span className={`ist ${s}`}>{L.state[s]}</span>;
  const n = (k: number, one: string, many: string) => (k === 1 ? one : many.replace("{n}", String(k)));
  const repText = !day ? L.allNow : day <= Math.min(...(d?.days.map((x) => x.day) ?? [day])) && !intel.some((x) => x.day != null && x.day < day) ? L.firstDay : (withMap ? L.upTo : L.upToNow).replace("{n}", String(day - 1));
  return (
    <MembersOnly t={zt(lang)} next={`/${lang}/operazioni/intel/${encodeURIComponent(campaign)}`}>
      <p className="k">{L.k}</p>
      <div className="phead"><h1 className="disp page">{campaign}</h1><span className="wrow"><GuideButton topic="intel-camp" lang={lang} /><button type="button" className="btn s o" onClick={() => print()}>{L.print}</button></span></div>
      {d && <div className="intelp">
        <div className="optabs wrap" data-guide="intel-camp/day">
          <button type="button" className={`chip${day === 0 ? " on" : ""}`} onClick={() => setDay(0)}>{L.all} ({intel.length})</button>
          {d.days.map((x) => <button type="button" key={x.id} className={`chip${day === x.day ? " on" : ""}`} onClick={() => setDay(x.day)}>Day {x.day}{x.day === nextDay ? ` · ${L.next}` : ""}</button>)}
        </div>
        <div className="opfilters">
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label={L.type}><option value="">{L.allTypes}</option>{types.map((t) => <option key={t} value={t}>{lang === "en" ? INTEL_TYPES_EN[t] ?? t : t}</option>)}</select>
          <select value={state} onChange={(e) => setState(e.target.value)}><option value="">{L.allStates}</option>{Object.entries(L.state).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <label className="oprow">{L.fmt} <select value={fmt} onChange={(e) => setFmt(e.target.value as never)}>{COORD_FORMATS.map((f) => <option key={f.id} value={f.id}>{lang === "en" ? f.en : f.it}</option>)}</select></label>
        </div>
        {d.hidden > 0 && <p className="classnote">CLASSIFIED · {L.hidden.replace("{n}", String(d.hidden))}</p>}
        <div className="icsrc" data-guide="intel-camp/now">
          <b>{day ? L.before.replace("{n}", String(day)) : L.now}</b>
          <span><small>{L.mapL}</small>{shown?.map ? `Day ${shown.day} · ${date(shown.date)}` : day ? L.noMap : L.noMapAll}</span>
          <span><small>{L.repL}</small>{repText}</span>
        </div>
        {withMap && shown ? <EventIntel key={`${shown.id}-${day ? "d" : "n"}`} ev={shown.ev} lang={lang} mode={day ? "day" : "now"} reports={intel} onMap={setSnap} />
          : T && <IntelMap theatre={T} points={points} selected={sel} onSelect={pick} fmt={fmt} lang={lang} />}
        {!day && <details className="fold" onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && loadUpd()} data-guide="intel-camp/updates">
          <summary>{L.updates}</summary>
          <div className="icupd">
            {upd === "wait" || upd === null ? <p className="meta">{L.loading}</p> : !upd.length ? <p className="meta">{L.noUpd}</p>
              : upd.map((u) => {
                const sum = [u.fresh.length && n(u.fresh.length, L.fresh1, L.fresh), u.states.length && n(u.states.length, L.changed1, L.changed), u.added.length && n(u.added.length, L.added1, L.added), u.removed.length && n(u.removed.length, L.removed1, L.removed)].filter(Boolean).join(", ");
                return <details key={u.day} className="fold">
                  <summary>Day {u.day}<span className="icupd-d">{date(u.date)} · {sum || L.nothing}</span></summary>
                  {sum ? <ul className="icupd-l">
                    {u.fresh.map((r) => <li key={`f${r.id}`}><i className="p">+</i><b>{r.what || r.type}</b>{st(r.state)}<small>{L.by} {r.byName}</small></li>)}
                    {u.states.map((x) => <li key={`s${x.report.id}`}><i className="c">●</i><b>{x.report.what || x.report.type}</b><small>{L.from}</small>{st(x.from)}<small>{L.to}</small>{st(x.to)}</li>)}
                    {u.added.map((t, i) => <li key={`a${i}`}><i className="p">+</i><b>{t}</b><small>{L.edMap}</small></li>)}
                    {u.removed.map((t, i) => <li key={`r${i}`}><i className="m">−</i><b>{t}</b><small>{L.edMap}</small></li>)}
                  </ul> : <p className="meta">{L.nothing}</p>}
                </details>;
              })}
          </div>
        </details>}
        <details className="fold" open data-guide="intel-camp/reports">
          <summary>{L.reports} <span className="fold-n">{list.length}</span></summary>
          {!list.length ? <p className="meta">{L.none}</p> : <div className="intelgrid">{list.map((x) => (
            <article key={x.id} id={`intel-${x.id}`} className={`intelcard st-${x.state} c-${x.coal}${sel === x.id ? " sel" : ""}`} onClick={(e) => { if (T && !withMap && x.lat != null && !(e.target as Element).closest("button")) setSel(x.id); }}>
              <header>{T && x.lat != null && <Diamond color={intelColor(x)} approx={x.approx} state={x.state} />}<span className="tag o">{lang === "en" ? INTEL_TYPES_EN[x.type] ?? x.type : x.type}</span><b>{x.what}</b><span className={`ist ${x.state}`}>{L.state[x.state]}</span></header>
              {x.desc && <p>{x.desc}</p>}
              {x.lat != null && x.lon != null && <p className="coord">{formatCoord({ lat: x.lat, lon: x.lon }, fmt)}{x.alt != null ? ` · ${x.alt} ${L.alt}` : ""}{x.approx ? ` · ${L.approx}` : ""}</p>}
              {x.photos.length > 0 && <div className="iph">{x.photos.map((p) => { const u = `/api/events/${x.event}/file?f=${encodeURIComponent(p.id)}&inline=1`; return <button type="button" key={p.id} onClick={() => setBig(u)}><img src={u} alt={p.name} /></button>; })}</div>}
              <p className="meta">Day {x.day} · {L.src[x.source]} · {L.by} {x.byName}</p>
              {d.staff && !day && <div className="wrow">{Object.keys(L.state).map((k) => <button type="button" key={k} className={`pill sm${x.state === k ? " on c-all" : ""}`} onClick={() => setSt(x, k)}>{L.state[k]}</button>)}</div>}
            </article>
          ))}</div>}
        </details>
      </div>}
      {big && <div className="opmodal" onClick={() => setBig(null)}><img className="opbig" src={big} alt="" /></div>}
    </MembersOnly>
  );
}
