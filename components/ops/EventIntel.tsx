"use client";
// "Intel" of an event (Tommy 8/12/2026): the map the editor prepared, for the briefing. A basic
// overview, not a planner: targets, points, lines, areas, holdings, bullseye, notes, support
// assets, threat rings, the Intel of the campaign's earlier days. Few chips on the map, the rest
// in "Filtri ▾"; "Visualizzazione ▾" (opacity, size, airfield names) starts from the editor's
// choice and each pilot changes it only for himself. In PvP each side receives only its part.
import { useEffect, useMemo, useState } from "react";
import type { SquadEvent } from "@/lib/data";
import type { Lang } from "@/lib/i18n";
import { theatreOf, intelColor, type Theatre } from "@/lib/dcs-maps";
import { formatCoord } from "@/lib/coords";
import { DEFAULT_VIEW, FCATS, altsOf, catOf, fcatOf, forFlight, beText, homesOf, isShip, type FCat, type MEl, type MapView, type OpMap, type Target, type Bull, type ThreatEl, type UnitCat } from "@/lib/intel-map";
import { UNIT_LABEL, GROUND_CAT } from "@/lib/dcs-units";
import type { Coal } from "@/lib/ops";
import { threatOf, nm } from "@/lib/dcs-threats";
import type { Intel } from "@/lib/debrief";
import type { Tgt } from "@/lib/db/targets";
import { IntelMap, useBig, type MapPoint } from "./IntelMap";
import { useCoordFormat } from "./CoordInput";
import { useLayers, overlayFor, elColor, apAt, SHOW_ALL, type Show } from "./intelLayers";
import { anchorOf, assetLines } from "@/lib/map-draw";
import { liveEls } from "@/lib/intel-sync";
import { IntelSync } from "./IntelSync";
import { BASE_TX, MapMenu, type Look } from "./MapMenu";

