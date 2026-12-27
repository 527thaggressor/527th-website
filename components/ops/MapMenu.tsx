"use client";
// The menu «Mappa ▾» of the Intel map (preview approved by Tommy 27/12/2026): background, era of the theatres set in the
// past, chart layers with labels and opacity, size of the writing. Each user changes it only for himself; the editor's
// choice is the starting one (MapView.base with style and dark).
import type { Lang } from "@/lib/i18n";
import type { Theatre } from "@/lib/dcs-maps";
import { CHART_LAYERS, type ChartLayer, type LayerSet, type MapBase, type MapBg, type MapStyle, type MapView } from "@/lib/intel-map";
import { baseOf, noChart, pastOf } from "@/lib/chart";
import { hasDcsMap } from "@/lib/map-tiles";

export type Look = Pick<MapView, "style" | "dark" | "base">;

export const BASE_TX = {
  it: {
    map: "Mappa", bg: "Sfondo", bgs: { rel: "Rilievo", dcs: "DCS", topo: "Topografica", sat: "Satellite" } as Record<MapBg, string>,
    foot: { rel: "Rilievo: Mapterhorn", dcs: "Mappa: DCS", topo: "Mappa: topografica", sat: "Mappa: satellite" } as Record<MapBg, string>, sim: "Solo per simulazione.",
    styles: { grey: "Grigio", sand: "Sabbia", green: "Verde" } as Record<MapStyle, string>, dark: "Scurisci", op: "Opacità",
    era: "Epoca", eraDe: "Epoca di aerovie e waypoint", now: "Oggi", layers: "Layer", labels: "Etichette", grid: "Griglia",
    lay: { city: "Città e confini", as: "Spazi aerei", aw: "Aerovie", wp: "Waypoint", tp: "Waypoint terminali" } as Record<ChartLayer, string>,
    det: "Rotta, distanza e quota minima", txt: "Scritte", txtD: "Avvicinando la mappa compaiono prima le sigle delle aerovie e i waypoint, poi i nomi, i dettagli delle aerovie e i limiti degli spazi aerei.",
    reset: "Ripristina le impostazioni", only44: "Per il 1944 sono presenti solo lo sfondo e gli aeroporti.", tpNear: "Compaiono solo avvicinando molto la mappa.", tp85: "Non disponibili per il 1985.",
    as85: "Sono presenti i tre corridoi per Berlino e la zona di controllo. Gli altri spazi aerei del 1985 non sono presenti.", asNo: "Non disponibili per {x}.",
    noAs: { pg: "Iraq e Kuwait", iraq: "Iraq, Siria, Giordania e Kuwait", siria: "Siria, Libano, Giordania e Iraq", sinai: "Egitto, Giordania, Libano e Siria", caucaso: "Ucraina" } as Record<string, string>,
    aw85: "Germania Ovest: ottobre 1985. Germania Est: giugno 1991, solo le aerovie già esistenti nella DDR. Danimarca, Svezia e Polonia non sono presenti.",
    awNo: { caucaso: "Le aerovie ucraine sono presenti, ma oggi sono chiuse.", afghanistan: "Turkmenistan, Uzbekistan e Tagikistan non sono presenti.", kola: "Dove lo spazio aereo è a rotta libera ci sono solo waypoint." } as Record<string, string>,
    err: "I dati di aerovie e spazi aerei non si sono caricati. Riprova più tardi.",
  },
  en: {
    map: "Map", bg: "Background", bgs: { rel: "Relief", dcs: "DCS", topo: "Topographic", sat: "Satellite" } as Record<MapBg, string>,
    foot: { rel: "Relief: Mapterhorn", dcs: "Map: DCS", topo: "Map: topographic", sat: "Map: satellite" } as Record<MapBg, string>, sim: "For simulation only.",
    styles: { grey: "Grey", sand: "Sand", green: "Green" } as Record<MapStyle, string>, dark: "Darken", op: "Opacity",
    era: "Era", eraDe: "Era of airways and waypoints", now: "Today", layers: "Layers", labels: "Labels", grid: "Grid",
    lay: { city: "Cities and borders", as: "Airspaces", aw: "Airways", wp: "Waypoints", tp: "Terminal waypoints" } as Record<ChartLayer, string>,
    det: "Track, distance and minimum altitude", txt: "Text size", txtD: "As you zoom in, airway codes and waypoints appear first, then the names, the airway details and the airspace limits.",
    reset: "Restore the settings", only44: "For 1944 only the background and the airfields are available.", tpNear: "They appear only when you zoom in closely.", tp85: "Not available for 1985.",
    as85: "The three corridors to Berlin and the control zone are shown. The other airspaces of 1985 are not available.", asNo: "Not available for {x}.",
    noAs: { pg: "Iraq and Kuwait", iraq: "Iraq, Syria, Jordan and Kuwait", siria: "Syria, Lebanon, Jordan and Iraq", sinai: "Egypt, Jordan, Lebanon and Syria", caucaso: "Ukraine" } as Record<string, string>,
    aw85: "West Germany: October 1985. East Germany: June 1991, only the airways that already existed in the GDR. Denmark, Sweden and Poland are not available.",
    awNo: { caucaso: "The Ukrainian airways are shown, but today they are closed.", afghanistan: "Turkmenistan, Uzbekistan and Tajikistan are not available.", kola: "Where the airspace is free route there are only waypoints." } as Record<string, string>,
    err: "The airway and airspace data didn't load. Try again later.",
  },
};

