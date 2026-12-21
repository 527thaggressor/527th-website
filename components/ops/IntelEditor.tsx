"use client";
// Step "Intel" of Crea evento (Tommy 8/12/2026, previews mappa-eventi v1-v6): with "Usa la mappa
// Intel" the editor prepares the map pilots see in the event. Tools on top, clicks on the map
// place things, handles move points and vertices (the dot halfway along a side adds one), the
// note box moves and keeps its line to the point. Right click: a menu with what fits there.
// PvP: "Nuovi elementi per" Blu / Rossa / Tutte, and "Vedi come" to check what each side gets.
import { DropPick } from "@/components/DropPick";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n";
import type { Coal, OpFlight } from "@/lib/ops";
import { theatreOf } from "@/lib/dcs-maps";
import { formatCoord } from "@/lib/coords";
import {
  DEFAULT_VIEW, NM, PRESETS, BULL_STEPS, AIR_ROLES, SHIP_CLS, UNIT_CATS, RING_CATS, FCATS, brgDist, nextGroup, nextTarget, visibleEls, homesOf, altsOf, isShip, roleOf, clsOf, catOf, fcatOf,
  type MEl, type MVis, type OpMap, type LL, type Preset, type PointKind, type LineStyle, type Target, type AreaShape, type Own, type Origin, type Hide, type AirRole, type ShipCls, type UnitCat, type Asset,
} from "@/lib/intel-map";
import { THREATS, threatOf, nm } from "@/lib/dcs-threats";
import { UNIT_LABEL } from "@/lib/dcs-units";
import { fleetCode } from "@/lib/nato";
import { anchorOf } from "@/lib/map-draw";
import { importFile, readMiz, groupEls, realign, tickedByDefault, type MizGroup } from "@/lib/map-import";
import type { Intel } from "@/lib/debrief";
import { IntelMap, useBig } from "./IntelMap";
import { useCoordFormat } from "./CoordInput";
import { useLayers, overlayFor, elColor, apAt, SHOW_ALL, type Show } from "./intelLayers";
import { MAP_TX, unitName, UnitInfo, viewMenus, Eye } from "./EventIntel";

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
    name: "Nome", color: "Colore", c0: "Colore originale del file importato", vis: "Visibile a", flight: "Volo", noFlight: "Nessun volo", w: "Spessore", op: "Opacità", del: "Elimina", dup: "Duplica", src: "Importato da", group: "Gruppo", el: "Elemento", desc: "Descrizione", newGroup: "Nuovo gruppo",
    kind: "Tipo", alt2: "Quota", style: "Stile", arrows: "Frecce", shape: "Forma", preset: "Area pronta", border: "Bordo", fill: "Riempimento", fills: { solid: "Pieno", hatch: "Righe", none: "Nessuno" } as Record<string, string>, dashes: { solid: "Continuo", dash: "Tratteggiato", dot: "Puntini" } as Record<string, string>,
    r: "Raggio NM", ry: "Raggio corto NM", rot: "Rotazione °", inbound: "Rotta di avvicinamento °", side: "Verso", right: "Destra", left: "Sinistra", leg: "Tratto", step: "Anelli ogni (NM)", n: "Quanti anelli",
    text: "Testo", link: "Collega a", linkD: "Si sposta con l'elemento. Senza spunta resta una nota libera sul suo punto.", unit: "Unità DCS", ring: "Ingaggio", acq: "Mostra anche la scoperta", fromDcs: "da DCS", manual: "Correggi a mano (NM)", state: "Stato",
    states: { active: "Confermato", unconfirmed: "Non confermato", destroyed: "Distrutto" } as Record<string, string>, callsign: "Callsign", atype: "Aereo / nave", freq: "Frequenza", tacan: "TACAN", info: "Altro", hdg: "Prua °", des: "Designatore", level: "Livello", high: "High", low: "Low", mea: "Quota minima",
    impD: "Disegni di una missione DCS (.miz) o di Google Earth (.kmz, .kml). Restano modificabili.", impOk: "Importati {n} elementi da {f}.", impNone: "Nel file non ci sono disegni.", impErr: "Non riesco a leggere il file.",
    ctx: { target: "Obiettivo qui", point: "Punto qui", hold: "Holding su questo punto", note: "Nota qui", copy: "Copia coordinate" }, empty: "Ancora niente sulla mappa: scegli cosa aggiungere qui sopra.", dragHint: "Trascina i quadratini per spostare; il pallino a metà lato aggiunge un vertice.", restricted: "Vedi solo gli elementi comuni: quelli delle coalizioni restano come sono.",
    delV: "Togli l'ultimo vertice",
    air: "Velivolo", ship: "Nave", ground: "Unità di terra", farp: "FARP · JTAC · Truppe", farpK: { farp: "FARP", tacp: "JTAC", inf: "Truppe" } as Record<string, string>,
    roles: { F: "Caccia", FB: "Caccia-bombardiere", A: "Attacco", B: "Bombardiere", SEAD: "SEAD", K: "Tanker", AEW: "AWACS / AEW", J: "Disturbo elettronico (J)", C: "Trasporto", R: "Ricognizione", P: "Pattugliamento marittimo", ASW: "Antisommergibile", T: "Addestramento", V: "VSTOL", CSAR: "CSAR", UAV: "Drone", HEL: "Elicottero", HELA: "Elicottero d'attacco", HELC: "Elicottero da trasporto", HELU: "Elicottero multiruolo", CIVF: "Aereo civile", CIVR: "Elicottero civile" } as Record<AirRole, string>,
    cls: { CVN: "Portaerei nucleare (CVN)", CV: "Portaerei (CV)", LHA: "Nave d'assalto anfibio (LHA/LHD)", CG: "Incrociatore (CG)", DD: "Cacciatorpediniere (DD)", FF: "Fregata (FF)", FS: "Corvetta (FS)", PB: "Pattugliatore (PB)", PG: "Motocannoniera / lancia missili (PG)", SS: "Sottomarino (SS)", LS: "Nave anfibia (LS)", AOR: "Rifornitrice (AOR)", MER: "Mercantile" } as Record<ShipCls, string>,
    own: "Fazione", owns: { blue: "Blu", red: "Rossa", neutral: "Neutrale" } as Record<Own, string>, label: "Nome etichetta", role: "Ruolo", acType: "Aereo", shipType: "Nave", chan: "Canale tattico", crs: "Rotta °", spd: "Velocità", icls: "ICLS", link4: "Link 4 / ACLS", brc: "BRC °",
    orbit: "Orbita", orbitSide: "Lato", orbitCrs: "Rotta dell'orbita °", orbitLeg: "Lunghezza NM", fleet: "Flotta", noFleet: "Nessuna", newFleet: "Nuova flotta", fleetCode: "Codice flotta", fleetName: "Nome della flotta", showAs: "Mostra come",
    rings: "Cerchi secondari", approx: "Posizione approssimata", showName: "Mostra il nome del gruppo", group2: "Gruppo DCS",
    bo: "Opacità bordo", co: "Opacità centro", sz: "Dimensione", hide: "Nascondi", hides: { b: "Bordo", c: "Centro", t: "Testo" } as Record<Hide, string>,
    addBase: "Aggiungi…", ships: "Navi sulla mappa", airfields: "Aeroporti",
    undo: "Annulla (Ctrl+Z)", redo: "Ripeti (Ctrl+Y)", copied: "Copiato: Ctrl+V per incollare.",
    origins: { ed: "Creati nell'editor", miz: "Importati dal .miz", intel: "Intel dei Day precedenti" } as Record<Origin, string>, hidden: "Nascosti ai piloti", show: "Mostra ai piloti", hideSec: "Nascondi ai piloti", delAll: "Elimina tutti", delAllQ: "Eliminare tutti gli elementi di «{s}»?",
    prevImp: "Importa le Intel dei Day precedenti", prevOk: "Importate {n} Intel.", prevNone: "Non ci sono Intel nuove dei Day precedenti.",
    mizT: "Importa dal .miz", mizD: "Un segnalino per gruppo. La categoria è calcolata dalle unità e si può cambiare.", drawings: "Disegni del mission editor", unc: "Importa i nemici come «Non confermato»", already: "già importato: aggiorna la posizione",
    colG: "Gruppo", colC: "Coalizione", colN: "Unità", late: "attivazione ritardata", hid: "nascosto sulla mappa", impN: "Importa {n}", realigned: "{n} posizioni aggiornate.", kinds: { ground: "Terra", ship: "Navi", air: "Supporto" } as Record<string, string>,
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
    name: "Name", color: "Colour", c0: "Original colour of the imported file", vis: "Visible to", flight: "Flight", noFlight: "No flight", w: "Thickness", op: "Opacity", del: "Delete", dup: "Duplicate", src: "Imported from", group: "Group", el: "Element", desc: "Description", newGroup: "New group",
    kind: "Type", alt2: "Altitude", style: "Style", arrows: "Arrows", shape: "Shape", preset: "Ready-made area", border: "Border", fill: "Fill", fills: { solid: "Solid", hatch: "Hatched", none: "None" } as Record<string, string>, dashes: { solid: "Solid", dash: "Dashed", dot: "Dotted" } as Record<string, string>,
    r: "Radius NM", ry: "Short radius NM", rot: "Rotation °", inbound: "Inbound course °", side: "Turns", right: "Right", left: "Left", leg: "Leg", step: "Rings every (NM)", n: "How many rings",
    text: "Text", link: "Linked to", linkD: "It moves with the element. Unticked, it stays a free note on its point.", unit: "DCS unit", ring: "Engagement", acq: "Show detection too", fromDcs: "from DCS", manual: "Set by hand (NM)", state: "State",
    states: { active: "Confirmed", unconfirmed: "Unconfirmed", destroyed: "Destroyed" } as Record<string, string>, callsign: "Callsign", atype: "Aircraft / ship", freq: "Frequency", tacan: "TACAN", info: "Other", hdg: "Heading °", des: "Designator", level: "Level", high: "High", low: "Low", mea: "Minimum altitude",
    impD: "Drawings of a DCS mission (.miz) or Google Earth (.kmz, .kml). They stay editable.", impOk: "Imported {n} elements from {f}.", impNone: "The file has no drawings.", impErr: "Can't read the file.",
    ctx: { target: "Target here", point: "Point here", hold: "Holding on this point", note: "Note here", copy: "Copy coordinates" }, empty: "Nothing on the map yet: pick what to add above.", dragHint: "Drag the squares to move; the dot halfway along a side adds a vertex.", restricted: "You see only the shared elements: the coalitions' ones stay as they are.",
    delV: "Remove the last vertex",
    air: "Aircraft", ship: "Ship", ground: "Ground unit", farp: "FARP · JTAC · Troops", farpK: { farp: "FARP", tacp: "JTAC", inf: "Troops" } as Record<string, string>,
    roles: { F: "Fighter", FB: "Fighter-bomber", A: "Attack", B: "Bomber", SEAD: "SEAD", K: "Tanker", AEW: "AWACS / AEW", J: "Jammer (J)", C: "Cargo", R: "Reconnaissance", P: "Maritime patrol", ASW: "Anti-submarine", T: "Trainer", V: "VSTOL", CSAR: "CSAR", UAV: "Drone", HEL: "Helicopter", HELA: "Attack helicopter", HELC: "Cargo helicopter", HELU: "Utility helicopter", CIVF: "Civil aircraft", CIVR: "Civil helicopter" } as Record<AirRole, string>,
    cls: { CVN: "Nuclear carrier (CVN)", CV: "Carrier (CV)", LHA: "Amphibious assault ship (LHA/LHD)", CG: "Cruiser (CG)", DD: "Destroyer (DD)", FF: "Frigate (FF)", FS: "Corvette (FS)", PB: "Patrol boat (PB)", PG: "Gunboat / missile boat (PG)", SS: "Submarine (SS)", LS: "Landing ship (LS)", AOR: "Replenishment ship (AOR)", MER: "Merchant" } as Record<ShipCls, string>,
    own: "Faction", owns: { blue: "Blue", red: "Red", neutral: "Neutral" } as Record<Own, string>, label: "Label name", role: "Role", acType: "Aircraft", shipType: "Ship", chan: "Tactical channel", crs: "Course °", spd: "Speed", icls: "ICLS", link4: "Link 4 / ACLS", brc: "BRC °",
    orbit: "Orbit", orbitSide: "Side", orbitCrs: "Orbit course °", orbitLeg: "Length NM", fleet: "Fleet", noFleet: "None", newFleet: "New fleet", fleetCode: "Fleet code", fleetName: "Fleet name", showAs: "Show as",
    rings: "Secondary rings", approx: "Approximate position", showName: "Show the group name", group2: "DCS group",
    bo: "Border opacity", co: "Centre opacity", sz: "Size", hide: "Hide", hides: { b: "Border", c: "Centre", t: "Text" } as Record<Hide, string>,
    addBase: "Add…", ships: "Ships on the map", airfields: "Airfields",
    undo: "Undo (Ctrl+Z)", redo: "Redo (Ctrl+Y)", copied: "Copied: Ctrl+V to paste.",
    origins: { ed: "Made in the editor", miz: "Imported from the .miz", intel: "Intel of the earlier days" } as Record<Origin, string>, hidden: "Hidden from the pilots", show: "Show to the pilots", hideSec: "Hide from the pilots", delAll: "Delete all", delAllQ: "Delete all the elements of «{s}»?",
    prevImp: "Import the Intel of the earlier days", prevOk: "Imported {n} Intel reports.", prevNone: "There's no new Intel from the earlier days.",
    mizT: "Import from the .miz", mizD: "One marker per group. The category comes from its units and can be changed.", drawings: "Mission editor drawings", unc: "Import the enemies as «Unconfirmed»", already: "already imported: update the position",
    colG: "Group", colC: "Coalition", colN: "Units", late: "late activation", hid: "hidden on the map", impN: "Import {n}", realigned: "{n} positions updated.", kinds: { ground: "Ground", ship: "Ships", air: "Support" } as Record<string, string>,
  },
};
const CARRIER: ShipCls[] = ["CVN", "CV", "LHA"];
/** An earlier day's Intel → an editable element (Tommy 19/12), linked to its report. */
function fromIntel(x: Intel & { id: string }, pvp: boolean): MEl | null {
  if (x.lat == null || x.lon == null) return null;
  const own: Own = x.side === "a" ? x.coal : x.coal === "blue" ? "red" : "blue";
  const b = { id: "in" + x.id.slice(-8) + Math.random().toString(36).slice(2, 5), vis: (pvp ? x.coal : "all") as MVis, name: x.what || x.type, color: x.color, own, from: "intel" as const, iref: x.id, approx: x.approx || undefined };
  const at: LL = [x.lat, x.lon], st = x.state;
  const cat: Partial<Record<string, UnitCat>> = { SAM: "sam", AAA: "aaa", EWR: "radar", Corazzati: "armor", Truppe: "inf", Artiglieria: "art", Logistica: "log" };
  if (cat[x.type]) return { ...b, t: "threat", at, unit: "", cat: cat[x.type], state: st, intel: x.id };
  if (x.type === "Nave") return { ...b, t: "asset", at, kind: "ship", callsign: "", state: st };
  if (x.type === "Aerei" || x.type === "Elicotteri") return { ...b, t: "asset", at, kind: "air", role: x.type === "Aerei" ? "F" : "HEL", callsign: "", state: st };
  return { ...b, t: "point", at, kind: "pt" };
}
const SWATCHES = ["#ff2a3d", "#f28a1c", "#f3b223", "#7fd36b", "#2bbf9a", "#2ec4d6", "#4d8dff", "#8e3cc8", "#d6246e", "#eceef1"];
const PRESET_LIST = Object.keys(PRESETS) as Exclude<Preset, "">[];
const id = () => Math.random().toString(36).slice(2, 10);