export const MAP_TX = {
  it: {
    intel: "Intel", none: "La mappa non è disponibile per questo teatro.", loading: "Carico la mappa…", labels: "Etichette", mine: "Solo il mio volo", filters: "Filtri", vis: "Visualizzazione",
    op: "Opacità", size: "Dimensione", apNames: "Nomi degli aeroporti", icao: "ICAO", dcs: "Nome DCS", noName: "Nessuno", own: "Stai usando le tue impostazioni: valgono solo per te.", def: "Stai usando quelle dell'editor.", reset: "Torna a quelle di default",
    t: { target: "Obiettivi", point: "Punti", line: "Linee", area: "Aree", hold: "Holding", bull: "Bullseye", note: "Note", asset: "Supporto e navi", threat: "Unità di terra", airway: "Aerovie" } as Record<MEl["t"], string>,
    ln: { solid: "Linea", dash: "Linea", dot: "Linea", dashdot: "Linea", route: "Rotta", flot: "FLOT", feba: "FEBA", fscl: "FSCL", pl: "Phase line", bnd: "Confine di settore", corr: "Corridoio", corrd: "Corridoio", geo: "Confine" } as Record<string, string>,
    ap: "Aeroporti", nav: "Radioaiuti", prev: "Intel dei giorni precedenti", reports: "Segnalazioni dei piloti", home: "Partenza", alt: "Alternato", be: "BE", flight: "Volo", noFlight: "Non sei in un volo.",
    prevBy: "Day {d} · da {b}", photos: "{n} foto", others: "Altri elementi", side: { blue: "Blu", red: "Rossa", all: "Tutte" } as Record<string, string>, ring: "raggio", acq: "scoperta",
    classified: "PvP: vedi solo gli elementi della tua coalizione e quelli comuni.", sizeN: { s: "Piccola", m: "Normale", l: "Grande" },
    icons: "Dimensione icone", iconsH: "Icone", details: "Dettagli delle unità", detailsD: "Frequenze, TACAN, quota e rotta di supporto e navi. Senza spunta resta il nome; i dettagli compaiono passando sopra al segnalino.", fleet: "Apertura flotte", fleetD: "Distanza a cui le navi della stessa flotta si separano. A 0 restano sempre separate.",
    tg: { btn: "Assegna target", of: "Target di", to: "Assegna a un volo", cancel: "Annulla", ok: "Assegna", title: "Assegna target", ask: "Vuoi assegnare {x} come target al tuo volo {f}?", yes: "Sì, assegna", off: "Togli dal mio volo", dyn: "dinamico", err: "Operazione non riuscita. Riprova." },
    colors: "Colori", colorsK: { own: "Per fazione", std: "Nemico rosso, alleato blu" }, big: "Espandi", small: "Riduci", eyeHide: "Nascondi sulla mappa", eyeShow: "Mostra sulla mappa", units: "Unità", ship: "Nave", fleetOf: "Flotta",
    fc: { target: "Obiettivi e punti", ground: "Unità di terra", farp: "FARP, JTAC e truppe", naval: "Unità navali", support: "Supporto", draw: "Disegni", intel: "Intel dei Day precedenti" } as Record<FCat, string>,
    cat: { sam: "SAM", aaa: "AAA", radar: "Radar", armor: "Corazzati", mech: "Fanteria meccanizzata", recon: "Ricognizione", art: "Artiglieria", spa: "Artiglieria semovente", mlrs: "Lanciarazzi multipli", mortar: "Mortai", ssm: "Missili superficie-superficie", inf: "Fanteria", log: "Logistica", tacp: "JTAC", sof: "Forze speciali (SOF)", sf: "Forze speciali (SF)", seal: "SEAL", farp: "FARP" } as Record<UnitCat, string>,
  },
  en: {
    intel: "Intel", none: "The map isn't available for this theatre.", loading: "Loading the map…", labels: "Labels", mine: "My flight only", filters: "Filters", vis: "Display",
    op: "Opacity", size: "Size", apNames: "Airfield names", icao: "ICAO", dcs: "DCS name", noName: "None", own: "You're using your own settings: they apply only to you.", def: "You're using the editor's.", reset: "Back to the defaults",
    t: { target: "Targets", point: "Points", line: "Lines", area: "Areas", hold: "Holdings", bull: "Bullseye", note: "Notes", asset: "Support and ships", threat: "Ground units", airway: "Airways" } as Record<MEl["t"], string>,
    ln: { solid: "Line", dash: "Line", dot: "Line", dashdot: "Line", route: "Route", flot: "FLOT", feba: "FEBA", fscl: "FSCL", pl: "Phase line", bnd: "Sector boundary", corr: "Corridor", corrd: "Corridor", geo: "Border" } as Record<string, string>,
    ap: "Airfields", nav: "Navaids", prev: "Intel of the earlier days", reports: "Pilot reports", home: "Departure", alt: "Alternate", be: "BE", flight: "Flight", noFlight: "You're not in a flight.",
    prevBy: "Day {d} · by {b}", photos: "{n} photos", others: "Other elements", side: { blue: "Blue", red: "Red", all: "Both" } as Record<string, string>, ring: "radius", acq: "detection",
    classified: "PvP: you see only your coalition's elements and the shared ones.", sizeN: { s: "Small", m: "Normal", l: "Large" },
    icons: "Icon size", iconsH: "Icons", details: "Unit details", detailsD: "Frequencies, TACAN, altitude and course of support and ships. Unticked, only the name stays; the details show when the mouse is over the marker.", fleet: "Fleet spread", fleetD: "Distance at which the ships of a fleet split. At 0 they always stay separate.",
    tg: { btn: "Assign target", of: "Target of", to: "Assign to a flight", cancel: "Cancel", ok: "Assign", title: "Assign target", ask: "Assign {x} as a target to your flight {f}?", yes: "Yes, assign", off: "Remove from my flight", dyn: "dynamic", err: "It didn't work. Try again." },
    colors: "Colours", colorsK: { own: "By faction", std: "Hostile red, friend blue" }, big: "Expand", small: "Reduce", eyeHide: "Hide on the map", eyeShow: "Show on the map", units: "Units", ship: "Ship", fleetOf: "Fleet",
    fc: { target: "Targets and points", ground: "Ground units", farp: "FARP, JTAC and troops", naval: "Naval units", support: "Support", draw: "Drawings", intel: "Intel of the earlier days" } as Record<FCat, string>,
    cat: { sam: "SAM", aaa: "AAA", radar: "Radar", armor: "Armour", mech: "Mechanised infantry", recon: "Reconnaissance", art: "Artillery", spa: "Self-propelled artillery", mlrs: "Rocket artillery", mortar: "Mortars", ssm: "Surface-to-surface missiles", inf: "Infantry", log: "Logistics", tacp: "JTAC", sof: "Special forces (SOF)", sf: "Special forces (SF)", seal: "SEAL", farp: "FARP" } as Record<UnitCat, string>,
  },
};
/** Open menu over the map: Mappa, Filtri, Visualizzazione. */
export type MenuKey = "" | "m" | "f" | "v";
/** The background and layers chosen, or back to those of the editor (null). */
export const withLook = (v: MapView, l: Look | null, def: MapView): MapView => ({ ...v, style: (l ?? def).style, dark: (l ?? def).dark, base: (l ?? def).base });
const ORDER: MEl["t"][] = ["target", "threat", "asset", "bull", "point", "hold", "line", "area", "airway", "note"];

