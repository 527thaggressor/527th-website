"use client";
// "Intel" of an event (Tommy 8/12/2026): the map the editor prepared, for the briefing. A basic
// overview, not a planner: targets, points, lines, areas, holdings, bullseye, notes, support
// assets, threat rings, the Intel of the campaign's earlier days. Few chips on the map, the rest
// in "Filtri ▾"; "Visualizzazione ▾" (opacity, size, airfield names) starts from the editor's
// choice and each pilot changes it only for himself. In PvP each side receives only its part.
import { useEffect, useMemo, useState } from "react";
import type { SquadEvent } from "@/lib/data";
import type { Lang } from "@/lib/i18n";
import { theatreOf, intelColor } from "@/lib/dcs-maps";
import { formatCoord } from "@/lib/coords";
import { DEFAULT_VIEW, forFlight, beText, type MEl, type MapView, type OpMap, type Target, type Bull } from "@/lib/intel-map";
import { threatOf, nm } from "@/lib/dcs-threats";
import type { Intel } from "@/lib/debrief";
import { IntelMap, type MapPoint } from "./IntelMap";
import { useCoordFormat } from "./CoordInput";
import { useLayers, overlayFor, elColor, apAt, type Show } from "./intelLayers";
import { anchorOf } from "@/lib/map-draw";

export const MAP_TX = {
  it: {
    intel: "Intel", none: "La mappa non è disponibile per questo teatro.", loading: "Carico la mappa…", labels: "Etichette", mine: "Solo il mio volo", filters: "Filtri", vis: "Visualizzazione",
    op: "Opacità", size: "Dimensione", apNames: "Nomi degli aeroporti", icao: "ICAO", dcs: "Nome DCS", noName: "Nessuno", own: "Stai usando le tue impostazioni: valgono solo per te.", def: "Stai usando quelle dell'editor.", reset: "Torna a quelle di default",
    t: { target: "Obiettivi", point: "Punti", line: "Linee", area: "Aree", hold: "Holding", bull: "Bullseye", note: "Note", asset: "Supporto", threat: "Minacce", airway: "Aerovie" } as Record<MEl["t"], string>,
    ln: { solid: "Linea", dash: "Linea", dot: "Linea", dashdot: "Linea", route: "Rotta", flot: "FLOT", feba: "FEBA", fscl: "FSCL", pl: "Phase line", bnd: "Confine di settore", corr: "Corridoio", corrd: "Corridoio", geo: "Confine" } as Record<string, string>,
    ap: "Aeroporti", nav: "Radioaiuti", prev: "Intel dei giorni precedenti", home: "Partenza", alt: "Alternato", be: "BE", flight: "Volo", noFlight: "Non sei in un volo.",
    prevBy: "Day {d} · da {b}", photos: "{n} foto", others: "Altri elementi", side: { blue: "Blu", red: "Rossa", all: "Tutte" } as Record<string, string>, ring: "raggio", acq: "scoperta",
    classified: "PvP: vedi solo gli elementi della tua coalizione e quelli comuni.", sizeN: { s: "Piccola", m: "Normale", l: "Grande" },
  },
  en: {
    intel: "Intel", none: "The map isn't available for this theatre.", loading: "Loading the map…", labels: "Labels", mine: "My flight only", filters: "Filters", vis: "Display",
    op: "Opacity", size: "Size", apNames: "Airfield names", icao: "ICAO", dcs: "DCS name", noName: "None", own: "You're using your own settings: they apply only to you.", def: "You're using the editor's.", reset: "Back to the defaults",
    t: { target: "Targets", point: "Points", line: "Lines", area: "Areas", hold: "Holdings", bull: "Bullseye", note: "Notes", asset: "Support", threat: "Threats", airway: "Airways" } as Record<MEl["t"], string>,
    ln: { solid: "Line", dash: "Line", dot: "Line", dashdot: "Line", route: "Route", flot: "FLOT", feba: "FEBA", fscl: "FSCL", pl: "Phase line", bnd: "Sector boundary", corr: "Corridor", corrd: "Corridor", geo: "Border" } as Record<string, string>,
    ap: "Airfields", nav: "Navaids", prev: "Intel of the earlier days", home: "Departure", alt: "Alternate", be: "BE", flight: "Flight", noFlight: "You're not in a flight.",
    prevBy: "Day {d} · by {b}", photos: "{n} photos", others: "Other elements", side: { blue: "Blue", red: "Red", all: "Both" } as Record<string, string>, ring: "radius", acq: "detection",
    classified: "PvP: you see only your coalition's elements and the shared ones.", sizeN: { s: "Small", m: "Normal", l: "Large" },
  },
};
const ORDER: MEl["t"][] = ["target", "threat", "asset", "bull", "point", "hold", "line", "area", "airway", "note"];