export function MapMenu({ T, lang, look, onLook }: { T: Theatre; lang: Lang; look: Look; onLook: (l: Look | null) => void }) {
  const L = BASE_TX[lang], b = look.base ?? {}, B = baseOf(T, b), past = pastOf(T), none = noChart(T, b), old = !!past && !B.now;
  const set = (p: Partial<MapBase>) => onLook({ ...look, base: { ...b, ...p } });
  const lay = (k: ChartLayer, p: LayerSet) => set({ [k]: { ...b[k], ...p } });
  const chip = (on: boolean) => `chip${on ? " on" : ""}`;
  const slider = (t: string, v: number, go: (v: number) => void, min = 10, max = 100) =>
    <label className="mm-sl">{t} <input type="range" min={min} max={max} step={5} value={Math.round(v * 100)} onChange={(e) => go(+e.target.value / 100)} /> <b>{Math.round(v * 100)}%</b></label>;
  const note = (k: ChartLayer) => k === "tp" ? (old ? L.tp85 : L.tpNear)
    : k === "as" ? (old ? L.as85 : L.noAs[T.id] ? L.asNo.replace("{x}", L.noAs[T.id]) : "")
    : k === "aw" ? (old ? L.aw85 : L.awNo[T.id] ?? "") : "";
  const shown = CHART_LAYERS.filter((k) => (k === "city" ? B.bg === "rel" || B.bg === "sat" : !none));
  return <div className="mm-dd wide mapmenu">
    <p className="mm-ddh">{L.bg}</p>
    <span className="seg">{(["rel", "dcs", "topo", "sat"] as const).filter((k) => k !== "dcs" || hasDcsMap(T)).map((k) => <button type="button" key={k} className={chip(B.bg === k)} aria-pressed={B.bg === k} onClick={() => set({ bg: k })}>{L.bgs[k]}</button>)}</span>
    {B.bg === "rel" && <><span className="seg">{(["grey", "sand", "green"] as const).map((k) => <button type="button" key={k} className={chip((look.style ?? "grey") === k)} aria-pressed={(look.style ?? "grey") === k} onClick={() => onLook({ ...look, style: k })}>{L.styles[k]}</button>)}</span>
      {slider(L.dark, look.dark ?? 0, (v) => onLook({ ...look, dark: v }), 0)}</>}
    {slider(L.op, B.op, (v) => set({ op: v }), 20)}
    {past && <><p className="mm-ddh">{T.id === "germania" ? L.eraDe : L.era}</p><span className="seg"><button type="button" className={chip(old)} aria-pressed={old} onClick={() => set({ now: false })}>{past}</button><button type="button" className={chip(!old)} aria-pressed={!old} onClick={() => set({ now: true })}>{L.now}</button></span></>}
    <p className="mm-ddh">{L.layers}</p>
    {none && <p className="mm-note">{L.only44}</p>}
    {shown.map((k) => { const l = B[k], n = l.on ? note(k) : ""; return <div key={k} className="ml">
      <div className="ml-h"><label className={l.on ? "on" : ""}><input type="checkbox" checked={l.on} onChange={(e) => lay(k, { on: e.target.checked })} /> {L.lay[k]}</label>
        {l.on && k !== "city" && <label><input type="checkbox" checked={l.lab} onChange={(e) => lay(k, { lab: e.target.checked })} /> {L.labels}</label>}</div>
      {l.on && slider(L.op, l.op, (v) => lay(k, { op: v }))}
      {l.on && k === "aw" && <label><input type="checkbox" checked={B.det} disabled={!l.lab} onChange={(e) => set({ det: e.target.checked })} /> {L.det}</label>}
      {n && <p className="mm-note">{n}</p>}</div>; })}
    <div className="ml"><label><input type="checkbox" checked={B.grid} onChange={(e) => set({ grid: e.target.checked })} /> {L.grid}</label></div>
    {!none && <div className="ml">{slider(L.txt, B.txt, (v) => set({ txt: v }), 70, 200)}<p className="mm-note">{L.txtD}</p></div>}
    <div className="ml"><button type="button" className="btn s o" onClick={() => onLook(null)}>{L.reset}</button></div>
  </div>;
}