type TgtFlight = { key: string; label: string; coal: string; aircraft: string; task: string; dyn: boolean };
type Got = { map?: OpMap; coal: string | null; flight: string | null; all: boolean; tgts?: Tgt[]; flights?: TgtFlight[]; tgtMay?: { flights: string[]; kind: "ed" | "cmd" | "pilot" | null; mine: string | null } };
/** mode (Tommy 21/12): "event" = the event page; "day" = a Day in the campaign Intel, as it was before the mission
 *  (only the map, the reports with the state they had then); "now" = the whole campaign today: the last Day's map,
 *  every report with today's state. reports: the campaign's reports the page already has. */
export function EventIntel({ ev, lang, mode = "event", reports, onMap }: { ev: SquadEvent; lang: Lang; mode?: "event" | "day" | "now"; reports?: (Intel & { id: string })[]; onMap?: (m: OpMap | undefined) => void }) {
  const L = MAP_TX[lang];
  const T = theatreOf(ev.theatre);
  const lay = useLayers(T);
  const [fmt] = useCoordFormat();
  const [got, setGot] = useState<Got | null>(null);
  const [prev, setPrev] = useState<(Intel & { id: string })[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [mine, setMine] = useState(false);
  const [menu, setMenu] = useState<MenuKey>("");
  const [show, setShow] = useState<Show>(SHOW_ALL);
  const [showPrev, setShowPrev] = useState(true);
  const [fold, setFold] = useState<Record<string, boolean>>({});
  // "Assegna target" (Tommy 19/12): the flights ticked by the editor/Commander, the pilot's confirmation.
  const [pick, setPick] = useState<string[] | null>(null);
  const [ask, setAsk] = useState(false);
  const [tgErr, setTgErr] = useState("");
  const key = `527th-mapview-${ev.id}`;
  const [own, setOwn] = useState<MapView | null>(null);
  useEffect(() => { try { const v = localStorage.getItem(key); if (v) setOwn(JSON.parse(v)); } catch {} }, [key]);
  // Elements each pilot hides for himself with the eye of the list (Tommy 19/12), kept in this browser.
  const hkey = `527th-maphide-${ev.id}`;
  const [mineOff, setMineOff] = useState<string[]>([]);
  useEffect(() => { try { const v = localStorage.getItem(hkey); if (v) setMineOff(JSON.parse(v)); } catch {} }, [hkey]);
  const flip = (eid: string) => { const n = mineOff.includes(eid) ? mineOff.filter((x) => x !== eid) : [...mineOff, eid]; setMineOff(n); try { localStorage.setItem(hkey, JSON.stringify(n)); } catch {} };
  const [big, setBig] = useBig();
  const setView = (v: MapView | null) => { setOwn(v); try { if (v) localStorage.setItem(key, JSON.stringify(v)); else localStorage.removeItem(key); } catch {} };
  // reloaded when the user takes or leaves a seat or a role, so «Assegna target» appears at once (Tommy 20/12)
  useEffect(() => {
    const load = () => fetch(`/api/zone/intel-map?event=${encodeURIComponent(ev.id)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setGot(j)).catch(() => {});
    load(); window.addEventListener("527th-seat", load);
    return () => window.removeEventListener("527th-seat", load);
  }, [ev.id]);
  useEffect(() => { onMap?.(got?.map); }, [got?.map, onMap]);
  useEffect(() => {
    const c = ev.op?.campaign;
    if (mode === "day") { setPrev([]); return; }
    if (mode === "now") { setPrev((reports ?? []).filter((x) => x.lat != null && x.lon != null)); return; }
    if (c) fetch(`/api/zone/intel?campaign=${encodeURIComponent(c.name)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null))
      .then((j: { intel?: (Intel & { id: string })[] } | null) => j?.intel && setPrev(j.intel.filter((x) => x.day != null && x.day < c.day && x.lat != null && x.lon != null))).catch(() => {});
  }, [ev.id, ev.op?.campaign, mode, reports]);
  const map = useMemo(() => (got?.map && mode === "now" ? { ...got.map, els: liveEls(got.map.els, reports ?? []) } : got?.map), [got?.map, mode, reports]);
  const view = own ?? map?.view ?? DEFAULT_VIEW;
  const els = useMemo(() => (map ? forFlight(map.els, mine ? got?.flight ?? "__none" : null) : []), [map, mine, got?.flight]);
  const be = map?.els.find((e): e is Bull => e.t === "bull");
  const taken = new Set(map?.els.flatMap((e) => (e.iref ? [e.iref] : [])) ?? []);
  const prevFree = prev.filter((x) => !taken.has(x.id));
  const viewer: Coal = (got?.coal === "red" || got?.coal === "blue" ? got.coal : ev.op?.coals[0]) ?? "blue";
  const points: MapPoint[] = showPrev && show.cats.intel !== false ? prevFree.filter((x) => !mineOff.includes(`intel:${x.id}`)).map((x) => ({ id: `intel:${x.id}`, lat: x.lat!, lon: x.lon!, label: x.what || x.type, color: intelColor(x), approx: x.approx, state: x.state })) : [];
  useEffect(() => { setPick(null); setAsk(false); setTgErr(""); }, [sel]);
  const sendTgt = async (body: Record<string, unknown>) => {
    setTgErr("");
    const r = await fetch("/api/zone/intel-map", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id, ...body }) }).catch(() => null);
    const j = r?.ok ? await r.json().catch(() => null) : null;
    if (!j) { setTgErr(L.tg.err); return; }
    setGot((g) => (g ? { ...g, tgts: j.tgts, flights: j.flights, tgtMay: j.tgtMay } : g)); setPick(null); setAsk(false);
    window.dispatchEvent(new Event("527th-tgt"));
  };
  if (!T) return <p className="meta">{L.none}</p>;
  if (!map) return <p className="meta">{got ? L.none : L.loading}</p>;
  const overlay = overlayFor(T, lay, map, view, show, els.filter((e) => !mineOff.includes(e.id)), sel, false, viewer);
  const ac = (on: boolean) => `chip${on ? " on" : ""}`;
  const homes = homesOf(map), alts = altsOf(map);
  const first = homes[0] && !homes[0].startsWith("el:") && lay ? apAt(T, lay, homes[0]) : null;
  const center = els.length ? anchorOf(els[0]) : first;
  const s = els.find((e) => e.id === sel), p = sel?.startsWith("intel:") ? prev.find((x) => `intel:${x.id}` === sel) : null;
  const flightName = (id?: string) => { const f = ev.op?.fixed.find((x) => x.id === id); return f ? `${f.name} ${f.number}` : ""; };
  const title = (e: MEl) => e.t === "target" ? `${e.group}${e.el}${e.name ? ` · ${e.name}` : ""}` : e.t === "threat" ? unitName(e) : e.t === "asset" ? (e.name || e.callsign || e.type || e.cls || "") : e.t === "note" ? e.text.split("\n")[0] : e.t === "bull" ? (e.name && !/^bullseye$/i.test(e.name) ? `Bullseye «${e.name}»` : "Bullseye") : e.t === "airway" ? e.des : e.name || (e.t === "line" ? L.ln[e.style] : e.t === "hold" ? `Holding${e.alt ? ` · ${e.alt}` : ""}` : L.t[e.t]);
  const baseName = (b: string) => { if (b.startsWith("el:")) { const x = map.els.find((q) => q.id === b.slice(3)); return x ? title(x) : "—"; } return lay?.af[b]?.icao || b; };
  // The button and the flights an element is the target of; the editor/Commander ticks flights, a pilot confirms for his own.
  const tgtBox = (e: MEl) => {
    const may = got?.tgtMay, mineTg = (got?.tgts ?? []).filter((x) => x.el === e.id), fl = got?.flights ?? [];
    const lab = (k: string) => fl.find((f) => f.key === k)?.label ?? "";
    const mine = may?.mine ? mineTg.find((x) => x.flight === may.mine) : undefined;
    const staff = may?.kind === "ed" || may?.kind === "cmd";
    return <div className="tg-box" data-guide="intel-map/target">
      {mineTg.length > 0 && <p className="meta">{L.tg.of}: <b>{mineTg.map((x) => lab(x.flight)).filter(Boolean).join(", ")}</b></p>}
      {staff && may!.flights.length > 0 && <div className="tg-row"><button type="button" className="btn s" onClick={() => setPick(pick ? null : mineTg.map((x) => x.flight))}>⌖ {L.tg.btn}</button>
        {pick && <div className="tg-dd"><p className="mm-ddh">{L.tg.to}</p>
          {fl.filter((f) => may!.flights.includes(f.key)).map((f) => <label key={f.key}><input type="checkbox" checked={pick.includes(f.key)} onChange={(x) => setPick(x.target.checked ? [...pick, f.key] : pick.filter((k) => k !== f.key))} /> <b>{f.label}</b><small>{[f.aircraft, f.task, f.dyn ? L.tg.dyn : ""].filter(Boolean).join(" · ")}</small></label>)}
          <div className="tg-act"><button type="button" className="btn s o" onClick={() => setPick(null)}>{L.tg.cancel}</button><button type="button" className="btn s" onClick={() => sendTgt({ el: e.id, name: title(e), flights: pick })}>{L.tg.ok}</button></div></div>}</div>}
      {!staff && may?.kind === "pilot" && may.mine && (mine
        ? mine.kind === "pilot" && <div className="tg-row"><button type="button" className="btn s o" onClick={() => sendTgt({ el: e.id, name: title(e), on: false })}>{L.tg.off}</button></div>
        : <div className="tg-row"><button type="button" className="btn s" onClick={() => setAsk(true)}>⌖ {L.tg.btn}</button></div>)}
      {tgErr && <p className="meta err">{tgErr}</p>}
      {ask && may?.mine && <div className="opmodal" style={{ zIndex: 1300 }} role="dialog" aria-modal onClick={(x) => x.target === x.currentTarget && setAsk(false)}>
        <div className="opmodal-box"><h3>{L.tg.title}</h3><p>{fillAsk(L.tg.ask, title(e), lab(may.mine))}</p>
          <div className="tg-act"><button type="button" className="btn s o" onClick={() => setAsk(false)}>{L.tg.cancel}</button><button type="button" className="btn s" onClick={() => sendTgt({ el: e.id, name: title(e), on: true })}>{L.tg.yes}</button></div></div></div>}
    </div>;
  };
  const cats = FCATS.filter((k) => map.els.some((e) => fcatOf(e) === k) || (k === "intel" && prevFree.length > 0));
  const subs = [...new Set(map.els.flatMap((e) => (e.t === "threat" && fcatOf(e) === "ground" ? [catOf(e)] : [])))];
  return (
    <>{big && <div className="ibigveil" onClick={() => setBig(false)} />}
    <div className={`evintel${big ? " ibig" : ""}`} data-guide="intel-map/open">
      {big && <div className="ibig-top"><b>{L.intel}</b><button type="button" className="btn s o" onClick={() => setBig(false)}>✕ {L.small}</button></div>}
      {mode === "event" && got?.tgtMay?.kind === "ed" && ev.op?.campaign && <IntelSync lang={lang} campaign={ev.op.campaign} event={ev.id} onDone={() => window.dispatchEvent(new Event("527th-seat"))} />}
      {map.els.some((e) => e.vis !== "all") || (ev.op && ev.op.coals.length > 1 && !got?.all) ? <p className="meta" data-guide="intel-map/pvp">🔒 {L.classified}</p> : null}
      <div className="evi-grid" data-guide="intel-map/legend">
        <div className="evi-map" data-guide="intel-map/move">
          <IntelMap theatre={T} points={points} selected={sel} onSelect={setSel} fmt={fmt} lang={lang} overlay={overlay} start={center ? { lat: center[0], lon: center[1], w: 2600 } : null} noLeg hideState noAp measure tall look={view} onLook={(l) => setView(withLook(view, l, map.view ?? DEFAULT_VIEW))} expand
            big={big} onBig={setBig} {...viewMenus({ L, T, lang, def: map.view ?? DEFAULT_VIEW, view, setView, show, setShow, cats, subs, menu, setMenu, fleets: map.els.some((e) => e.t === "asset" && !!e.fleet),
              lead: <>{got?.flight && mode === "event" ? <button type="button" className={ac(mine)} onClick={() => setMine(!mine)}>{L.mine}</button> : null}
                {mode === "now" && <button type="button" className={ac(showPrev)} onClick={() => setShowPrev(!showPrev)}>◆ {L.reports}</button>}</>,
              foot: <><p className="mm-note">{own ? L.own : L.def}</p>{own && <button type="button" className="btn s o" onClick={() => setView(null)}>{L.reset}</button>}</> })} />
          {(s || p) && <div className="mm-card" data-guide="intel-map/card">
            {s && <><header><b>{title(s)}</b><span className={`vis v-${s.vis}`}>{L.side[s.vis]}</span></header>
              {"at" in s && <p className="coord">{formatCoord({ lat: s.at[0], lon: s.at[1] }, fmt)}{be && s.id !== be.id ? ` · ${L.be} ${beText(be.at, s.at)}` : ""}</p>}
              {s.t === "target" && s.desc && <p>{s.desc}</p>}
              {s.t === "threat" && <UnitInfo e={s} L={L} />}
              {s.t === "asset" && <p className="meta">{assetLines(s).slice(1).join(" · ")}</p>}
              {s.t === "note" && <p>{s.text}</p>}
              {s.flight && <p className="meta">{L.flight}: {flightName(s.flight)}</p>}
              {s.src && <p className="meta">📄 {s.src}</p>}
              {(s.t === "target" || s.t === "threat" || s.t === "asset") && tgtBox(s)}</>}
            {p && <><header><b>{p.what || p.type}</b></header><p className="coord">{formatCoord({ lat: p.lat!, lon: p.lon! }, fmt)}</p><p className="meta">{L.prevBy.replace("{d}", String(p.day)).replace("{b}", p.byName)}{p.photos?.length ? ` · ${L.photos.replace("{n}", String(p.photos.length))}` : ""}</p>{p.desc && <p>{p.desc}</p>}</>}
          </div>}
        </div>
        <aside className="mm-side" data-guide="intel-map/list">
          {(homes.length > 0 || alts.length > 0) && <p className="evi-bases">{homes.length > 0 && <span className="b-home">● {L.home}: <b>{homes.map(baseName).join(", ")}</b></span>}{alts.length > 0 && <span className="b-alt">● {L.alt}: <b>{alts.map(baseName).join(", ")}</b></span>}</p>}
          {ORDER.map((t) => {
            const list = els.filter((e) => e.t === t && show.cats[fcatOf(e)] !== false); if (!list.length) return null;
            const open = !fold[t];
            const groups = t === "target" ? [...new Set((list as Target[]).map((x) => x.group))] : [""];
            return <div className="mm-fold" key={t}><p className="mm-ft" onClick={() => setFold({ ...fold, [t]: open })}><span>{open ? "▾" : "▸"}</span>{L.t[t]}<small>{list.length}</small></p>
              {open && groups.map((g) => <div key={g} className={g ? "mm-fold" : undefined}>{g && <p className="mm-gt">{g}</p>}
                <ul>{list.filter((e) => !g || (e as Target).group === g).map((e) => { const off = mineOff.includes(e.id); return <li key={e.id} className={`${sel === e.id ? "on" : ""}${off ? " off" : ""}`} onClick={() => setSel(e.id)}>
                  <i className="dot" style={{ background: e.color || elColor(e) }} /><span><b>{title(e)}</b>{e.flight && <small>{flightName(e.flight)}</small>}</span><Eye off={off} label={off ? L.eyeShow : L.eyeHide} onClick={() => flip(e.id)} /></li>; })}</ul></div>)}
            </div>;
          })}
          {prevFree.length > 0 && showPrev && show.cats.intel !== false && <div className="mm-fold" data-guide="intel-map/prev"><p className="mm-ft" onClick={() => setFold({ ...fold, prev: !fold.prev })}><span>{fold.prev ? "▸" : "▾"}</span>{mode === "now" ? L.reports : L.prev}<small>{prevFree.length}</small></p>
            {!fold.prev && <ul>{prevFree.map((x) => { const off = mineOff.includes(`intel:${x.id}`); return <li key={x.id} className={`${sel === `intel:${x.id}` ? "on" : ""}${off ? " off" : ""}`} onClick={() => setSel(`intel:${x.id}`)}><i className="dot" style={{ background: intelColor(x) }} /><span><b>{x.what || x.type}</b><small>◆ {L.prevBy.replace("{d}", String(x.day)).replace("{b}", x.byName)}{x.photos?.length ? ` · ${L.photos.replace("{n}", String(x.photos.length))}` : ""}</small></span><Eye off={off} label={off ? L.eyeShow : L.eyeHide} onClick={() => flip(`intel:${x.id}`)} /></li>; })}</ul>}</div>}
        </aside>
      </div>
    </div></>
  );
}