type Got = { map?: OpMap; coal: string | null; flight: string | null; all: boolean };
export function EventIntel({ ev, lang }: { ev: SquadEvent; lang: Lang }) {
  const L = MAP_TX[lang];
  const T = theatreOf(ev.theatre);
  const lay = useLayers(T);
  const [fmt] = useCoordFormat();
  const [got, setGot] = useState<Got | null>(null);
  const [prev, setPrev] = useState<(Intel & { id: string })[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [mine, setMine] = useState(false);
  const [menu, setMenu] = useState<"" | "f" | "v">("");
  const [show, setShow] = useState<Show>({ ap: true, nav: false, types: {} });
  const [showPrev, setShowPrev] = useState(true);
  const [fold, setFold] = useState<Record<string, boolean>>({});
  const key = `527th-mapview-${ev.id}`;
  const [own, setOwn] = useState<MapView | null>(null);
  useEffect(() => { try { const v = localStorage.getItem(key); if (v) setOwn(JSON.parse(v)); } catch {} }, [key]);
  const setView = (v: MapView | null) => { setOwn(v); try { if (v) localStorage.setItem(key, JSON.stringify(v)); else localStorage.removeItem(key); } catch {} };
  useEffect(() => {
    fetch(`/api/zone/intel-map?event=${encodeURIComponent(ev.id)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setGot(j)).catch(() => {});
    const c = ev.op?.campaign;
    if (c) fetch(`/api/zone/intel?campaign=${encodeURIComponent(c.name)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null))
      .then((j: { intel?: (Intel & { id: string })[] } | null) => j?.intel && setPrev(j.intel.filter((x) => x.day != null && x.day < c.day && x.lat != null && x.lon != null))).catch(() => {});
  }, [ev.id, ev.op?.campaign]);
  const map = got?.map;
  const view = own ?? map?.view ?? DEFAULT_VIEW;
  const els = useMemo(() => (map ? forFlight(map.els, mine ? got?.flight ?? "__none" : null) : []), [map, mine, got?.flight]);
  const be = map?.els.find((e): e is Bull => e.t === "bull");
  const points: MapPoint[] = showPrev ? prev.map((x) => ({ id: `intel:${x.id}`, lat: x.lat!, lon: x.lon!, label: x.what || x.type, color: intelColor(x), approx: x.approx, state: x.state })) : [];
  if (!T) return <p className="meta">{L.none}</p>;
  if (!map) return <p className="meta">{got ? L.none : L.loading}</p>;
  const overlay = overlayFor(T, lay, map, view, show, els, sel, false);
  const ac = (on: boolean) => `chip${on ? " on" : ""}`;
  const first = map.home && lay ? apAt(T, lay, map.home) : null;
  const center = els.length ? anchorOf(els[0]) : first;
  const s = els.find((e) => e.id === sel), p = sel?.startsWith("intel:") ? prev.find((x) => `intel:${x.id}` === sel) : null;
  const flightName = (id?: string) => { const f = ev.op?.fixed.find((x) => x.id === id); return f ? `${f.name} ${f.number}` : ""; };
  const title = (e: MEl) => e.t === "target" ? `${e.group}${e.el}${e.name ? ` · ${e.name}` : ""}` : e.t === "threat" ? (e.name || threatOf(e.unit)?.[0] || e.unit) : e.t === "asset" ? e.callsign : e.t === "note" ? e.text.split("\n")[0] : e.t === "bull" ? (e.name && !/^bullseye$/i.test(e.name) ? `Bullseye «${e.name}»` : "Bullseye") : e.t === "airway" ? e.des : e.name || (e.t === "line" ? L.ln[e.style] : e.t === "hold" ? `Holding${e.alt ? ` · ${e.alt}` : ""}` : L.t[e.t]);
  const sizeLab = view.size < 0.9 ? L.sizeN.s : view.size > 1.15 ? L.sizeN.l : L.sizeN.m;
  return (
    <div className="evintel">
      {map.els.some((e) => e.vis !== "all") || (ev.op && ev.op.coals.length > 1 && !got?.all) ? <p className="meta">🔒 {L.classified}</p> : null}
      <div className="evi-grid">
        <div className="evi-map">
          <IntelMap theatre={T} points={points} selected={sel} onSelect={setSel} fmt={fmt} lang={lang} overlay={overlay} start={center ? { lat: center[0], lon: center[1], w: 2600 } : null} noLeg hideState noAp measure tall
            chips={<>
              <button type="button" className={ac(view.labels)} onClick={() => setView({ ...view, labels: !view.labels })}>Aa {L.labels}</button>
              {got?.flight && <button type="button" className={ac(mine)} onClick={() => setMine(!mine)}>{L.mine}</button>}
              <button type="button" className={ac(menu === "f")} onClick={() => setMenu(menu === "f" ? "" : "f")}>{L.filters} ▾</button>
              <button type="button" className={ac(menu === "v")} onClick={() => setMenu(menu === "v" ? "" : "v")}>{L.vis} ▾</button>
            </>}
            under={menu === "f" ? <div className="mm-dd">
              {ORDER.filter((t) => map.els.some((e) => e.t === t)).map((t) => <label key={t}><input type="checkbox" checked={show.types[t] !== false} onChange={(e) => setShow({ ...show, types: { ...show.types, [t]: e.target.checked } })} /> {L.t[t]}</label>)}
              <label><input type="checkbox" checked={show.ap} onChange={(e) => setShow({ ...show, ap: e.target.checked })} /> {L.ap}</label>
              <label><input type="checkbox" checked={show.nav} onChange={(e) => setShow({ ...show, nav: e.target.checked })} /> {L.nav}</label>
              {prev.length > 0 && <label><input type="checkbox" checked={showPrev} onChange={(e) => setShowPrev(e.target.checked)} /> {L.prev}</label>}
            </div> : menu === "v" ? <div className="mm-dd wide">
              <label className="mm-sl">{L.op} <input type="range" min={20} max={100} value={Math.round(view.op * 100)} onChange={(e) => setView({ ...view, op: +e.target.value / 100 })} /> <b>{Math.round(view.op * 100)}%</b></label>
              <label className="mm-sl">{L.size} <input type="range" min={60} max={160} value={Math.round(view.size * 100)} onChange={(e) => setView({ ...view, size: +e.target.value / 100 })} /> <b>{sizeLab}</b></label>
              <p className="mm-ddh">{L.apNames}</p>
              <span className="seg">{(["icao", "dcs", "none"] as const).map((k) => <button type="button" key={k} className={ac(view.apNames === k)} onClick={() => setView({ ...view, apNames: k })}>{L[k === "none" ? "noName" : k]}</button>)}</span>
              <p className="mm-note">{own ? L.own : L.def}</p>
              {own && <button type="button" className="btn s o" onClick={() => setView(null)}>{L.reset}</button>}
            </div> : null} />
          {(s || p) && <div className="mm-card">
            {s && <><header><b>{title(s)}</b><span className={`vis v-${s.vis}`}>{L.side[s.vis]}</span></header>
              {"at" in s && <p className="coord">{formatCoord({ lat: s.at[0], lon: s.at[1] }, fmt)}{be && s.id !== be.id ? ` · ${L.be} ${beText(be.at, s.at)}` : ""}</p>}
              {s.t === "target" && s.desc && <p>{s.desc}</p>}
              {s.t === "threat" && (() => { const th = threatOf(s.unit); return <p className="meta">{s.unit}{th ? ` · ${L.ring} ${s.r ?? nm(th[2])} NM${th[3] ? ` · ${L.acq} ${nm(th[3])} NM` : ""}` : s.r ? ` · ${L.ring} ${s.r} NM` : ""}</p>; })()}
              {s.t === "asset" && <p className="meta">{[s.type, s.freq, s.tacan && `TACAN ${s.tacan}`, s.alt, s.info].filter(Boolean).join(" · ")}</p>}
              {s.t === "note" && <p>{s.text}</p>}
              {s.flight && <p className="meta">{L.flight}: {flightName(s.flight)}</p>}
              {s.src && <p className="meta">📄 {s.src}</p>}</>}
            {p && <><header><b>{p.what || p.type}</b></header><p className="coord">{formatCoord({ lat: p.lat!, lon: p.lon! }, fmt)}</p><p className="meta">{L.prevBy.replace("{d}", String(p.day)).replace("{b}", p.byName)}{p.photos?.length ? ` · ${L.photos.replace("{n}", String(p.photos.length))}` : ""}</p>{p.desc && <p>{p.desc}</p>}</>}
          </div>}
        </div>
        <aside className="mm-side">
          {(map.home || map.alt) && <p className="evi-bases">{map.home && <span className="b-home">● {L.home}: <b>{lay?.af[map.home]?.icao || map.home}</b></span>}{map.alt && <span className="b-alt">● {L.alt}: <b>{lay?.af[map.alt]?.icao || map.alt}</b></span>}</p>}
          {ORDER.map((t) => {
            const list = els.filter((e) => e.t === t); if (!list.length) return null;
            const open = !fold[t];
            const groups = t === "target" ? [...new Set((list as Target[]).map((x) => x.group))] : [""];
            return <div className="mm-fold" key={t}><p className="mm-ft" onClick={() => setFold({ ...fold, [t]: open })}><span>{open ? "▾" : "▸"}</span>{L.t[t]}<small>{list.length}</small></p>
              {open && groups.map((g) => <div key={g} className={g ? "mm-fold" : undefined}>{g && <p className="mm-gt">{g}</p>}
                <ul>{list.filter((e) => !g || (e as Target).group === g).map((e) => <li key={e.id} className={sel === e.id ? "on" : ""} onClick={() => setSel(e.id)}>
                  <i className="dot" style={{ background: e.color || elColor(e) }} /><span><b>{title(e)}</b>{e.flight && <small>{flightName(e.flight)}</small>}</span></li>)}</ul></div>)}
            </div>;
          })}
          {prev.length > 0 && showPrev && <div className="mm-fold"><p className="mm-ft" onClick={() => setFold({ ...fold, prev: !fold.prev })}><span>{fold.prev ? "▸" : "▾"}</span>{L.prev}<small>{prev.length}</small></p>
            {!fold.prev && <ul>{prev.map((x) => <li key={x.id} className={sel === `intel:${x.id}` ? "on" : ""} onClick={() => setSel(`intel:${x.id}`)}><i className="dot" style={{ background: intelColor(x) }} /><span><b>{x.what || x.type}</b><small>◆ {L.prevBy.replace("{d}", String(x.day)).replace("{b}", x.byName)}{x.photos?.length ? ` · ${L.photos.replace("{n}", String(x.photos.length))}` : ""}</small></span></li>)}</ul>}</div>}
        </aside>
      </div>
    </div>
  );
}
