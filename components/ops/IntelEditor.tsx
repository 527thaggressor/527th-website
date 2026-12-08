"use client";
// Step "Intel" of Crea evento (Tommy 8/12/2026, previews mappa-eventi v1-v6): with "Usa la mappa
// Intel" the editor prepares the map pilots see in the event. Tools on top, clicks on the map
// place things, handles move points and vertices (the dot halfway along a side adds one), the
// note box moves and keeps its line to the point. Right click: a menu with what fits there.
// PvP: "Nuovi elementi per" Blu / Rossa / Tutte, and "Vedi come" to check what each side gets.
import { useMemo, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n";
import type { Coal, OpFlight } from "@/lib/ops";
import { theatreOf } from "@/lib/dcs-maps";
import { formatCoord } from "@/lib/coords";
import {
  DEFAULT_VIEW, NM, PRESETS, BULL_STEPS, brgDist, nextGroup, nextTarget, visibleEls,
  type MEl, type MVis, type OpMap, type LL, type Preset, type PointKind, type AssetKind, type LineStyle, type Target, type AreaShape,
} from "@/lib/intel-map";
import { THREATS, threatOf, nm } from "@/lib/dcs-threats";
import { anchorOf } from "@/lib/map-draw";
import { importFile } from "@/lib/map-import";
import { IntelMap } from "./IntelMap";
import { useCoordFormat } from "./CoordInput";
import { useLayers, overlayFor, elColor, apAt } from "./intelLayers";
import { MAP_TX } from "./EventIntel";

type Tool = { t: MEl["t"]; sub?: string } | null;
const TX = {
  it: {
    use: "Usa la mappa Intel per questa missione", useD: "Senza spunta l'evento non ha la scheda Intel. È una panoramica per il briefing, non un pianificatore.", noT: "Per il teatro scelto non c'è la mappa: scegline uno di DCS nel passo «Quando e dove».",
    add: "Aggiungi", target: "Obiettivo", point: "Punto", line: "Linea", area: "Area", hold: "Holding", bull: "Bullseye", note: "Nota", asset: "Supporto", threat: "Minaccia", airway: "Aerovia", imp: "Importa…",
    pk: { ip: "IP", cp: "CP", wp: "Waypoint", fix: "Fix (obbligatorio)", fixr: "Fix (a richiesta)", rnav: "Waypoint RNAV/GPS", pt: "Punto generico" } as Record<string, string>,
    shapes: { poly: "Poligono", rect: "Rettangolo", circle: "Cerchio", ellipse: "Ovale", track: "Ovale da circuito" } as Record<string, string>,
    pre: { faor: "FAOR", cap: "CAP", aar: "AAR · rifornimento", aew: "AEW · AWACS", kill: "Kill box", roz: "ROZ / no-fly", mez: "MEZ", csar: "CSAR · area sicura", lz: "Drop zone / LZ", train: "Area addestramento", atz: "ATZ", ctr: "CTR", tma: "TMA", zp: "Zona P (proibita)", zr: "Zona R (regolamentata)", zd: "Zona D (pericolosa)" } as Record<string, string>,
    ak: { tanker: "Tanker", awacs: "AWACS", carrier: "Portaerei", ship: "Nave" } as Record<string, string>,
    styles: { solid: "Continua", dash: "Tratteggiata", dot: "Puntini", dashdot: "Tratto-punto", route: "Rotta (frecce)", flot: "FLOT", feba: "FEBA", fscl: "FSCL", pl: "Phase line", bnd: "Confine di settore", corr: "Corridoio", corrd: "Corridoio tratteggiato", geo: "Confine geografico" } as Record<string, string>,
    newFor: "Nuovi elementi per", seeAs: "Vedi come", all: "Tutto", done: "Fine", cancel: "Annulla", clickPlace: "Clicca sulla mappa dove va", clickMore: "Clicca i punti ({n}) · Fine per chiudere · Esc per annullare", click2: "Clicca i due estremi",
    home: "Partenza", alt: "Alternato", none: "—", view: "Visualizzazione per tutti", viewD: "È il default dei piloti: ognuno può cambiarla solo per sé.",
    name: "Nome", color: "Colore", vis: "Visibile a", flight: "Volo", noFlight: "Nessun volo", w: "Spessore", op: "Opacità", del: "Elimina", dup: "Duplica", src: "Importato da", group: "Gruppo", el: "Elemento", desc: "Descrizione", newGroup: "Nuovo gruppo",
    kind: "Tipo", alt2: "Quota", style: "Stile", arrows: "Frecce", shape: "Forma", preset: "Area pronta", border: "Bordo", fill: "Riempimento", fills: { solid: "Pieno", hatch: "Righe", none: "Nessuno" } as Record<string, string>, dashes: { solid: "Continuo", dash: "Tratteggiato", dot: "Puntini" } as Record<string, string>,
    r: "Raggio NM", ry: "Raggio corto NM", rot: "Rotazione °", inbound: "Rotta di avvicinamento °", side: "Verso", right: "Destra", left: "Sinistra", leg: "Tratto", step: "Anelli ogni (NM)", n: "Quanti anelli",
    text: "Testo", link: "Collega a", linkD: "Si sposta con l'elemento. Senza spunta resta una nota libera sul suo punto.", unit: "Unità DCS", ring: "Ingaggio", acq: "Mostra anche la scoperta", fromDcs: "da DCS", manual: "Correggi a mano (NM)", state: "Stato",
    states: { active: "Confermato", unconfirmed: "Non confermato", destroyed: "Distrutto" } as Record<string, string>, callsign: "Callsign", atype: "Aereo / nave", freq: "Frequenza", tacan: "TACAN", info: "Altro", hdg: "Prua °", des: "Designatore", level: "Livello", high: "High", low: "Low", mea: "Quota minima",
    impD: "Disegni di una missione DCS (.miz) o di Google Earth (.kmz, .kml). Restano modificabili.", impOk: "Importati {n} elementi da {f}.", impNone: "Nel file non ci sono disegni.", impErr: "Non riesco a leggere il file.",
    ctx: { target: "Obiettivo qui", point: "Punto qui", hold: "Holding su questo punto", note: "Nota qui", copy: "Copia coordinate" }, empty: "Ancora niente sulla mappa: scegli cosa aggiungere qui sopra.", dragHint: "Trascina i quadratini per spostare; il pallino a metà lato aggiunge un vertice.", restricted: "Vedi solo gli elementi comuni: quelli delle coalizioni restano come sono.",
    delV: "Togli l'ultimo vertice",
  },
  en: {
    use: "Use the Intel map for this mission", useD: "Unticked, the event has no Intel tab. An overview for the briefing, not a planner.", noT: "There's no map for the chosen theatre: pick a DCS one in «When and where».",
    add: "Add", target: "Target", point: "Point", line: "Line", area: "Area", hold: "Holding", bull: "Bullseye", note: "Note", asset: "Support", threat: "Threat", airway: "Airway", imp: "Import…",
    pk: { ip: "IP", cp: "CP", wp: "Waypoint", fix: "Fix (compulsory)", fixr: "Fix (on request)", rnav: "RNAV/GPS waypoint", pt: "Generic point" } as Record<string, string>,
    shapes: { poly: "Polygon", rect: "Rectangle", circle: "Circle", ellipse: "Oval", track: "Racetrack" } as Record<string, string>,
    pre: { faor: "FAOR", cap: "CAP", aar: "AAR · refuelling", aew: "AEW · AWACS", kill: "Kill box", roz: "ROZ / no-fly", mez: "MEZ", csar: "CSAR · safe area", lz: "Drop zone / LZ", train: "Training area", atz: "ATZ", ctr: "CTR", tma: "TMA", zp: "P zone (prohibited)", zr: "R zone (restricted)", zd: "D zone (danger)" } as Record<string, string>,
    ak: { tanker: "Tanker", awacs: "AWACS", carrier: "Carrier", ship: "Ship" } as Record<string, string>,
    styles: { solid: "Solid", dash: "Dashed", dot: "Dotted", dashdot: "Dash-dot", route: "Route (arrows)", flot: "FLOT", feba: "FEBA", fscl: "FSCL", pl: "Phase line", bnd: "Sector boundary", corr: "Corridor", corrd: "Dashed corridor", geo: "Geographic border" } as Record<string, string>,
    newFor: "New elements for", seeAs: "See as", all: "All", done: "Done", cancel: "Cancel", clickPlace: "Click on the map where it goes", clickMore: "Click the points ({n}) · Done to finish · Esc to cancel", click2: "Click the two ends",
    home: "Departure", alt: "Alternate", none: "—", view: "Display for everyone", viewD: "The pilots' default: each one can change it only for himself.",
    name: "Name", color: "Colour", vis: "Visible to", flight: "Flight", noFlight: "No flight", w: "Thickness", op: "Opacity", del: "Delete", dup: "Duplicate", src: "Imported from", group: "Group", el: "Element", desc: "Description", newGroup: "New group",
    kind: "Type", alt2: "Altitude", style: "Style", arrows: "Arrows", shape: "Shape", preset: "Ready-made area", border: "Border", fill: "Fill", fills: { solid: "Solid", hatch: "Hatched", none: "None" } as Record<string, string>, dashes: { solid: "Solid", dash: "Dashed", dot: "Dotted" } as Record<string, string>,
    r: "Radius NM", ry: "Short radius NM", rot: "Rotation °", inbound: "Inbound course °", side: "Turns", right: "Right", left: "Left", leg: "Leg", step: "Rings every (NM)", n: "How many rings",
    text: "Text", link: "Linked to", linkD: "It moves with the element. Unticked, it stays a free note on its point.", unit: "DCS unit", ring: "Engagement", acq: "Show detection too", fromDcs: "from DCS", manual: "Set by hand (NM)", state: "State",
    states: { active: "Confirmed", unconfirmed: "Unconfirmed", destroyed: "Destroyed" } as Record<string, string>, callsign: "Callsign", atype: "Aircraft / ship", freq: "Frequency", tacan: "TACAN", info: "Other", hdg: "Heading °", des: "Designator", level: "Level", high: "High", low: "Low", mea: "Minimum altitude",
    impD: "Drawings of a DCS mission (.miz) or Google Earth (.kmz, .kml). They stay editable.", impOk: "Imported {n} elements from {f}.", impNone: "The file has no drawings.", impErr: "Can't read the file.",
    ctx: { target: "Target here", point: "Point here", hold: "Holding on this point", note: "Note here", copy: "Copy coordinates" }, empty: "Nothing on the map yet: pick what to add above.", dragHint: "Drag the squares to move; the dot halfway along a side adds a vertex.", restricted: "You see only the shared elements: the coalitions' ones stay as they are.",
    delV: "Remove the last vertex",
  },
};
const SWATCHES = ["#ff2a3d", "#f28a1c", "#f3b223", "#7fd36b", "#2bbf9a", "#2ec4d6", "#4d8dff", "#8e3cc8", "#d6246e", "#eceef1"];
const PRESET_LIST = Object.keys(PRESETS) as Exclude<Preset, "">[];
const id = () => Math.random().toString(36).slice(2, 10);

export function IntelEditor({ lang, theatre, coals, flights, value, onChange, restricted }: {
  lang: Lang; theatre: string; coals: Coal[]; flights: OpFlight[]; value: OpMap | undefined; onChange: (m: OpMap) => void; restricted?: boolean;
}) {
  const L = TX[lang], V = MAP_TX[lang];
  const T = theatreOf(theatre);
  const lay = useLayers(T);
  const [fmt] = useCoordFormat();
  const map: OpMap = value ?? { on: false, els: [], view: DEFAULT_VIEW };
  const view = map.view ?? DEFAULT_VIEW;
  const pvp = coals.length > 1 && !restricted;
  const [tool, setTool] = useState<Tool>(null);
  const [draft, setDraft] = useState<LL[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [newVis, setNewVis] = useState<MVis>("all");
  const [seeAs, setSeeAs] = useState<"all" | Coal>("all");
  const [menu, setMenu] = useState("");
  const [ctx, setCtx] = useState<null | { x: number; y: number; at: LL; hit: { id?: string; ap?: string } }>(null);
  const [imp, setImp] = useState("");
  const [group, setGroup] = useState("");
  const [fold, setFold] = useState<Record<string, boolean>>({});
  const drag = useRef<null | { key: string; off?: [number, number]; idx?: number }>(null);
  const set = (p: Partial<OpMap>) => onChange({ ...map, ...p });
  const setEls = (els: MEl[]) => onChange({ ...map, els });
  const upd = (eid: string, p: Partial<MEl>) => setEls(map.els.map((e) => (e.id === eid ? ({ ...e, ...p } as MEl) : e)));
  const shown = useMemo(() => (seeAs === "all" ? map.els : visibleEls(map.els, seeAs, false)), [map.els, seeAs]);
  if (!T) return <><Use L={L} on={map.on} set={(on) => set({ on })} /><p className="meta">{L.noT}</p></>;

  const groups = [...new Set(map.els.filter((e): e is Target => e.t === "target").map((e) => e.group))];
  const make = (t: MEl["t"], at: LL, sub?: string, hit?: { id?: string; ap?: string }): MEl | null => {
    const b = { id: id(), vis: restricted ? ("all" as MVis) : newVis };
    switch (t) {
      case "target": { const g = group || groups[groups.length - 1] || nextGroup(map.els); return { ...b, t, at, group: g, el: nextTarget(map.els, g) }; }
      case "point": return { ...b, t, at, kind: (sub ?? "pt") as PointKind };
      case "hold": return { ...b, t, at, inbound: 90, side: "R", leg: "1 min", name: "HOLD" };
      case "bull": return { ...b, t, at, step: 20, n: 3 };
      case "note": { const link = hit?.id ? hit.id : hit?.ap ? `ap:${hit.ap}` : undefined; return { ...b, t, at, text: L.note, off: [30, -50], link }; }
      case "asset": return { ...b, t, at, kind: (sub ?? "tanker") as AssetKind, callsign: sub === "awacs" ? "MAGIC" : sub === "carrier" || sub === "ship" ? "CVN-73" : "TEXACO 1-1", hdg: sub === "carrier" || sub === "ship" ? 0 : 90 };
      case "threat": return { ...b, t, at, unit: "SA-6 SAM Battery", state: "active" };
      case "area": if (sub === "circle" || sub === "mez" || sub === "atz") { const pre = sub in PRESETS ? (sub as Preset) : ""; return { ...b, t, shape: "circle", pts: [at], r: sub === "atz" ? 5 : sub === "mez" ? 13 : 10, preset: pre, ...(pre ? { color: PRESETS[pre as Exclude<Preset, "">].color } : {}) }; }
        if (sub === "ellipse" || sub === "csar") return { ...b, t, shape: "ellipse", pts: [at], r: 10, ry: 5, rot: 0, preset: sub === "csar" ? "csar" : "", ...(sub === "csar" ? { color: PRESETS.csar.color } : {}) };
        return null;
    }
    return null;
  };
  // which multi-click shape a tool draws
  const shapeOf = (tl: NonNullable<Tool>): AreaShape | "line" | "airway" | null => {
    if (tl.t === "line") return "line"; if (tl.t === "airway") return "airway";
    if (tl.t !== "area") return null;
    if (tl.sub && tl.sub in PRESETS) return PRESETS[tl.sub as Exclude<Preset, "">].shape;
    return (tl.sub ?? "poly") as AreaShape;
  };
  const finish = (pts: LL[]) => {
    if (!tool) return;
    const sh = shapeOf(tool), b = { id: id(), vis: restricted ? ("all" as MVis) : newVis };
    let e: MEl | null = null;
    if (sh === "line" && pts.length >= 2) e = { ...b, t: "line", pts, style: (tool.sub ?? "solid") as LineStyle, arrows: 3 };
    if (sh === "airway" && pts.length >= 2) e = { ...b, t: "airway", pts, des: "UL425", level: "H" };
    if ((sh === "poly" && pts.length >= 3) || ((sh === "rect" || sh === "track") && pts.length === 2)) {
      const pre = tool.sub && tool.sub in PRESETS ? (tool.sub as Exclude<Preset, "">) : null;
      e = { ...b, t: "area", shape: sh, pts, preset: pre ?? "", r: sh === "track" ? 5 : undefined, ...(pre ? { color: PRESETS[pre].color } : {}) };
    }
    if (e) { setEls([...map.els, e]); setSel(e.id); }
    setDraft([]); setTool(null);
  };
  const onHit = (la: number, lo: number, hit: { id?: string; ap?: string }) => {
    setCtx(null);
    if (!tool) return false;
    const at: LL = [la, lo], sh = shapeOf(tool);
    if (sh && sh !== "circle" && sh !== "ellipse") {
      const pts = [...draft, at];
      if ((sh === "rect" || sh === "track") && pts.length === 2) finish(pts); else setDraft(pts);
      return true;
    }
    const e = make(tool.t, at, tool.sub, hit);
    if (e) { setEls([...map.els, e]); setSel(e.id); }
    setTool(null);
    return true;
  };
  const snap = (p: LL, s: number, self: string): LL => {
    let best: LL = p, d0 = 12;
    for (const e of map.els) { if (e.id === self) continue; const a = anchorOf(e), px = brgDist(p, a).nm * NM / s; if (px < d0) { d0 = px; best = a; } }
    return best;
  };
  const onDrag = (h: string, la: number, lo: number, d: { dx: number; dy: number; end: boolean; s: number }) => {
    const [eid, key] = h.split("|"), e = map.els.find((x) => x.id === eid); if (!e) return;
    if (!drag.current) drag.current = { key, off: e.t === "note" ? e.off ?? [30, -50] : undefined };
    const g = drag.current, p = snap([la, lo], d.s, eid);
    if (key === "off" && e.t === "note") upd(eid, { off: [Math.round(g.off![0] + d.dx / view.size), Math.round(g.off![1] + d.dy / view.size)] });
    else if (key === "at" && "at" in e) upd(eid, { at: p });
    else if ("pts" in e) {
      const pts = [...e.pts];
      if (key.startsWith("m")) { if (g.idx == null) { g.idx = +key.slice(1) + 1; pts.splice(g.idx, 0, p); } else pts[g.idx] = p; }
      else pts[+key] = p;
      upd(eid, { pts } as Partial<MEl>);
    }
    if (d.end) drag.current = null;
  };
  const sel0 = map.els.find((e) => e.id === sel) ?? null;
  const ov = overlayFor(T, lay, map, view, { ap: true, nav: false, types: {} }, shown, sel, true);
  const overlay: typeof ov = (px, s, vbw) => ov(px, s, vbw) + (draft.length ? `<path d="M${draft.map((q) => px(q[0], q[1]).join(" ")).join("L")}" fill="none" stroke="#f3b223" stroke-width="1.5" stroke-dasharray="6 4" vector-effect="non-scaling-stroke"/>` + draft.map((q) => { const [x, y] = px(q[0], q[1]); return `<circle cx="${x}" cy="${y}" r="${4 * s}" fill="#f3b223"/>`; }).join("") : "");
  const center = map.els.length ? anchorOf(map.els[0]) : map.home && lay ? apAt(T, lay, map.home) : null;
  const ac = (on: boolean) => `chip${on ? " on" : ""}`;
  const pick = (t: MEl["t"], sub?: string) => { setTool(tool?.t === t && tool.sub === sub ? null : { t, sub }); setDraft([]); setMenu(""); };
  const hint = tool ? (() => { const sh = shapeOf(tool); return sh === "rect" || sh === "track" ? L.click2 : sh && sh !== "circle" && sh !== "ellipse" ? L.clickMore.replace("{n}", String(draft.length)) : L.clickPlace; })() : "";
  const doImport = async (f: File) => {
    try { const got = (await importFile(T, f)).map((e) => (restricted ? { ...e, vis: "all" as MVis } : e)); setImp(got.length ? L.impOk.replace("{n}", String(got.length)).replace("{f}", f.name) : L.impNone); if (got.length) setEls([...map.els, ...got]); }
    catch { setImp(L.impErr); }
  };
  const apList = lay?.ap.map((a) => a[0]).sort() ?? [];
  const title = (e: MEl) => e.t === "target" ? `${e.group}${e.el}${e.name ? ` · ${e.name}` : ""}` : e.t === "threat" ? (e.name || threatOf(e.unit)?.[0] || e.unit) : e.t === "asset" ? e.callsign : e.t === "note" ? e.text.split("\n")[0] : e.t === "airway" ? e.des : e.name || (e.t === "area" && e.preset ? L.pre[e.preset] : e.t === "line" ? L.styles[e.style] : L[e.t as "hold"]);

  return (
    <div className="ieditor" data-guide="wiz-intel/use">
      <Use L={L} on={map.on} set={(on) => set({ on, view: map.view ?? DEFAULT_VIEW })} />
      {map.on && <>
        {restricted && <p className="meta">🔒 {L.restricted}</p>}
        <div className="ie-bar" data-guide="wiz-intel/tools">
          <span className="lbl">{L.add}</span>
          <button type="button" className={ac(tool?.t === "target")} onClick={() => pick("target")}>⌖ {L.target}</button>
          <Drop on={menu === "p"} open={() => setMenu(menu === "p" ? "" : "p")} label={`△ ${L.point}`} active={tool?.t === "point"}>{Object.keys(L.pk).map((k) => <button type="button" key={k} onClick={() => pick("point", k)}>{L.pk[k]}</button>)}</Drop>
          <Drop on={menu === "l"} open={() => setMenu(menu === "l" ? "" : "l")} label={`╱ ${L.line}`} active={tool?.t === "line"}>{Object.keys(L.styles).map((k) => <button type="button" key={k} onClick={() => pick("line", k)}>{L.styles[k]}</button>)}</Drop>
          <Drop on={menu === "a"} open={() => setMenu(menu === "a" ? "" : "a")} label={`▭ ${L.area}`} active={tool?.t === "area"}>
            {Object.keys(L.shapes).map((k) => <button type="button" key={k} onClick={() => pick("area", k)}>{L.shapes[k]}</button>)}<hr />
            {PRESET_LIST.map((k) => <button type="button" key={k} onClick={() => pick("area", k)}><i className="dot" style={{ background: PRESETS[k].color }} />{L.pre[k]}</button>)}
          </Drop>
          <button type="button" className={ac(tool?.t === "hold")} onClick={() => pick("hold")}>⬭ {L.hold}</button>
          <button type="button" className={ac(tool?.t === "bull")} onClick={() => pick("bull")}>◎ {L.bull}</button>
          <button type="button" className={ac(tool?.t === "note")} onClick={() => pick("note")}>✎ {L.note}</button>
          <Drop on={menu === "s"} open={() => setMenu(menu === "s" ? "" : "s")} label={`✈ ${L.asset}`} active={tool?.t === "asset"}>{Object.keys(L.ak).map((k) => <button type="button" key={k} onClick={() => pick("asset", k)}>{L.ak[k]}</button>)}</Drop>
          <button type="button" className={ac(tool?.t === "threat")} onClick={() => pick("threat")}>◇ {L.threat}</button>
          <button type="button" className={ac(tool?.t === "airway")} onClick={() => pick("airway")}>⇢ {L.airway}</button>
          <label className="chip ie-imp">⤓ {L.imp}<input type="file" accept=".miz,.kmz,.kml" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = ""; }} /></label>
        </div>
        {(pvp || imp) && <div className="ie-bar" data-guide="wiz-intel/pvp">
          {pvp && <><span className="lbl">{L.newFor}</span><span className="seg">{(["blue", "red", "all"] as MVis[]).map((v) => <button type="button" key={v} className={`${ac(newVis === v)} c-${v}`} onClick={() => setNewVis(v)}>{V.side[v]}</button>)}</span>
            <span className="lbl" style={{ marginLeft: 14 }}>{L.seeAs}</span><span className="seg">{(["all", "blue", "red"] as const).map((v) => <button type="button" key={v} className={ac(seeAs === v)} onClick={() => setSeeAs(v)}>{v === "all" ? L.all : V.side[v]}</button>)}</span></>}
          {imp && <span className="meta">{imp}</span>}
        </div>}
        <p className="meta">{L.impD}</p>
        <div className="evi-grid" data-guide="wiz-intel/edit">
          <div>
            <IntelMap theatre={T} points={[]} selected={sel} onSelect={(x) => { setSel(x); setCtx(null); }} fmt={fmt} lang={lang} overlay={overlay} noLeg hideState noAp tall measure crosshair={!!tool}
              start={center ? { lat: center[0], lon: center[1], w: 3000 } : null} onHit={onHit} onDrag={onDrag}
              onContext={(la, lo, x, y, hit) => setCtx({ x, y, at: [la, lo], hit })}
              under={<>
                {tool && <div className="ie-hint">{hint}{draft.length > 0 && <>{" "}<button type="button" className="btn s" onClick={() => finish(draft)}>{L.done}</button><button type="button" className="btn s o" onClick={() => setDraft(draft.slice(0, -1))}>↶</button></>}<button type="button" className="btn s o" onClick={() => { setTool(null); setDraft([]); }}>{L.cancel}</button></div>}
                {ctx && <div className="ie-ctx" style={{ left: Math.min(ctx.x, 9999), top: ctx.y }} onMouseLeave={() => setCtx(null)}>
                  <p>{formatCoord({ lat: ctx.at[0], lon: ctx.at[1] }, fmt)}</p>
                  {(["target", "point", "hold", "note"] as const).map((k) => <a key={k} onClick={() => { const e = make(k, ctx.hit.id && k !== "note" ? anchorOf(map.els.find((x) => x.id === ctx.hit.id)!) : ctx.at, undefined, ctx.hit); if (e) { setEls([...map.els, e]); setSel(e.id); } setCtx(null); }}>＋ {L.ctx[k]}</a>)}
                  <hr /><a onClick={() => { navigator.clipboard?.writeText(formatCoord({ lat: ctx.at[0], lon: ctx.at[1] }, fmt)).catch(() => {}); setCtx(null); }}>⧉ {L.ctx.copy}</a>
                </div>}
              </>} />
            {sel0 ? <Edit key={sel0.id} e={sel0} L={L} V={V} pvp={pvp} flights={flights} groups={groups} apList={apList} els={map.els} fmt={fmt} upd={(p) => upd(sel0.id, p)}
              del={() => { setEls(map.els.filter((x) => x.id !== sel0.id && !(x.t === "note" && x.link === sel0.id))); setSel(null); }}
              dup={() => { const c = { ...sel0, id: id() } as MEl; if ("at" in c) c.at = [c.at[0] - 0.02, c.at[1] + 0.02]; if (c.t === "target") c.el = nextTarget(map.els, c.group); setEls([...map.els, c]); setSel(c.id); }} />
              : <p className="meta">{map.els.length ? L.dragHint : L.empty}</p>}
          </div>
          <aside className="mm-side">
            <div className="ie-bases">
              <label>{L.home}<select value={map.home ?? ""} onChange={(e) => set({ home: e.target.value || undefined })}><option value="">{L.none}</option>{apList.map((a) => <option key={a} value={a}>{lay?.af[a]?.icao ? `${lay.af[a].icao} · ` : ""}{a}</option>)}</select></label>
              <label>{L.alt}<select value={map.alt ?? ""} onChange={(e) => set({ alt: e.target.value || undefined })}><option value="">{L.none}</option>{apList.map((a) => <option key={a} value={a}>{lay?.af[a]?.icao ? `${lay.af[a].icao} · ` : ""}{a}</option>)}</select></label>
            </div>
            <label className="ie-grp">{L.group} <select value={group} onChange={(e) => setGroup(e.target.value)}><option value="">{groups.length ? groups[groups.length - 1] : nextGroup(map.els)}</option>{groups.map((g) => <option key={g}>{g}</option>)}<option value={nextGroup(map.els)}>{L.newGroup}: {nextGroup(map.els)}</option></select></label>
            {(["target", "threat", "asset", "bull", "point", "hold", "line", "area", "airway", "note"] as MEl["t"][]).map((t) => {
              const list = shown.filter((e) => e.t === t); if (!list.length) return null; const open = !fold[t];
              return <div className="mm-fold" key={t}><p className="mm-ft" onClick={() => setFold({ ...fold, [t]: open })}><span>{open ? "▾" : "▸"}</span>{V.t[t]}<small>{list.length}</small></p>
                {open && <ul>{list.map((e) => <li key={e.id} className={sel === e.id ? "on" : ""} onClick={() => setSel(e.id)}><i className="dot" style={{ background: e.color || elColor(e) }} /><span><b>{title(e)}</b>{pvp && <small>{V.side[e.vis]}{e.src ? ` · 📄 ${e.src}` : ""}</small>}</span>
                  <button type="button" className="x" aria-label={L.del} onClick={(ev) => { ev.stopPropagation(); setEls(map.els.filter((x) => x.id !== e.id)); if (sel === e.id) setSel(null); }}>×</button></li>)}</ul>}</div>;
            })}
            <div className="mm-fold" data-guide="wiz-intel/view"><p className="mm-ft" onClick={() => setFold({ ...fold, view: !fold.view })}><span>{fold.view ? "▾" : "▸"}</span>{L.view}</p>
              {fold.view && <div className="ie-view">
                <p className="meta">{L.viewD}</p>
                <label className="mm-sl">{V.op} <input type="range" min={20} max={100} value={Math.round(view.op * 100)} onChange={(e) => set({ view: { ...view, op: +e.target.value / 100 } })} /> <b>{Math.round(view.op * 100)}%</b></label>
                <label className="mm-sl">{V.size} <input type="range" min={60} max={160} value={Math.round(view.size * 100)} onChange={(e) => set({ view: { ...view, size: +e.target.value / 100 } })} /> <b>{Math.round(view.size * 100)}%</b></label>
                <p className="mm-ddh">{V.apNames}</p>
                <span className="seg">{(["icao", "dcs", "none"] as const).map((k) => <button type="button" key={k} className={ac(view.apNames === k)} onClick={() => set({ view: { ...view, apNames: k } })}>{V[k === "none" ? "noName" : k]}</button>)}</span>
                <label className="mm-sl"><input type="checkbox" checked={view.labels} onChange={(e) => set({ view: { ...view, labels: e.target.checked } })} /> {V.labels}</label>
              </div>}
            </div>
          </aside>
        </div>
      </>}
    </div>
  );
}