/** The chips "Etichette", "Filtri ▾", "Visualizzazione ▾" over the map and their menus: the same for the pilots and
 *  for the editor (Tommy 19/12), whose display settings are everyone's default. */
export function viewMenus({ L, T, lang, def, view, setView, show, setShow, cats, subs, menu, setMenu, fleets, lead, foot }: {
  L: (typeof MAP_TX)["it"]; T: Theatre; lang: Lang;
  /** What «Ripristina le impostazioni» of the menu Mappa goes back to: the editor's view, or the site's for the editor. */
  def: MapView; view: MapView; setView: (v: MapView) => void; show: Show; setShow: (s: Show) => void; cats: FCat[]; subs: UnitCat[];
  menu: MenuKey; setMenu: (m: MenuKey) => void; fleets: boolean; lead?: React.ReactNode; foot?: React.ReactNode;
}) {
  const ac = (on: boolean) => `chip${on ? " on" : ""}`;
  const sizeLab = view.size < 0.9 ? L.sizeN.s : view.size > 1.15 ? L.sizeN.l : L.sizeN.m;
  const chips = <>
    <button type="button" className={ac(view.labels)} onClick={() => setView({ ...view, labels: !view.labels })}>Aa {L.labels}</button>
    {lead}
    <button type="button" className={ac(menu === "m")} aria-expanded={menu === "m"} onClick={() => setMenu(menu === "m" ? "" : "m")} data-guide="intel-map/base">{BASE_TX[lang].map} ▾</button>
    <button type="button" className={ac(menu === "f")} onClick={() => setMenu(menu === "f" ? "" : "f")} data-guide="intel-map/filters">{L.filters} ▾</button>
    <button type="button" className={ac(menu === "v")} onClick={() => setMenu(menu === "v" ? "" : "v")} data-guide="wiz-intel/view">{L.vis} ▾</button>
  </>;
  const under = menu === "m" ? <MapMenu T={T} lang={lang} look={view} onLook={(l) => setView(withLook(view, l, def))} /> : menu === "f" ? <div className="mm-dd">
    {cats.map((k) => <div key={k}><label><input type="checkbox" checked={show.cats[k] !== false} onChange={(e) => setShow({ ...show, cats: { ...show.cats, [k]: e.target.checked } })} /> {L.fc[k]}</label>
      {k === "ground" && subs.length > 1 && show.cats.ground !== false && <div className="mm-sub">{subs.map((u) => <label key={u}><input type="checkbox" checked={show.sub[u] !== false} onChange={(e) => setShow({ ...show, sub: { ...show.sub, [u]: e.target.checked } })} /> {L.cat[u]}</label>)}</div>}</div>)}
    <label><input type="checkbox" checked={show.ap} onChange={(e) => setShow({ ...show, ap: e.target.checked })} /> {L.ap}</label>
    <label><input type="checkbox" checked={show.nav} onChange={(e) => setShow({ ...show, nav: e.target.checked })} /> {L.nav}</label>
  </div> : menu === "v" ? <div className="mm-dd wide">
    <p className="mm-ddh">{L.iconsH}</p>
    <label className="mm-sl">{L.op} <input type="range" min={20} max={100} value={Math.round(view.op * 100)} onChange={(e) => setView({ ...view, op: +e.target.value / 100 })} /> <b>{Math.round(view.op * 100)}%</b></label>
    <label className="mm-sl">{L.size} <input type="range" min={50} max={200} value={Math.round(view.size * 100)} onChange={(e) => setView({ ...view, size: +e.target.value / 100 })} /> <b>{sizeLab}</b></label>
    <label className="mm-sl" title={L.detailsD}><input type="checkbox" checked={view.details !== false} onChange={(e) => setView({ ...view, details: e.target.checked })} /> {L.details}</label>
    {fleets && <label className="mm-sl" title={L.fleetD}>{L.fleet} <input type="range" min={0} max={300} step={10} value={Math.round((view.fleet ?? 0.5) * 100)} onChange={(e) => setView({ ...view, fleet: +e.target.value / 100 })} /> <b>{(view.fleet ?? 0.5).toFixed(1)}</b></label>}
    <p className="mm-ddh">{L.colors}</p>
    <span className="seg">{(["own", "std"] as const).map((k) => <button type="button" key={k} className={ac((view.colors ?? "own") === k)} onClick={() => setView({ ...view, colors: k })}>{L.colorsK[k]}</button>)}</span>
    <p className="mm-ddh">{L.apNames}</p>
    <span className="seg">{(["icao", "dcs", "none"] as const).map((k) => <button type="button" key={k} className={ac(view.apNames === k)} onClick={() => setView({ ...view, apNames: k })}>{L[k === "none" ? "noName" : k]}</button>)}</span>
    {foot}
  </div> : null;
  return { chips, under };
}

