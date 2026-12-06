"use client";
// Intel of a campaign (design 6/12/2026; map tried in the admin lab, then added on 6/12): a tab per Day plus the
// whole campaign, filters, coordinates in the format the reader picks, photos.
import { useEffect, useState } from "react";
import { theatreOf, intelColor } from "@/lib/dcs-maps";
import { IntelMap, Diamond, type MapPoint } from "./IntelMap";
import type { Lang } from "@/lib/i18n";
import type { Intel } from "@/lib/debrief";
import { INTEL_TYPES_EN } from "@/lib/debrief";
import { COORD_FORMATS, formatCoord } from "@/lib/coords";
import { useMe, MembersOnly } from "../Zone";
import { useCoordFormat } from "./CoordInput";
import { zt } from "@/lib/zone";

type Data = { name: string; theatre?: string; pvp: boolean; ended: boolean; hidden: number; staff: boolean; days: { id: string; day: number; date: string; title: string; over: boolean }[]; intel: (Intel & { id: string; at: string })[] };
const TX = {
  it: { k: "Intel della campagna", all: "Tutta la campagna", type: "Tipo", allTypes: "Tutti i tipi", state: { active: "Attivo", unconfirmed: "Non confermato", destroyed: "Distrutto" } as Record<string, string>, allStates: "Tutti gli stati", fmt: "Coordinate in", none: "Nessuna voce.", by: "da", src: { debrief: "debrief", editor: "editor" } as Record<string, string>, hidden: "{n} voci dell'altra coalizione sono CLASSIFIED fino alla fine della campagna.", print: "Esporta PDF", approx: "posizione approssimata", alt: "ft", login: "Accedi" },
  en: { k: "Campaign Intel", all: "Whole campaign", type: "Type", allTypes: "All types", state: { active: "Active", unconfirmed: "Unconfirmed", destroyed: "Destroyed" } as Record<string, string>, allStates: "All states", fmt: "Coordinates in", none: "No entries.", by: "by", src: { debrief: "debrief", editor: "editor" } as Record<string, string>, hidden: "{n} entries of the other coalition are CLASSIFIED until the campaign ends.", print: "Export PDF", approx: "approximate position", alt: "ft", login: "Sign in" },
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
  useEffect(() => { if (me) fetch(`/api/zone/intel?campaign=${encodeURIComponent(campaign)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then(setD).catch(() => {}); }, [me, campaign]);
  const list = (d?.intel ?? []).filter((x) => (!day || x.day === day) && (!type || x.type === type) && (!state || x.state === state));
  const T = theatreOf(d?.theatre);
  const points: MapPoint[] = list.filter((x) => x.lat != null && x.lon != null).map((x) => ({ id: x.id, lat: x.lat!, lon: x.lon!, label: x.what, color: intelColor(x), approx: x.approx, state: x.state }));
  const pick = (id: string | null) => { setSel(id); if (id) document.getElementById(`intel-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }); };
  const types = [...new Set((d?.intel ?? []).map((x) => x.type))];
  const setSt = async (x: Data["intel"][number], s: string) => {
    await fetch("/api/zone/debrief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: x.event, act: "intel-state", id: x.id, state: s }) });
    setD((o) => o && { ...o, intel: o.intel.map((y) => (y.id === x.id ? { ...y, state: s as Intel["state"] } : y)) });
  };
  return (
    <MembersOnly t={zt(lang)} next={`/${lang}/operazioni/intel/${encodeURIComponent(campaign)}`}>
      <p className="k">{L.k}</p>
      <div className="phead"><h1 className="disp page">{campaign}</h1><button type="button" className="btn s o" onClick={() => print()}>{L.print}</button></div>
      {d && <div className="intelp">
        <div className="optabs wrap">
          <button type="button" className={`chip${day === 0 ? " on" : ""}`} onClick={() => setDay(0)}>{L.all} ({d.intel.length})</button>
          {d.days.map((x) => <button type="button" key={x.id} className={`chip${day === x.day ? " on" : ""}`} onClick={() => setDay(x.day)}>Day {x.day} ({d.intel.filter((i) => i.day === x.day).length})</button>)}
        </div>
        <div className="opfilters">
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label={L.type}><option value="">{L.allTypes}</option>{types.map((t) => <option key={t} value={t}>{lang === "en" ? INTEL_TYPES_EN[t] ?? t : t}</option>)}</select>
          <select value={state} onChange={(e) => setState(e.target.value)}><option value="">{L.allStates}</option>{Object.entries(L.state).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <label className="oprow">{L.fmt} <select value={fmt} onChange={(e) => setFmt(e.target.value as never)}>{COORD_FORMATS.map((f) => <option key={f.id} value={f.id}>{lang === "en" ? f.en : f.it}</option>)}</select></label>
        </div>
        {d.hidden > 0 && <p className="classnote">CLASSIFIED · {L.hidden.replace("{n}", String(d.hidden))}</p>}
        {T && <IntelMap theatre={T} points={points} selected={sel} onSelect={pick} fmt={fmt} lang={lang} />}
        {!list.length && <p className="meta">{L.none}</p>}
        <div className="intelgrid">{list.map((x) => (
          <article key={x.id} id={`intel-${x.id}`} className={`intelcard st-${x.state} c-${x.coal}${sel === x.id ? " sel" : ""}`} onClick={(e) => { if (T && x.lat != null && !(e.target as Element).closest("button")) setSel(x.id); }}>
            <header>{T && x.lat != null && <Diamond color={intelColor(x)} approx={x.approx} state={x.state} />}<span className="tag o">{lang === "en" ? INTEL_TYPES_EN[x.type] ?? x.type : x.type}</span><b>{x.what}</b><span className={`ist ${x.state}`}>{L.state[x.state]}</span></header>
            {x.desc && <p>{x.desc}</p>}
            {x.lat != null && x.lon != null && <p className="coord">{formatCoord({ lat: x.lat, lon: x.lon }, fmt)}{x.alt != null ? ` · ${x.alt} ${L.alt}` : ""}{x.approx ? ` · ${L.approx}` : ""}</p>}
            {x.photos.length > 0 && <div className="iph">{x.photos.map((p) => { const u = `/api/events/${x.event}/file?f=${encodeURIComponent(p.id)}&inline=1`; return <button type="button" key={p.id} onClick={() => setBig(u)}><img src={u} alt={p.name} /></button>; })}</div>}
            <p className="meta">Day {x.day} · {L.src[x.source]} · {L.by} {x.byName}</p>
            {d.staff && <div className="wrow">{Object.keys(L.state).map((k) => <button type="button" key={k} className={`pill sm${x.state === k ? " on c-all" : ""}`} onClick={() => setSt(x, k)}>{L.state[k]}</button>)}</div>}
          </article>
        ))}</div>
      </div>}
      {big && <div className="opmodal" onClick={() => setBig(null)}><img className="opbig" src={big} alt="" /></div>}
    </MembersOnly>
  );
}