function Use({ L, on, set }: { L: (typeof TX)["it"]; on: boolean; set: (on: boolean) => void }) {
  return <label className="ie-use"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /> <b>{L.use}</b><small className="meta">{L.useD}</small></label>;
}
function Drop({ on, open, label, active, children }: { on: boolean; open: () => void; label: string; active: boolean; children: React.ReactNode }) {
  return <span className="ie-drop"><button type="button" className={`chip${active || on ? " on" : ""}`} onClick={open}>{label} ▾</button>{on && <span className="ie-menu">{children}</span>}</span>;
}

/** The fields of the selected element. */
function Edit({ e, L, V, pvp, flights, groups, apList, els, fmt, upd, del, dup }: {
  e: MEl; L: (typeof TX)["it"]; V: (typeof MAP_TX)["it"]; pvp: boolean; flights: OpFlight[]; groups: string[]; apList: string[]; els: MEl[]; fmt: import("@/lib/coords").CoordFormat;
  upd: (p: Partial<MEl>) => void; del: () => void; dup: () => void;
}) {
  const txt = (label: string, v: string | undefined, f: (s: string) => void, w?: number) => <label>{label}<input value={v ?? ""} style={w ? { width: w } : undefined} onChange={(x) => f(x.target.value)} /></label>;
  const numf = (label: string, v: number | undefined, f: (n: number | undefined) => void, step = 1) => <label>{label}<input type="number" step={step} value={v ?? ""} style={{ width: 90 }} onChange={(x) => f(x.target.value === "" ? undefined : +x.target.value)} /></label>;
  const th = e.t === "threat" ? threatOf(e.unit) : null;
  const linked = e.t === "note" && e.link ? (e.link.startsWith("ap:") ? e.link.slice(3) : (() => { const x = els.find((y) => y.id === e.link); return x ? ("name" in x && x.name) || (x.t === "target" ? `${x.group}${x.el}` : x.t === "asset" ? x.callsign : V.t[x.t]) : ""; })()) : "";
  return (
    <div className="ie-edit">
      <header><b>{V.t[e.t]}</b>{"at" in e && <span className="coord">{formatCoord({ lat: e.at[0], lon: e.at[1] }, fmt)}</span>}{e.src && <small className="meta">📄 {L.src} {e.src}</small>}
        <span className="wrow"><button type="button" className="btn s o" onClick={dup}>{L.dup}</button><button type="button" className="btn s o danger" onClick={del}>{L.del}</button></span></header>
      <div className="ie-grid">
        {e.t === "target" && <><label>{L.group}<select value={e.group} onChange={(x) => upd({ group: x.target.value })}>{[...new Set([...groups, e.group])].map((g) => <option key={g}>{g}</option>)}</select></label>{txt(L.el, e.el, (v) => upd({ el: v.toUpperCase().slice(0, 4) }), 60)}</>}
        {e.t !== "note" && e.t !== "bull" && txt(L.name, e.name, (v) => upd({ name: v || undefined }))}
        {e.t === "bull" && txt(L.name, e.name, (v) => upd({ name: v || undefined }))}
        {e.t === "target" && <label className="wide">{L.desc}<input value={e.desc ?? ""} onChange={(x) => upd({ desc: x.target.value || undefined })} /></label>}
        {e.t === "point" && <><label>{L.kind}<select value={e.kind} onChange={(x) => upd({ kind: x.target.value as PointKind })}>{Object.keys(L.pk).map((k) => <option key={k} value={k}>{L.pk[k]}</option>)}</select></label>{txt(L.alt2, e.alt, (v) => upd({ alt: v || undefined }), 90)}</>}
        {e.t === "line" && <><label>{L.style}<select value={e.style} onChange={(x) => upd({ style: x.target.value as LineStyle })}>{Object.keys(L.styles).map((k) => <option key={k} value={k}>{L.styles[k]}</option>)}</select></label>
          {(e.style === "route" || e.style === "corr" || e.style === "corrd") && <label>{L.arrows}<select value={e.arrows ?? 3} onChange={(x) => upd({ arrows: +x.target.value })}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></label>}
          {e.pts.length > 2 && <button type="button" className="btn s o" onClick={() => upd({ pts: e.pts.slice(0, -1) })}>{L.delV}</button>}</>}
        {e.t === "airway" && <>{txt(L.des, e.des, (v) => upd({ des: v.toUpperCase() }), 90)}<label>{L.level}<select value={e.level} onChange={(x) => upd({ level: x.target.value as "H" | "L" })}><option value="H">{L.high}</option><option value="L">{L.low}</option></select></label>{txt(L.mea, e.mea, (v) => upd({ mea: v || undefined }), 90)}</>}
        {e.t === "area" && <><label>{L.preset}<select value={e.preset ?? ""} onChange={(x) => { const p = x.target.value as Preset; upd({ preset: p, ...(p ? { color: PRESETS[p as Exclude<Preset, "">].color, dash: undefined, fill: undefined, fo: undefined } : {}) }); }}><option value="">—</option>{PRESET_LIST.map((k) => <option key={k} value={k}>{L.pre[k]}</option>)}</select></label>
          <label>{L.border}<select value={e.dash ?? (e.preset ? PRESETS[e.preset as Exclude<Preset, "">].dash : "solid")} onChange={(x) => upd({ dash: x.target.value as "solid" })}>{Object.keys(L.dashes).map((k) => <option key={k} value={k}>{L.dashes[k]}</option>)}</select></label>
          <label>{L.fill}<select value={e.fill ?? (e.preset ? PRESETS[e.preset as Exclude<Preset, "">].fill : "solid")} onChange={(x) => upd({ fill: x.target.value as "solid" })}>{Object.keys(L.fills).map((k) => <option key={k} value={k}>{L.fills[k]}</option>)}</select></label>
          {(e.shape === "circle" || e.shape === "ellipse" || e.shape === "track") && numf(e.shape === "track" ? L.r + " (½)" : L.r, e.r, (v) => upd({ r: v }), 0.5)}
          {e.shape === "ellipse" && <>{numf(L.ry, e.ry, (v) => upd({ ry: v }), 0.5)}{numf(L.rot, e.rot, (v) => upd({ rot: v }), 5)}</>}
          {txt(L.alt2, e.alt, (v) => upd({ alt: v || undefined }), 110)}</>}
        {e.t === "hold" && <>{numf(L.inbound, e.inbound, (v) => upd({ inbound: v ?? 0 }), 5)}
          <label>{L.side}<span className="seg"><button type="button" className={`chip${e.side === "R" ? " on" : ""}`} onClick={() => upd({ side: "R" })}>{L.right}</button><button type="button" className={`chip${e.side === "L" ? " on" : ""}`} onClick={() => upd({ side: "L" })}>{L.left}</button></span></label>
          <label>{L.leg}<select value={e.leg} onChange={(x) => upd({ leg: x.target.value })}>{["1 min", "1.5 min", "2 min", "4 NM", "5 NM", "10 NM"].map((k) => <option key={k}>{k}</option>)}</select></label>{txt(L.alt2, e.alt, (v) => upd({ alt: v || undefined }), 90)}</>}
        {e.t === "bull" && <><label>{L.step}<select value={e.step} onChange={(x) => upd({ step: +x.target.value })}>{BULL_STEPS.map((n) => <option key={n}>{n}</option>)}</select></label><label>{L.n}<select value={e.n} onChange={(x) => upd({ n: +x.target.value })}>{[1, 2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n}>{n}</option>)}</select></label></>}
        {e.t === "note" && <><label className="wide">{L.text}<textarea rows={2} value={e.text} onChange={(x) => upd({ text: x.target.value })} /></label>
          {e.link && <label className="ie-ck"><input type="checkbox" checked onChange={() => upd({ link: undefined })} /> {L.link} <b>{linked}</b><small className="meta">{L.linkD}</small></label>}
          {!e.link && <label>{L.link}<select value="" onChange={(x) => upd({ link: x.target.value || undefined })}><option value="">—</option>{els.filter((x) => x.id !== e.id && x.t !== "note").map((x) => <option key={x.id} value={x.id}>{V.t[x.t]} · {("name" in x && x.name) || (x.t === "target" ? `${x.group}${x.el}` : x.t === "asset" ? x.callsign : x.t === "threat" ? x.unit : "")}</option>)}{apList.map((a) => <option key={a} value={`ap:${a}`}>✈ {a}</option>)}</select></label>}</>}
        {e.t === "asset" && <><label>{L.kind}<select value={e.kind} onChange={(x) => upd({ kind: x.target.value as AssetKind })}>{Object.keys(L.ak).map((k) => <option key={k} value={k}>{L.ak[k]}</option>)}</select></label>
          {txt(L.callsign, e.callsign, (v) => upd({ callsign: v }))}{txt(L.atype, e.type, (v) => upd({ type: v || undefined }))}{txt(L.freq, e.freq, (v) => upd({ freq: v || undefined }), 100)}{txt(L.tacan, e.tacan, (v) => upd({ tacan: v || undefined }), 70)}{txt(L.alt2, e.alt, (v) => upd({ alt: v || undefined }), 90)}{numf(L.hdg, e.hdg, (v) => upd({ hdg: v }), 10)}{txt(L.info, e.info, (v) => upd({ info: v || undefined }))}</>}
        {e.t === "threat" && <><label className="wide">{L.unit}<select value={e.unit} onChange={(x) => upd({ unit: x.target.value })}>{THREATS.map((t) => <option key={t[1]} value={t[1]}>{t[0]} · {t[1]} · {nm(t[2])} NM</option>)}</select></label>
          <p className="meta">{L.ring}: <b>{th ? `${Math.round(th[2] / 100) / 10} km · ${nm(th[2])} NM` : "—"}</b> {L.fromDcs}{th?.[3] ? ` · ${V.acq} ${nm(th[3])} NM` : ""}</p>
          {numf(L.manual, e.r, (v) => upd({ r: v }), 0.5)}
          <label>{L.state}<select value={e.state ?? "active"} onChange={(x) => upd({ state: x.target.value as "active" })}>{Object.keys(L.states).map((k) => <option key={k} value={k}>{L.states[k]}</option>)}</select></label>
          {!!th?.[3] && <label className="ie-ck"><input type="checkbox" checked={!!e.acq} onChange={(x) => upd({ acq: x.target.checked })} /> {L.acq}</label>}</>}
        {pvp && <label>{L.vis}<span className="seg">{(["blue", "red", "all"] as MVis[]).map((v) => <button type="button" key={v} className={`chip c-${v}${e.vis === v ? " on" : ""}`} onClick={() => upd({ vis: v })}>{V.side[v]}</button>)}</span></label>}
        {flights.length > 0 && <label>{L.flight}<select value={e.flight ?? ""} onChange={(x) => upd({ flight: x.target.value || undefined })}><option value="">{L.noFlight}</option>{flights.map((f) => <option key={f.id} value={f.id}>{f.name} {f.number} · {f.aircraft}</option>)}</select></label>}
        <label className="wide">{L.color}<span className="swatches">{SWATCHES.map((c) => <button type="button" key={c} aria-label={c} className={e.color === c ? "on" : ""} style={{ background: c }} onClick={() => upd({ color: c })} />)}<button type="button" className={!e.color ? "on auto" : "auto"} onClick={() => upd({ color: undefined })}>A</button></span></label>
        <label className="mm-sl">{L.w}<input type="range" min={50} max={400} value={Math.round((e.w ?? 1) * 100)} onChange={(x) => upd({ w: +x.target.value / 100 })} /></label>
        <label className="mm-sl">{L.op}<input type="range" min={20} max={100} value={Math.round((e.op ?? 1) * 100)} onChange={(x) => upd({ op: +x.target.value / 100 })} /></label>
      </div>
    </div>
  );
}