export function IntelEditor({ lang, theatre, coals, flights, value, onChange, restricted, campaign }: {
  lang: Lang; theatre: string; coals: Coal[]; flights: OpFlight[]; value: OpMap | undefined; onChange: (m: OpMap) => void; restricted?: boolean;
  /** Campaign and day: the Intel of the earlier days can come in as elements. */
  campaign?: { name: string; day: number };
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
  const [miz, setMiz] = useState<null | { file: string; groups: MizGroup[]; drawings: MEl[]; tick: Record<string, boolean>; cat: Record<string, UnitCat>; draw: boolean; unc: boolean }>(null);
  const [note, setNote] = useState("");
  // Expand (Tommy 19/12): the whole section, tools and list included. Filters of the map: only for the editor's eyes.
  const [big, setBig] = useBig();
  const [show, setShow] = useState<Show>(SHOW_ALL);
  const [vmenu, setVmenu] = useState<"" | "f" | "v">("");
  // Undo / redo (Tommy 19/12): every change goes through commit; typing in a field or dragging counts once.
  const hist = useRef<{ past: OpMap[]; future: OpMap[]; last: number; key: string }>({ past: [], future: [], last: 0, key: "" });
  const commit = (m: OpMap, key = "") => {
    const h = hist.current, now = Date.now();
    if (!(key && key === h.key && now - h.last < 1200)) { h.past.push(map); if (h.past.length > 100) h.past.shift(); }
    h.future = []; h.last = now; h.key = key; onChange(m);
  };
  const undo = () => { const h = hist.current, p = h.past.pop(); if (!p) return; h.future.push(map); h.key = ""; onChange(p); };
  const redo = () => { const h = hist.current, n = h.future.pop(); if (!n) return; h.past.push(map); h.key = ""; onChange(n); };
  const set = (p: Partial<OpMap>) => commit({ ...map, ...p });
  const setEls = (els: MEl[]) => commit({ ...map, els });
  // drawings imported before c0 existed: their colour is kept as the original at the first change (Tommy 19/12)
  const upd = (eid: string, p: Partial<MEl>) => commit({ ...map, els: map.els.map((e) => (e.id === eid ? ({ ...e, ...("color" in p && e.src && !e.c0 && e.color ? { c0: e.color } : {}), ...p } as MEl) : e)) }, `u:${eid}:${Object.keys(p).join()}`);
  const shown = useMemo(() => (seeAs === "all" ? map.els : visibleEls(map.els, seeAs, false)), [map.els, seeAs]);
  // Copy / paste (Ctrl+C / Ctrl+V) of the selected element, also between events.
  const cursor = useRef<LL | null>(null);
  const copy = () => { const e = map.els.find((x) => x.id === sel); if (!e) return; try { localStorage.setItem("527th-intel-clip", JSON.stringify(e)); } catch {} setNote(L.copied); };
  const paste = () => {
    let e: MEl | null = null; try { e = JSON.parse(localStorage.getItem("527th-intel-clip") ?? "null"); } catch {}
    if (!e || !e.t) return;
    const c = { ...e, id: id(), from: undefined, miz: undefined, iref: undefined, ...(restricted ? { vis: "all" as MVis } : {}) } as MEl;
    // pasted where the mouse is on the map (Tommy 20/12); otherwise a little beside the original
    const at = cursor.current, pts = "pts" in c ? c.pts : null;
    const ref: LL = "at" in c ? c.at : pts && pts.length ? [pts.reduce((s, q) => s + q[0], 0) / pts.length, pts.reduce((s, q) => s + q[1], 0) / pts.length] : [0, 0];
    const d: LL = at ? [at[0] - ref[0], at[1] - ref[1]] : [-0.02, 0.02];
    if ("at" in c) c.at = [c.at[0] + d[0], c.at[1] + d[1]]; else if (pts) (c as { pts: LL[] }).pts = pts.map((q) => [q[0] + d[0], q[1] + d[1]] as LL);
    if (c.t === "target") c.el = nextTarget(map.els, c.group);
    setEls([...map.els, c]); setSel(c.id);
  };
  const keys = useRef({ undo, redo, copy, paste, on: map.on });
  keys.current = { undo, redo, copy, paste, on: map.on };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (!keys.current.on || !(e.ctrlKey || e.metaKey) || (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable))) return;
      const c = e.key.toLowerCase();
      if (c === "z" && !e.shiftKey) { e.preventDefault(); keys.current.undo(); }
      else if (c === "y" || (c === "z" && e.shiftKey)) { e.preventDefault(); keys.current.redo(); }
      else if (c === "c") { if (window.getSelection()?.toString()) return; keys.current.copy(); }
      else if (c === "v") { e.preventDefault(); keys.current.paste(); }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);
  if (!T) return <><Use L={L} on={map.on} set={(on) => set({ on })} /><p className="meta">{L.noT}</p></>;

  const groups = [...new Set(map.els.filter((e): e is Target => e.t === "target").map((e) => e.group))];
  // Faction of new units: ours = the coalition the new elements are for (or the first), theirs = the other one.
  const ours: Coal = newVis !== "all" ? newVis : coals[0] ?? "blue", theirs: Coal = ours === "blue" ? "red" : "blue";
  const make = (t: MEl["t"], at: LL, sub?: string, hit?: { id?: string; ap?: string }): MEl | null => {
    const b = { id: id(), vis: restricted ? ("all" as MVis) : newVis };
    switch (t) {
      case "target": { const g = group || groups[groups.length - 1] || nextGroup(map.els); return { ...b, t, at, group: g, el: nextTarget(map.els, g) }; }
      case "point": return { ...b, t, at, kind: (sub ?? "pt") as PointKind };
      case "hold": return { ...b, t, at, inbound: 90, side: "R", leg: "1 min", name: "HOLD" };
      case "bull": return { ...b, t, at, step: 20, n: 3 };
      case "note": { const link = hit?.id ? hit.id : hit?.ap ? `ap:${hit.ap}` : undefined; return { ...b, t, at, text: L.note, off: [30, -50], link }; }
      case "asset": {
        const [k, v] = (sub ?? "air:K").split(":");
        if (k === "ship") return { ...b, t, at, kind: "ship", cls: v as ShipCls, own: ours, callsign: "", hdg: 0 };
        const role = v as AirRole;
        return { ...b, t, at, kind: "air", role, own: ours, callsign: role === "K" ? "TEXACO 1-1" : role === "AEW" ? "MAGIC 1-1" : "", hdg: 90, ...(role === "K" || role === "AEW" ? { orbit: { side: "R" as const, crs: 90, leg: 20 } } : {}) };
      }
      case "threat": {
        const cat = (sub ?? "sam") as UnitCat, mine = cat === "farp" || cat === "tacp" || cat === "inf";
        return { ...b, t, at, unit: cat === "sam" ? "SA-6 SAM Battery" : "", cat, own: mine ? ours : theirs, state: "active", ...(cat === "farp" ? { name: "FARP" } : cat === "tacp" ? { name: "JTAC" } : {}) };
      }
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
  const ov = overlayFor(T, lay, map, view, show, shown, sel, true, seeAs === "all" ? ours : seeAs);
  const vm = viewMenus({ L: V, view, setView: (v) => set({ view: v }), show, setShow, menu: vmenu, setMenu: setVmenu, fleets: map.els.some((e) => e.t === "asset" && !!e.fleet),
    cats: FCATS.filter((k) => map.els.some((e) => fcatOf(e) === k)), subs: [...new Set(map.els.flatMap((e) => (e.t === "threat" && fcatOf(e) === "ground" ? [catOf(e)] : [])))],
    foot: <p className="mm-note">{L.viewD}</p> });
  const overlay: typeof ov = (px, s, vbw) => ov(px, s, vbw) + (draft.length ? `<path d="M${draft.map((q) => px(q[0], q[1]).join(" ")).join("L")}" fill="none" stroke="#f3b223" stroke-width="1.5" stroke-dasharray="6 4" vector-effect="non-scaling-stroke"/>` + draft.map((q) => { const [x, y] = px(q[0], q[1]); return `<circle cx="${x}" cy="${y}" r="${4 * s}" fill="#f3b223"/>`; }).join("") : "");
  const homes = homesOf(map), alts = altsOf(map), h0 = homes.find((b) => !b.startsWith("el:"));
  const center = map.els.length ? anchorOf(map.els[0]) : h0 && lay ? apAt(T, lay, h0) : null;
  const ac = (on: boolean) => `chip${on ? " on" : ""}`;
  const pick = (t: MEl["t"], sub?: string) => { setTool(tool?.t === t && tool.sub === sub ? null : { t, sub }); setDraft([]); setMenu(""); };
  const hint = tool ? (() => { const sh = shapeOf(tool); return sh === "rect" || sh === "track" ? L.click2 : sh && sh !== "circle" && sh !== "ellipse" ? L.clickMore.replace("{n}", String(draft.length)) : L.clickPlace; })() : "";
  const doImport = async (f: File) => {
    if (f.name.toLowerCase().endsWith(".miz")) {
      try {
        const r = await readMiz(T, f), done = new Set(map.els.flatMap((e) => (e.from === "miz" && e.miz ? [e.miz] : [])));
        if (!r.groups.length && !r.drawings.length) { setImp(L.impNone); return; }
        setMiz({ file: f.name, groups: r.groups, drawings: r.drawings, draw: r.drawings.length > 0, unc: false, cat: {}, tick: Object.fromEntries(r.groups.map((g) => [g.key, done.has(g.name) || tickedByDefault(g)])) });
      } catch { setImp(L.impErr); }
      return;
    }
    try { const got = (await importFile(T, f)).map((e) => (restricted ? { ...e, vis: "all" as MVis } : e)); setImp(got.length ? L.impOk.replace("{n}", String(got.length)).replace("{f}", f.name) : L.impNone); if (got.length) setEls([...map.els, ...got]); }
    catch { setImp(L.impErr); }
  };
  const doMiz = () => {
    if (!miz) return;
    const done = new Set(map.els.flatMap((e) => (e.from === "miz" && e.miz ? [e.miz] : [])));
    const pick = miz.groups.filter((g) => miz.tick[g.key]);
    const re = realign(map.els, pick.filter((g) => done.has(g.name)));
    const vis = restricted ? ("all" as MVis) : newVis;
    const fresh = pick.filter((g) => !done.has(g.name)).flatMap((g) => groupEls(g, { file: miz.file, vis, viewer: ours, unconfirmed: miz.unc, cat: miz.cat[g.key] }));
    const draw = miz.draw ? miz.drawings.map((e) => (restricted ? { ...e, vis: "all" as MVis } : e)) : [];
    const fleets = [...new Set(fresh.flatMap((e) => (e.t === "asset" && e.fleet ? [e.fleet] : [])))].map((fid) => ({ id: fid, code: undefined }));
    commit({ ...map, els: [...re.els, ...fresh, ...draw], fleets: [...(map.fleets ?? []), ...fleets] });
    setImp([fresh.length + draw.length ? L.impOk.replace("{n}", String(fresh.length + draw.length)).replace("{f}", miz.file) : "", re.n ? L.realigned.replace("{n}", String(re.n)) : ""].filter(Boolean).join(" "));
    setMiz(null);
  };
  const importPrev = async () => {
    if (!campaign?.name) return;
    try {
      const j = await fetch(`/api/zone/intel?campaign=${encodeURIComponent(campaign.name)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)) as { intel?: (Intel & { id: string })[] } | null;
      const have = new Set(map.els.flatMap((e) => (e.iref ? [e.iref] : [])));
      const got = (j?.intel ?? []).filter((x) => x.day != null && x.day < campaign.day && !have.has(x.id)).map((x) => fromIntel(x, coals.length > 1)).filter((e): e is MEl => !!e).map((e) => (restricted ? { ...e, vis: "all" as MVis } : e));
      setImp(got.length ? L.prevOk.replace("{n}", String(got.length)) : L.prevNone);
      if (got.length) setEls([...map.els, ...got]);
    } catch { setImp(L.impErr); }
  };
  const apList = lay?.ap.map((a) => a[0]).sort() ?? [];
  const shipList = map.els.filter((e): e is Asset => e.t === "asset" && isShip(e));
  const title = (e: MEl) => e.t === "target" ? `${e.group}${e.el}${e.name ? ` · ${e.name}` : ""}` : e.t === "threat" ? unitName(e) : e.t === "asset" ? (e.name || e.callsign || e.type || (isShip(e) ? clsOf(e) : roleOf(e))) : e.t === "note" ? e.text.split("\n")[0] : e.t === "airway" ? e.des : e.name || (e.t === "area" && e.preset ? L.pre[e.preset] : e.t === "line" ? L.styles[e.style] : L[e.t as "hold"]);

  return (
    <div className="ieditor" data-guide="wiz-intel/use">
      {miz && <MizDialog miz={miz} setMiz={setMiz} L={L} V={V} done={new Set(map.els.flatMap((e) => (e.from === "miz" && e.miz ? [e.miz] : [])))} go={doMiz} />}
      <Use L={L} on={map.on} set={(on) => set({ on, view: map.view ?? DEFAULT_VIEW })} />
      {map.on && big && <div className="ibigveil" onClick={() => setBig(false)} />}
      {map.on && <div className={`ie-body${big ? " ibig" : ""}`}>
        {big && <div className="ibig-top"><b>Intel</b><button type="button" className="btn s o" onClick={() => setBig(false)}>✕ {V.small}</button></div>}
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
          <Drop on={menu === "s"} open={() => setMenu(menu === "s" ? "" : "s")} label={`✈ ${L.air}`} active={tool?.t === "asset" && !!tool.sub?.startsWith("air")}>{AIR_ROLES.map((k) => <button type="button" key={k} onClick={() => pick("asset", `air:${k}`)}>{L.roles[k]}</button>)}</Drop>
          <Drop on={menu === "n"} open={() => setMenu(menu === "n" ? "" : "n")} label={`⛴ ${L.ship}`} active={tool?.t === "asset" && !!tool.sub?.startsWith("ship")}>{SHIP_CLS.map((k) => <button type="button" key={k} onClick={() => pick("asset", `ship:${k}`)}>{L.cls[k]}</button>)}</Drop>
          <Drop on={menu === "g"} open={() => setMenu(menu === "g" ? "" : "g")} label={`◇ ${L.ground}`} active={tool?.t === "threat" && !["farp", "tacp", "inf"].includes(tool.sub ?? "")}>{UNIT_CATS.filter((k) => k !== "farp" && k !== "tacp").map((k) => <button type="button" key={k} onClick={() => pick("threat", k)}>{V.cat[k]}</button>)}</Drop>
          <Drop on={menu === "f"} open={() => setMenu(menu === "f" ? "" : "f")} label={`Ⓗ ${L.farp}`} active={tool?.t === "threat" && ["farp", "tacp", "inf"].includes(tool.sub ?? "")}>{(["farp", "tacp", "inf"] as const).map((k) => <button type="button" key={k} onClick={() => pick("threat", k)}>{L.farpK[k]}</button>)}</Drop>
          <button type="button" className={ac(tool?.t === "airway")} onClick={() => pick("airway")}>⇢ {L.airway}</button>
          <DropPick lang={lang} inline className="ie-imp" label={L.imp} accept=".miz,.kmz,.kml" onFiles={(fs) => doImport(fs[0])} />
          {campaign?.name && campaign.day > 1 && <button type="button" className="chip" onClick={importPrev}>⤓ {L.prevImp}</button>}
          <span className="seg ie-undo"><button type="button" className="chip" title={L.undo} aria-label={L.undo} disabled={!hist.current.past.length} onClick={undo}>↶</button><button type="button" className="chip" title={L.redo} aria-label={L.redo} disabled={!hist.current.future.length} onClick={redo}>↷</button></span>
          {note && <span className="meta">{note}</span>}
          {!big && <button type="button" className="chip ie-big" onClick={() => setBig(true)}>⛶ {V.big}</button>}
        </div>
        {(pvp || imp) && <div className="ie-bar" data-guide="wiz-intel/pvp">
          {pvp && <><span className="lbl">{L.newFor}</span><span className="seg">{(["blue", "red", "all"] as MVis[]).map((v) => <button type="button" key={v} className={`${ac(newVis === v)} c-${v}`} onClick={() => setNewVis(v)}>{V.side[v]}</button>)}</span>
            <span className="lbl" style={{ marginLeft: 14 }}>{L.seeAs}</span><span className="seg">{(["all", "blue", "red"] as const).map((v) => <button type="button" key={v} className={ac(seeAs === v)} onClick={() => setSeeAs(v)}>{v === "all" ? L.all : V.side[v]}</button>)}</span></>}
          {imp && <span className="meta">{imp}</span>}
        </div>}
        <p className="meta">{L.impD}</p>
        <div className="evi-grid" data-guide="wiz-intel/edit">
          <div>
            <IntelMap theatre={T} points={[]} selected={sel} onSelect={(x) => { setSel(x); setCtx(null); setNote(""); }} fmt={fmt} lang={lang} overlay={overlay} noLeg hideState noAp tall measure crosshair={!!tool} look={view} expand big={big} onBig={setBig} chips={vm.chips}
              start={center ? { lat: center[0], lon: center[1], w: 3000 } : null} onHit={onHit} onDrag={onDrag}
              onContext={(la, lo, x, y, hit) => setCtx({ x, y, at: [la, lo], hit })} onHover={(p) => { cursor.current = p; }}
              under={<>
                {vm.under}
                {tool && <div className="ie-hint">{hint}{draft.length > 0 && <>{" "}<button type="button" className="btn s" onClick={() => finish(draft)}>{L.done}</button><button type="button" className="btn s o" onClick={() => setDraft(draft.slice(0, -1))}>↶</button></>}<button type="button" className="btn s o" onClick={() => { setTool(null); setDraft([]); }}>{L.cancel}</button></div>}
                {ctx && <div className="ie-ctx" style={{ left: `min(${ctx.x}px, calc(100% - 214px))`, top: `min(${ctx.y}px, calc(100% - 200px))` }} onMouseLeave={() => setCtx(null)}>
                  <p>{formatCoord({ lat: ctx.at[0], lon: ctx.at[1] }, fmt)}</p>
                  {(["target", "point", "hold", "note"] as const).map((k) => <a key={k} onClick={() => { const e = make(k, ctx.hit.id && k !== "note" ? anchorOf(map.els.find((x) => x.id === ctx.hit.id)!) : ctx.at, undefined, ctx.hit); if (e) { setEls([...map.els, e]); setSel(e.id); } setCtx(null); }}>＋ {L.ctx[k]}</a>)}
                  <hr /><a onClick={() => { navigator.clipboard?.writeText(formatCoord({ lat: ctx.at[0], lon: ctx.at[1] }, fmt)).catch(() => {}); setCtx(null); }}>⧉ {L.ctx.copy}</a>
                </div>}
              </>} />
            {sel0 ? <Edit key={sel0.id} e={sel0} L={L} V={V} pvp={pvp} flights={flights} groups={groups} apList={apList} els={map.els} fmt={fmt} upd={(p) => upd(sel0.id, p)}
              fleets={map.fleets ?? []} setFleet={(fid, p) => { const old = (map.fleets ?? []).find((f) => f.id === fid) ?? { id: fid }; const nf = { ...old, ...p }; commit({ ...map, fleets: [...(map.fleets ?? []).filter((f) => f.id !== fid), { id: fid, code: nf.code || undefined, name: nf.name || undefined }] }, `f:${fid}:${Object.keys(p).join()}`); }}
              del={() => { setEls(map.els.filter((x) => x.id !== sel0.id && !(x.t === "note" && x.link === sel0.id))); setSel(null); }}
              dup={() => { const c = { ...sel0, id: id() } as MEl; if ("at" in c) c.at = [c.at[0] - 0.02, c.at[1] + 0.02]; if (c.t === "target") c.el = nextTarget(map.els, c.group); setEls([...map.els, c]); setSel(c.id); }} />
              : <p className="meta">{map.els.length ? L.dragHint : L.empty}</p>}
          </div>
          <aside className="mm-side">
            <div className="ie-bases">
              {([["homes", L.home, homes], ["alts", L.alt, alts]] as const).map(([k, lab, list]) => <div key={k} className={`ie-base b-${k}`}><span className="lbl">{lab}</span>
                {list.map((b) => <span key={b} className="ie-bchip">{b.startsWith("el:") ? `⛴ ${(() => { const x = shipList.find((q) => q.id === b.slice(3)); return x ? title(x) : "—"; })()}` : lay?.af[b]?.icao || b}<button type="button" aria-label={L.del} onClick={() => set({ [k]: list.filter((x) => x !== b), home: undefined, alt: undefined })}>×</button></span>)}
                <select value="" onChange={(e) => e.target.value && set({ [k]: [...list, e.target.value], home: undefined, alt: undefined })}><option value="">{L.addBase}</option>
                  {shipList.length > 0 && <optgroup label={L.ships}>{shipList.filter((x) => !list.includes(`el:${x.id}`)).map((x) => <option key={x.id} value={`el:${x.id}`}>⛴ {title(x)}</option>)}</optgroup>}
                  <optgroup label={L.airfields}>{apList.filter((a) => !list.includes(a)).map((a) => <option key={a} value={a}>{lay?.af[a]?.icao ? `${lay.af[a].icao} · ` : ""}{a}</option>)}</optgroup></select></div>)}
            </div>
            <label className="ie-grp">{L.group} <select value={group} onChange={(e) => setGroup(e.target.value)}><option value="">{groups.length ? groups[groups.length - 1] : nextGroup(map.els)}</option>{groups.map((g) => <option key={g}>{g}</option>)}<option value={nextGroup(map.els)}>{L.newGroup}: {nextGroup(map.els)}</option></select></label>
            {(["ed", "miz", "intel"] as Origin[]).map((o) => {
              const inO = shown.filter((e) => (e.from ?? "ed") === o); if (!inO.length) return null;
              const off = map.off?.includes(o), many = new Set(shown.map((e) => e.from ?? "ed")).size > 1 || o !== "ed";
              const body = (["target", "threat", "asset", "bull", "point", "hold", "line", "area", "airway", "note"] as MEl["t"][]).map((t) => {
              const list = inO.filter((e) => e.t === t); if (!list.length) return null; const fk = `${o}:${t}`, open = !fold[fk];
              return <div className="mm-fold" key={t}><p className="mm-ft" onClick={() => setFold({ ...fold, [fk]: open })}><span>{open ? "▾" : "▸"}</span>{V.t[t]}<small>{list.length}</small></p>
                {open && <ul>{list.map((e) => <li key={e.id} className={`${sel === e.id ? "on" : ""}${e.hid ? " off" : ""}`} onClick={() => setSel(e.id)}><i className="dot" style={{ background: e.color || elColor(e) }} /><span><b>{title(e)}</b>{pvp && <small>{V.side[e.vis]}{e.src ? ` · 📄 ${e.src}` : ""}</small>}</span>
                  <Eye off={!!e.hid} label={e.hid ? L.show : L.hideSec} onClick={() => upd(e.id, { hid: e.hid ? undefined : true })} />
                  <button type="button" className="x" aria-label={L.del} onClick={(ev) => { ev.stopPropagation(); setEls(map.els.filter((x) => x.id !== e.id)); if (sel === e.id) setSel(null); }}>×</button></li>)}</ul>}</div>;
              });
              if (!many) return <div key={o}>{body}</div>;
              return <div key={o} className={`ie-orig${off ? " off" : ""}`}>
                <p className="ie-oh"><b>{L.origins[o]}</b><small>{inO.length}</small>{off && <em>{L.hidden}</em>}
                  <span className="wrow"><button type="button" className="btn s o" onClick={() => set({ off: off ? (map.off ?? []).filter((x) => x !== o) : [...(map.off ?? []), o] })}>{off ? L.show : L.hideSec}</button>
                    <button type="button" className="btn s o danger" onClick={() => { if (window.confirm(L.delAllQ.replace("{s}", L.origins[o]))) { setEls(map.els.filter((e) => (e.from ?? "ed") !== o)); setSel(null); } }}>{L.delAll}</button></span></p>
                {body}</div>;
            })}
          </aside>
        </div>
      </div>}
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
function Edit({ e, L, V, pvp, flights, groups, apList, els, fmt, upd, del, dup, fleets, setFleet }: {
  e: MEl; L: (typeof TX)["it"]; V: (typeof MAP_TX)["it"]; pvp: boolean; flights: OpFlight[]; groups: string[]; apList: string[]; els: MEl[]; fmt: import("@/lib/coords").CoordFormat;
  upd: (p: Partial<MEl>) => void; del: () => void; dup: () => void; fleets: { id: string; code?: string; name?: string }[]; setFleet: (id: string, p: { code?: string; name?: string }) => void;
}) {
  const txt = (label: string, v: string | undefined, f: (s: string) => void, w?: number) => <label>{label}<input value={v ?? ""} style={w ? { width: w } : undefined} onChange={(x) => f(x.target.value)} /></label>;
  const numf = (label: string, v: number | undefined, f: (n: number | undefined) => void, step = 1) => <label>{label}<input type="number" step={step} value={v ?? ""} style={{ width: 90 }} onChange={(x) => f(x.target.value === "" ? undefined : +x.target.value)} /></label>;
  const th = e.t === "threat" ? threatOf(e.unit) : null;
  const seg = <K extends string>(keys: readonly K[], cur: K | undefined, f: (k: K) => void, lab: (k: K) => string) => <span className="seg">{keys.map((k) => <button type="button" key={k} className={`chip${cur === k ? " on" : ""}`} onClick={() => f(k)}>{lab(k)}</button>)}</span>;
  const unitLike = e.t === "threat" || e.t === "asset";
  const fleetIds = [...new Set([...fleets.map((f) => f.id), ...els.flatMap((x) => (x.t === "asset" && x.fleet ? [x.fleet] : []))])];
  const fleetName = (fid: string) => { const f = fleets.find((x) => x.id === fid); return f?.code || fleetCode(els.filter((x): x is Asset => x.t === "asset" && x.fleet === fid).map((x) => clsOf(x) || undefined)); };
  const linked = e.t === "note" && e.link ? (e.link.startsWith("ap:") ? e.link.slice(3) : (() => { const x = els.find((y) => y.id === e.link); return x ? ("name" in x && x.name) || (x.t === "target" ? `${x.group}${x.el}` : x.t === "asset" ? x.callsign : V.t[x.t]) : ""; })()) : "";
  return (
    <div className="ie-edit">
      <header><b>{V.t[e.t]}</b>{"at" in e && <span className="coord">{formatCoord({ lat: e.at[0], lon: e.at[1] }, fmt)}</span>}{e.src && <small className="meta">📄 {L.src} {e.src}</small>}
        <span className="wrow"><button type="button" className="btn s o" onClick={dup}>{L.dup}</button><button type="button" className="btn s o danger" onClick={del}>{L.del}</button></span></header>
      <div className="ie-grid">
        {e.t === "target" && <><label>{L.group}<select value={e.group} onChange={(x) => upd({ group: x.target.value })}>{[...new Set([...groups, e.group])].map((g) => <option key={g}>{g}</option>)}</select></label>{txt(L.el, e.el, (v) => upd({ el: v.toUpperCase().slice(0, 4) }), 60)}</>}
        {e.t !== "note" && e.t !== "bull" && txt(unitLike ? L.label : L.name, e.name, (v) => upd({ name: v || undefined }))}
        {unitLike && <label>{L.own}{seg(["blue", "red", "neutral"] as const, e.own ?? (e.t === "threat" ? "red" : "blue"), (k) => upd({ own: k }), (k) => L.owns[k])}</label>}
        {e.t === "bull" && txt(L.name, e.name, (v) => upd({ name: v || undefined }))}
        {e.t === "target" && <label className="wide">{L.desc}<input value={e.desc ?? ""} onChange={(x) => upd({ desc: x.target.value || undefined })} /></label>}
        {e.t === "point" && <><label>{L.kind}<select value={e.kind} onChange={(x) => upd({ kind: x.target.value as PointKind })}>{Object.keys(L.pk).map((k) => <option key={k} value={k}>{L.pk[k]}</option>)}</select></label>{txt(L.alt2, e.alt, (v) => upd({ alt: v || undefined }), 90)}</>}
        {e.t === "line" && <><label>{L.style}<select value={e.style} onChange={(x) => upd({ style: x.target.value as LineStyle })}>{Object.keys(L.styles).map((k) => <option key={k} value={k}>{L.styles[k]}</option>)}</select></label>
          {(e.style === "route" || e.style === "corr" || e.style === "corrd") && <label>{L.arrows}<select value={e.arrows ?? 3} onChange={(x) => upd({ arrows: +x.target.value })}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></label>}
          {e.pts.length > 2 && <button type="button" className="btn s o" onClick={() => upd({ pts: e.pts.slice(0, -1) })}>{L.delV}</button>}</>}
        {e.t === "airway" && <>{txt(L.des, e.des, (v) => upd({ des: v.toUpperCase() }), 90)}<label>{L.level}<select value={e.level} onChange={(x) => upd({ level: x.target.value as "H" | "L" })}><option value="H">{L.high}</option><option value="L">{L.low}</option></select></label>{txt(L.mea, e.mea, (v) => upd({ mea: v || undefined }), 90)}</>}
        {e.t === "area" && <><label>{L.preset}<select value={e.preset ?? ""} onChange={(x) => { const p = x.target.value as Preset;
            // the style before the first ready-made area is kept, and comes back with "—" (Tommy 19/12)
            const pv = e.preset ? e.pv : { color: e.color, dash: e.dash, fill: e.fill, fo: e.fo };
            upd(p ? { preset: p, pv, color: PRESETS[p as Exclude<Preset, "">].color, dash: undefined, fill: undefined, fo: undefined } : { preset: "", pv: undefined, ...(e.pv ?? {}) }); }}><option value="">—</option>{PRESET_LIST.map((k) => <option key={k} value={k}>{L.pre[k]}</option>)}</select></label>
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
        {e.t === "asset" && !isShip(e) && <><label>{L.role}<select value={roleOf(e)} onChange={(x) => upd({ kind: "air", role: x.target.value as AirRole })}>{AIR_ROLES.map((k) => <option key={k} value={k}>{L.roles[k]}</option>)}</select></label>
          {txt(L.callsign, e.callsign, (v) => upd({ callsign: v }))}{txt(L.acType, e.type, (v) => upd({ type: v || undefined }))}{txt(L.freq, e.freq, (v) => upd({ freq: v || undefined }), 100)}{txt(L.chan, e.chan, (v) => upd({ chan: v || undefined }), 110)}
          {txt(L.tacan, e.tacan, (v) => upd({ tacan: v || undefined }), 70)}{txt(L.alt2, e.alt, (v) => upd({ alt: v || undefined }), 90)}{numf(L.hdg, e.hdg, (v) => upd({ hdg: v }), 10)}{txt(L.info, e.info, (v) => upd({ info: v || undefined }))}
          <label className="ie-ck"><input type="checkbox" checked={!!e.orbit} onChange={(x) => upd({ orbit: x.target.checked ? { side: "R", crs: e.hdg ?? 90, leg: 20 } : undefined })} /> {L.orbit}</label>
          {e.orbit && <><label>{L.orbitSide}{seg(["R", "L"] as const, e.orbit.side, (k) => upd({ orbit: { ...e.orbit!, side: k } }), (k) => (k === "R" ? L.right : L.left))}</label>
            {numf(L.orbitCrs, e.orbit.crs, (v) => upd({ orbit: { ...e.orbit!, crs: ((v ?? 0) % 360 + 360) % 360 } }), 5)}{numf(L.orbitLeg, e.orbit.leg ?? 20, (v) => upd({ orbit: { ...e.orbit!, leg: v } }), 1)}</>}</>}
        {e.t === "asset" && isShip(e) && <><label>{L.kind}<select value={clsOf(e) || ""} onChange={(x) => upd({ kind: "ship", cls: (x.target.value || undefined) as ShipCls | undefined })}><option value="">—</option>{SHIP_CLS.map((k) => <option key={k} value={k}>{L.cls[k]}</option>)}</select></label>
          {txt(L.callsign, e.callsign, (v) => upd({ callsign: v }))}{txt(L.shipType, e.type, (v) => upd({ type: v || undefined }))}{numf(L.crs, e.hdg, (v) => upd({ hdg: v }), 5)}{txt(L.spd, e.spd, (v) => upd({ spd: v || undefined }), 80)}
          {txt(L.freq, e.freq, (v) => upd({ freq: v || undefined }), 100)}{txt(L.chan, e.chan, (v) => upd({ chan: v || undefined }), 110)}
          {CARRIER.includes(clsOf(e) as ShipCls) && <>{txt(L.tacan, e.tacan, (v) => upd({ tacan: v || undefined }), 70)}{txt(L.icls, e.icls, (v) => upd({ icls: v || undefined }), 60)}{txt(L.link4, e.link4, (v) => upd({ link4: v || undefined }), 90)}{numf(L.brc, e.brc, (v) => upd({ brc: v }), 5)}</>}
          {txt(L.info, e.info, (v) => upd({ info: v || undefined }))}
          <label>{L.fleet}<select value={e.fleet ?? ""} onChange={(x) => upd({ fleet: x.target.value === "+" ? "f" + Math.random().toString(36).slice(2, 8) : x.target.value || undefined })}><option value="">{L.noFleet}</option>{fleetIds.map((f) => <option key={f} value={f}>{fleetName(f)} · {els.filter((x) => x.t === "asset" && x.fleet === f).length}</option>)}<option value="+">{L.newFleet}</option></select></label>
          {e.fleet && txt(L.fleetCode, fleets.find((f) => f.id === e.fleet)?.code ?? "", (v) => setFleet(e.fleet!, { code: v.toUpperCase().slice(0, 6) }), 80)}
          {e.fleet && txt(L.fleetName, fleets.find((f) => f.id === e.fleet)?.name ?? "", (v) => setFleet(e.fleet!, { name: v.slice(0, 30) }), 180)}</>}
        {e.t === "asset" && <label>{L.state}<select value={e.state ?? "active"} onChange={(x) => upd({ state: x.target.value === "active" ? undefined : (x.target.value as "unconfirmed") })}>{Object.keys(L.states).map((k) => <option key={k} value={k}>{L.states[k]}</option>)}</select></label>}
        {e.t === "threat" && (() => {
          const cat = catOf(e, (u) => threatOf(u)?.[4] === "aaa"), ring = RING_CATS.includes(cat);
          const ringTypes = [...new Set((e.units ?? []).map((u) => u.type).filter((t) => threatOf(t)))].sort((a, b) => threatOf(b)![2] - threatOf(a)![2]);
          return <>
            <label>{L.showAs}<select value={cat} onChange={(x) => upd({ cat: x.target.value as UnitCat })}>{UNIT_CATS.map((k) => <option key={k} value={k}>{V.cat[k]}</option>)}</select></label>
            {ring && !(e.units?.length) && <label className="wide">{L.unit}<select value={e.unit} onChange={(x) => upd({ unit: x.target.value })}><option value="">—</option>{THREATS.map((t) => <option key={t[1]} value={t[1]}>{t[0]} · {t[1]} · {nm(t[2])} NM</option>)}</select></label>}
            {ring && ringTypes.length > 0 && <label className="wide">{L.unit}<select value={e.unit} onChange={(x) => upd({ unit: x.target.value })}>{ringTypes.map((t) => <option key={t} value={t}>{UNIT_LABEL[t] || t} · {nm(threatOf(t)![2])} NM</option>)}</select></label>}
            {ring && <p className="meta">{L.ring}: <b>{th ? `${Math.round(th[2] / 100) / 10} km · ${nm(th[2])} NM` : "—"}</b> {L.fromDcs}{th?.[3] ? ` · ${V.acq} ${nm(th[3])} NM` : ""}</p>}
            {ring && numf(L.manual, e.r, (v) => upd({ r: v }), 0.5)}
            {ring && ringTypes.length > 1 && <div className="wide ie-rings"><span className="lbl">{L.rings}</span>{ringTypes.filter((t) => t !== e.unit).map((t) => <label key={t} className="ie-ck"><input type="checkbox" checked={!!e.rings?.includes(t)} onChange={(x) => upd({ rings: x.target.checked ? [...(e.rings ?? []), t] : (e.rings ?? []).filter((r) => r !== t) })} /> {UNIT_LABEL[t] || t} · {nm(threatOf(t)![2])} NM</label>)}</div>}
            <label>{L.state}<select value={e.state ?? "active"} onChange={(x) => upd({ state: x.target.value as "active" })}>{Object.keys(L.states).map((k) => <option key={k} value={k}>{L.states[k]}</option>)}</select></label>
            {ring && !!th?.[3] && <label className="ie-ck"><input type="checkbox" checked={!!e.acq} onChange={(x) => upd({ acq: x.target.checked })} /> {L.acq}</label>}
            {e.miz && <label className="ie-ck"><input type="checkbox" checked={!!e.showName} onChange={(x) => upd({ showName: x.target.checked || undefined })} /> {L.showName} <b>{e.miz}</b></label>}
            {!!e.units?.length && <div className="wide"><UnitInfo e={{ ...e, r: undefined, showName: false }} L={V} /></div>}
          </>;
        })()}
        {unitLike && <label className="ie-ck"><input type="checkbox" checked={!!e.approx} onChange={(x) => upd({ approx: x.target.checked || undefined })} /> {L.approx}</label>}
        {pvp && <label>{L.vis}<span className="seg">{(["blue", "red", "all"] as MVis[]).map((v) => <button type="button" key={v} className={`chip c-${v}${e.vis === v ? " on" : ""}`} onClick={() => upd({ vis: v })}>{V.side[v]}</button>)}</span></label>}
        {flights.length > 0 && <label>{L.flight}<select value={e.flight ?? ""} onChange={(x) => upd({ flight: x.target.value || undefined })}><option value="">{L.noFlight}</option>{flights.map((f) => <option key={f.id} value={f.id}>{f.name} {f.number} · {f.aircraft}</option>)}</select></label>}
        <label className="wide">{L.color}<span className="swatches">{(() => { const c0 = e.c0 ?? (e.src ? e.color : undefined); return c0 && !SWATCHES.includes(c0) ? [...SWATCHES, c0] : SWATCHES; })().map((c) => <button type="button" key={c} aria-label={c} title={c === (e.c0 ?? (e.src ? e.color : "")) ? L.c0 : undefined} className={e.color === c ? "on" : ""} style={{ background: c }} onClick={() => upd({ color: c })} />)}<button type="button" className={!e.color ? "on auto" : "auto"} onClick={() => upd({ color: undefined })}>A</button></span></label>
        <label className="mm-sl">{L.w}<input type="range" min={50} max={400} value={Math.round((e.w ?? 1) * 100)} onChange={(x) => upd({ w: +x.target.value / 100 })} /></label>
        <label className="mm-sl">{L.op}<input type="range" min={20} max={100} value={Math.round((e.op ?? 1) * 100)} onChange={(x) => upd({ op: +x.target.value / 100 })} /></label>
        {e.t !== "note" && <label className="mm-sl">{L.bo}<input type="range" min={0} max={100} value={Math.round((e.bo ?? 1) * 100)} onChange={(x) => upd({ bo: +x.target.value / 100 })} /></label>}
        {(unitLike || e.t === "area") && <label className="mm-sl">{L.co}<input type="range" min={0} max={100} value={Math.round((e.co ?? (e.t === "area" ? e.fo ?? 0.1 : 0.28)) * 100)} onChange={(x) => upd({ co: +x.target.value / 100 })} /></label>}
        {unitLike && <label className="mm-sl">{L.sz}<input type="range" min={50} max={200} value={Math.round((e.sz ?? 1) * 100)} onChange={(x) => upd({ sz: +x.target.value / 100 })} /> <b>{Math.round((e.sz ?? 1) * 100)}%</b></label>}
        {(unitLike || e.t === "area" || e.t === "line") && <div className="wide ie-hide"><span className="lbl">{L.hide}</span>{(["b", "c", "t"] as Hide[]).filter((h) => h !== "c" || e.t !== "line").map((h) => <label key={h} className="ie-ck"><input type="checkbox" checked={!!e.hide?.includes(h)} onChange={(x) => upd({ hide: x.target.checked ? [...(e.hide ?? []), h] : (e.hide ?? []).filter((y) => y !== h) })} /> {L.hides[h]}</label>)}</div>}
      </div>
    </div>
  );
}

/** The groups of a .miz to import (Tommy 19/12): one row per group, ticked by default air defence, ships,
 *  tankers and AWACS; late-activation and hidden groups unticked; the category can be changed. */
function MizDialog({ miz, setMiz, L, V, done, go }: {
  miz: { file: string; groups: MizGroup[]; drawings: MEl[]; tick: Record<string, boolean>; cat: Record<string, UnitCat>; draw: boolean; unc: boolean };
  setMiz: (m: typeof miz | null) => void; L: (typeof TX)["it"]; V: (typeof MAP_TX)["it"]; done: Set<string>; go: () => void;
}) {
  const n = miz.groups.filter((g) => miz.tick[g.key]).length + (miz.draw ? miz.drawings.length : 0);
  const kinds = ["ground", "ship", "air"] as const;
  return <div className="opmodal" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setMiz(null); }}>
    <div className="opmodal-box ie-miz">
      <h3>{L.mizT} · <small>{miz.file}</small></h3>
      <p className="meta">{L.mizD}</p>
      {miz.drawings.length > 0 && <label className="ie-ck"><input type="checkbox" checked={miz.draw} onChange={(e) => setMiz({ ...miz, draw: e.target.checked })} /> {L.drawings} <small>({miz.drawings.length})</small></label>}
      <label className="ie-ck"><input type="checkbox" checked={miz.unc} onChange={(e) => setMiz({ ...miz, unc: e.target.checked })} /> {L.unc}</label>
      <div className="ie-mizlist">
        {kinds.map((k) => { const list = miz.groups.filter((g) => g.kind === k); if (!list.length) return null;
          return <div key={k}><p className="mm-ddh">{L.kinds[k]} <small>{list.length}</small></p>
            <table><thead><tr><th /><th>{L.colG}</th><th>{L.colC}</th><th>{L.colN}</th><th>{L.showAs}</th></tr></thead><tbody>
              {list.map((g) => <tr key={g.key} className={miz.tick[g.key] ? "" : "off"}>
                <td><input type="checkbox" checked={!!miz.tick[g.key]} onChange={(e) => setMiz({ ...miz, tick: { ...miz.tick, [g.key]: e.target.checked } })} /></td>
                <td><b>{g.name}</b>{(g.late || g.hidden || done.has(g.name)) && <small className="meta"> · {[g.late && L.late, g.hidden && L.hid, done.has(g.name) && L.already].filter(Boolean).join(" · ")}</small>}</td>
                <td><span className={`vis v-${g.own === "neutral" ? "all" : g.own}`}>{L.owns[g.own]}</span></td>
                <td>{g.units.reduce((t, u) => t + u.n, 0)}</td>
                <td>{g.kind === "ground" ? <select value={miz.cat[g.key] ?? g.cat} onChange={(e) => setMiz({ ...miz, cat: { ...miz.cat, [g.key]: e.target.value as UnitCat } })}>{UNIT_CATS.map((c) => <option key={c} value={c}>{V.cat[c]}</option>)}</select>
                  : g.kind === "ship" ? (g.ships ?? []).map((x) => x.cls).join(", ") : L.roles[g.role ?? "K"]}</td>
              </tr>)}</tbody></table></div>; })}
      </div>
      <div className="wrow"><button type="button" className="btn" disabled={!n} onClick={go}>{L.impN.replace("{n}", String(n))}</button><button type="button" className="btn o" onClick={() => setMiz(null)}>{L.cancel}</button></div>
    </div>
  </div>;
}