/** The question of the confirmation with the element and the flight in bold. */
function fillAsk(t: string, x: string, f: string) {
  const parts = t.split(/(\{x\}|\{f\})/);
  return parts.map((p, i) => (p === "{x}" ? <b key={i}>{x}</b> : p === "{f}" ? <b key={i}>{f}</b> : p));
}

/** Eye beside an element of a list (Tommy 19/12): open = shown, crossed out = hidden. */
export function Eye({ off, label, onClick }: { off: boolean; label: string; onClick: () => void }) {
  return <button type="button" className={`mm-eye${off ? " off" : ""}`} aria-label={label} title={label} aria-pressed={off} onClick={(ev) => { ev.stopPropagation(); onClick(); }}>
    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" /><circle cx="12" cy="12" r="2.8" />{off && <path d="M4 20L20 4" />}</svg></button>;
}

/** Name of a ground unit: the label, else the DCS name of its type. */
export const unitName = (e: ThreatEl) => e.name || (e.unit && (UNIT_LABEL[e.unit] || threatOf(e.unit)?.[0])) || e.unit || "";
/** What a ground unit holds: the total, its categories (closed) and, opened, the DCS types with how many (Tommy 19/12). */
export function UnitInfo({ e, L }: { e: ThreatEl; L: (typeof MAP_TX)["it"] }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const th = e.units?.length ? e.units.map((u) => threatOf(u.type)).filter(Boolean).sort((a, b) => b![2] - a![2])[0] : threatOf(e.unit);
  const ring = e.r ?? (th ? nm(th[2]) : 0);
  const units = e.units ?? [];
  const total = units.reduce((t, u) => t + u.n, 0);
  const byCat = new Map<UnitCat, { type: string; n: number }[]>();
  for (const u of units) { const c = GROUND_CAT[u.type] ?? catOf(e); byCat.set(c, [...(byCat.get(c) ?? []), u]); }
  return <>
    {ring > 0 && <p className="meta">{L.ring} {ring} NM{th?.[3] ? ` · ${L.acq} ${nm(th[3])} NM` : ""}</p>}
    {total > 0 && <div className="mm-units"><p className="meta"><b>{L.units}: {total}</b></p>
      {[...byCat].map(([c, list]) => <div key={c}><p className="mm-uc" onClick={() => setOpen({ ...open, [c]: !open[c] })}><span>{open[c] ? "▾" : "▸"}</span>{L.cat[c]} <small>{list.reduce((t, u) => t + u.n, 0)}</small></p>
        {open[c] && <ul>{list.map((u) => <li key={u.type}>{UNIT_LABEL[u.type] || u.type} <small>× {u.n}</small></li>)}</ul>}</div>)}</div>}
    {e.showName && e.miz && <p className="meta">{e.miz}</p>}
  </>;
}
