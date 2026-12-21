"use client";
// Landing Board · Atterraggi (Tommy 8/12/2026, previews atterraggi-board-v1 1–16): the round
// with the points (5 → 1, GA, D), the board, and the landing detail: the runway seen from
// above with its touchdown zone and aiming point, the vertical profile with the glideslope
// dots, the lateral alignment with ILS/VOR/TACAN dots coming out of the station, drift,
// pitch and AoA, the approach point by point. Lines only, a white dot on the aircraft.
import { shortPilot } from "@/lib/greenie";
import { useMemo, useState } from "react";
import { StatsNote } from "./StatsNote";
import { filterLog, landingAvg, ord, topLandings, type FlightLog, type Filter, type LogLanding } from "@/lib/flight-log";
import { gradeLanding, zonesOf, windows, approachRef, dotsAt, finalLeg, finalAoa, runwayOf, tdzOf, type RunwayLanding, type Item, type ItemKey } from "@/lib/landing";
import { ProfileView, LateralView, DriftView, AoaTrace, PitchView, RunwayView } from "./LandingViews";
import { withDefaults, range, num, type Params } from "@/lib/stats-params";
import { WindRose } from "./PassDebrief";
import { Dropdown } from "./Dropdown";
import { FilterBar, nf } from "./FlightStats";
import { Who, withCadets } from "./BoardWho";
import { topRule, topRuleText } from "@/lib/top-rule";
import { CircuitView } from "./Circuit";
import { readCircuit } from "@/lib/circuit";
import { heliApproach, slideDir, slideLevel, type HeliLanding } from "@/lib/heli";
import { HeliApproach, HeliSpeed, HeliHover, HeliSlide, HeliAttitude, HT } from "./HeliViews";

type L = "it" | "en";
const FT = 3.28084, NM = 1852;
const rad = (d: number) => (d * Math.PI) / 180;
/** SVG coordinates to 0.1 px: Math.tan and co. may differ in the last digit between the server and the browser. */
const q = (n: number) => Math.round(n * 10) / 10;
export const ROUND_COLOR: Record<number, [string, string]> = { 5: ["#0f6b37", "#fff"], 4: ["#4f9a22", "#fff"], 3: ["#c99a1c", "#1a1a1a"], 2: ["#7a4b2a", "#fff"], 1: ["#b3202e", "#fff"] };

const T = {
  it: {
    board: "Atterraggi", lead: "Gli atterraggi su pista dei piloti del 527th, con il voto da 5 a 1 calcolato dal Tacview. Clicca un tondo per il dettaglio.", pilot: "Pilota", avg: "Media", last: "Ultimi", n: "atterraggi", none: "Nessun atterraggio con questi filtri.", login: "Accedi per vedere il dettaglio dell'atterraggio.", legend: "Legenda",
    leadH: "Gli atterraggi in elicottero dei piloti del 527th, su pista, piazzola o campo, con il voto da 5 a 1 calcolato dal Tacview. Clicca un esagono per il dettaglio.", slideL: "scivolata al contatto fuori finestra: la freccia dice da che parte", field: "in un campo (fuori da aeroporti e FARP)", ship: "su una nave", siteW: { field: "campo", ship: "nave" } as Record<string, string>,
    pts: "punti", ga: "riattaccata (GA): non conta nella media", d: "distrutto (0)", star: "perfetto: tutto in finestra", night: "notte", long: "lungo, oltre la touchdown zone", bounce: "rimbalzone (più di 1 m o di 1 s in aria)", form: "atterraggio in formazione", cbar: "barretta = voto del circuito a vista, nel colore dei punti (niente barretta = niente circuito)",
    title: "Dettaglio dell'atterraggio", auto: "Automatico dal Tacview", byHand: "Corretto da", rate: "ft/min", aoa: "AoA al contatto", aoaF: "AoA nel finale (il peggiore)", gTd: "G al contatto (stimati)", aimC: "dal centro dell'aiming point a", zones: { off: "fuori pista", short2: "molto corto", short1: "un po' corto", ok: "ottimale", long1: "un po' lungo", long2: "molto lungo", L: "oltre la TDZ" } as Record<string, string>, pitch: "assetto", drift: "deriva", speed: "velocità al suolo", thr: "dalla soglia", cl: "dall'asse pista", bounces: "rimbalzi",
    win: "finestra", under: "sotto", within: "entro", none2: "nessuno", left: "a sx", right: "a dx", calc: "calcolato", rec: "registrato nel Tacview",
    runway: "Pista · dove hai toccato", runwayN: "Pista {n} (dalla direzione della pista) · dove hai toccato", whole: "pista intera", zoom: "riquadro = zoom (larghezza ×1,5)", contact: "contatto", fromThr: "dalla soglia", toLeft: "a sinistra", toRight: "a destra", noRw: "Pista non ancora rilevata: punto di contatto e asse pista non sono giudicati. Arriveranno con la tabella delle piste di DCS e la posizione degli aiming point.", tdz: "touchdown zone", aim: "aiming point", off: "fuori pista", longL: "oltre = lungo (L)", start: "inizio TDZ · soglia", end: "fine TDZ",
    prof: "Profilo verticale · glideslope", profD: "Glideslope 3°, 1 dot = 0,35° come l'indicatore ILS.", profX: "Espansa: scostamenti dalla glideslope ingranditi ×3, per vedere i dettagli; le quote in piedi qui non valgono.", profR: "Reale: angoli veri, quota in piedi sull'asse a destra.", vReal: "Reale", vExp: "Espansa", latV: "A vista: linee a 25, 50, 100 e 150 m dall'asse pista.", aoaT: "Angolo d'attacco nel finale", aoaD: "La banda è la finestra dell'AoA in avvicinamento del velivolo. Dalla linea tratteggiata (50 ft) comincia la flare: lì l'AoA sale apposta e non conta.", flare: "inizio flare · 50 ft", winB: "finestra", lat: "Allineamento laterale", latD: "I dot partono a raggiera dalla stazione, come sullo strumento: ILS 1,25° per dot (antenna a fine pista). VOR e TACAN 5° per dot, approssimati: dipende da dove sta la stazione.", latNo: "Senza la pista si vede solo lo scostamento dall'asse della corsa a terra.", visual: "A vista",
    drift2: "Deriva al contatto", nose: "muso", track: "traiettoria", pa: "Assetto e angolo d'attacco", horizon: "orizzonte", desc: "discesa", ideal: "AoA ideale", idealNose: "muso ideale", speedTd: "velocità al contatto", rateTd: "rateo al contatto", x4: "angolo ingrandito ×4", x2: "angoli ingranditi ×2",
    table: "L'avvicinamento punto per punto", point: "Punto", gsC: "Glideslope (dot)", locC: "Allineamento (dot)", spd: "Velocità", rateC: "Rateo di discesa (ft/min)", thrP: "Soglia", tdP: "Contatto",
    grade: "Voto", minus: "per", fix: "Correggi il voto", save: "Salva", cancel: "Annulla", close: "Chiudi", restore: "Torna al voto automatico",
    items: { rate: "rateo di discesa", g: "G al contatto (stimati)", aoa: "AoA nel finale", pitch: "assetto", drift: "deriva", point: "punto di contatto", cl: "asse pista", gs: "glideslope nell'ultimo miglio", loc: "allineamento nell'ultimo miglio", bounce: "rimbalzone", slide: "scivolata", att: "rollio e beccheggio", yaw: "prua rispetto alla traiettoria", hov: "quota in hover", hdrift: "deriva in hover", hhdg: "prua in hover", ang: "angolo d'avvicinamento", acc: "velocità che risale" } as Record<ItemKey, string>,
    noHeli: "Per gli elicotteri non si votano punto di contatto, asse pista, dot ILS e circuito.", fromHov: "da hover", noHovK: "senza hover", hovT: "hover", sideT: "scivolata", winUp: "finestra fino a", sideW: "di lato entro", fwdW: "da hover entro", runW: "senza hover entro", hdgT: "prua / traiettoria", hdgH: "prua in hover", rollT: "rollio · beccheggio", appT: "avvicinamento", keep: "costanza ±", maxT: "max", noneT: "nessuno",
    perfect: "Tutto in finestra: voto 5.", perfectH: "Atterraggio perfetto", offH: "Fuori pista", crashH: "Velivolo distrutto", okH: "In finestra", dotW: "dot", onGlide: "in glideslope", centre: "centro", sxS: "sx", dxS: "dx", rwS: "pista", offRw: "Fuori pista: voto 1.", crash: "Velivolo distrutto all'atterraggio.",
  },
  en: {
    board: "Landings", lead: "The 527th pilots' runway landings, graded 5 to 1 from the Tacview. Click a round for the detail.", pilot: "Pilot", avg: "Average", last: "Last", n: "landings", none: "No landings with these filters.", login: "Sign in to see the landing detail.", legend: "Legend",
    leadH: "The 527th pilots' helicopter landings, on a runway, a pad or a field, graded 5 to 1 from the Tacview. Click a hexagon for the detail.", slideL: "slide at the contact out of its window: the arrow shows which way", field: "in a field (away from airports and FARPs)", ship: "on a ship", siteW: { field: "field", ship: "ship" } as Record<string, string>,
    pts: "points", ga: "go-around: doesn't count in the average", d: "destroyed (0)", star: "perfect: everything in its window", night: "night", long: "long, past the touchdown zone", bounce: "big bounce (over 1 m or 1 s in the air)", form: "formation landing", cbar: "bar = visual circuit grade, in the points' colour (no bar = no circuit)",
    title: "Landing detail", auto: "Automatic from the Tacview", byHand: "Corrected by", rate: "ft/min", aoa: "AoA at the contact", aoaF: "AoA on final (the worst)", gTd: "G at the contact (estimated)", aimC: "aiming point centre at", zones: { off: "off the runway", short2: "well short", short1: "a little short", ok: "optimal", long1: "a little long", long2: "well long", L: "past the TDZ" } as Record<string, string>, pitch: "pitch", drift: "drift", speed: "ground speed", thr: "from the threshold", cl: "from the centreline", bounces: "bounces",
    win: "window", under: "under", within: "within", none2: "none", left: "left", right: "right", calc: "calculated", rec: "recorded in the Tacview",
    runway: "Runway · where you touched", runwayN: "Runway {n} (seen from the approach) · where you touched", whole: "whole runway", zoom: "box = zoom (width ×1.5)", contact: "touchdown", fromThr: "from the threshold", toLeft: "left", toRight: "right", noRw: "Runway not surveyed yet: touchdown point and centreline are not judged. They come with DCS's runway table and the aiming point positions.", tdz: "touchdown zone", aim: "aiming point", off: "off the runway", longL: "past it = long (L)", start: "TDZ start · threshold", end: "TDZ end",
    prof: "Vertical profile · glideslope", profD: "3° glidepath, 1 dot = 0.35° as the ILS indicator.", profX: "Expanded: deviations from the glidepath magnified ×3, to see the detail; the heights in feet don't apply here.", profR: "Real: true angles, height in feet on the right.", vReal: "Real", vExp: "Expanded", latV: "Visual: lines at 25, 50, 100 and 150 m from the runway axis.", aoaT: "Angle of attack on final", aoaD: "The band is the aircraft's approach AoA window. From the dashed line (50 ft) the flare starts: the AoA rises on purpose there and doesn't count.", flare: "flare start · 50 ft", winB: "window", lat: "Lateral alignment", latD: "The dots come out of the station, as on the instrument: ILS 1.25° per dot (antenna at the runway end). VOR and TACAN 5° per dot, approximate: it depends on where the station is.", latNo: "Without the runway only the offset from the rollout axis shows.", visual: "Visual",
    drift2: "Drift at the contact", nose: "nose", track: "track", pa: "Pitch and angle of attack", horizon: "horizon", desc: "descent", ideal: "ideal AoA", idealNose: "ideal nose", speedTd: "speed at touchdown", rateTd: "sink rate at touchdown", x4: "angle magnified ×4", x2: "angles magnified ×2",
    table: "The approach point by point", point: "Point", gsC: "Glideslope (dot)", locC: "Lineup (dot)", spd: "Speed", rateC: "Rate ft/min", thrP: "Threshold", tdP: "Contact",
    grade: "Grade", minus: "for", fix: "Correct the grade", save: "Save", cancel: "Cancel", close: "Close", restore: "Back to the automatic grade",
    items: { rate: "rate", g: "G at the contact (estimated)", aoa: "AoA on final", pitch: "pitch", drift: "drift", point: "touchdown point", cl: "centreline", gs: "glideslope in the last mile", loc: "lineup in the last mile", bounce: "big bounce", slide: "slide", att: "roll and pitch", yaw: "heading against the track", hov: "hover height", hdrift: "hover drift", hhdg: "hover heading", ang: "approach angle", acc: "speed going up" } as Record<ItemKey, string>,
    noHeli: "Helicopters are not graded on touchdown point, centreline, ILS dots and circuit.", fromHov: "from a hover", noHovK: "without a hover", hovT: "hover", sideT: "slide", winUp: "window up to", sideW: "sideways within", fwdW: "from a hover within", runW: "without a hover within", hdgT: "heading / track", hdgH: "heading in the hover", rollT: "roll · pitch", appT: "approach", keep: "kept ±", maxT: "max", noneT: "none",
    perfect: "Everything in its window: grade 5.", perfectH: "A perfect landing", offH: "Off the runway", crashH: "Aircraft destroyed", okH: "In its window", dotW: "dot", onGlide: "on glideslope", centre: "centre", sxS: "L", dxS: "R", rwS: "runway", offRw: "Off the runway: grade 1.", crash: "Aircraft destroyed on landing.",
  },
};

type Rd = { pts: number | null; ga?: boolean; crash?: boolean; night?: boolean; star?: boolean; long?: boolean; big?: boolean; /** Circuit grade: the bar under the round (none = no circuit flown). */ cg?: number;
  /** A helicopter landing: a hexagon; sl = the slide's direction (0 forward … 7, clockwise) when out of its window. */ heli?: boolean; sl?: number;
  /** Where (Tommy 11/12, option C): a dashed bar = field, a full blue bar = ship. */ site?: "field" | "ship";
  /** Formation landing (Tommy 19/12): two light-blue dots above the round. */ fm?: unknown };
/** The round: filled with the colour of its points; ★ perfect, ● night, L long, R big bounce. */
export function LRound({ l, onClick, big, title }: { l: Rd | null; onClick?: () => void; big?: boolean; title?: string }) {
  if (!l) return <span className="lrd e" aria-hidden />;
  const crash = l.crash || l.pts === 0;
  const [bg, fg] = l.ga ? ["#5b6170", "#fff"] : crash ? ["#1b1c20", "#ff6b78"] : ROUND_COLOR[Math.max(1, Math.min(5, l.pts ?? 1))];
  return (
    <button type="button" className={`lrd${big ? " big" : ""}${crash ? " d" : ""}`} style={{ background: bg, color: fg }} onClick={onClick} disabled={!onClick} title={title}>
      {l.ga ? "GA" : crash ? "✕" : l.pts}
      {l.star && !l.ga && <span className="m st">★</span>}
      {l.night && <span className="m nd" />}
      {l.long && !l.ga && <span className="m bL">L</span>}
      {l.big && !l.ga && <span className="m bR">R</span>}
      {!!l.fm && <span className="fm" />}
      {l.cg !== undefined && <span className="cb" style={{ background: ROUND_COLOR[Math.max(1, Math.min(5, Math.round(l.cg)))][0] }} />}
    </button>
  );
}

/** Helicopters (Tommy 11/12): a hexagon; the marks in the corners of the square around it, as on
 *  the round: ★ perfect, ● night, R big bounce, and bottom left the slide's direction. */
export function LHex({ l, onClick, big, title }: { l: Rd | null; onClick?: () => void; big?: boolean; title?: string }) {
  if (!l) return <span className="lrd lhx e" aria-hidden><span className="hx" /></span>;
  const crash = l.crash || l.pts === 0;
  const [bg, fg] = l.ga ? ["#5b6170", "#fff"] : crash ? ["#1b1c20", "#ff6b78"] : ROUND_COLOR[Math.max(1, Math.min(5, l.pts ?? 1))];
  return (
    <button type="button" className={`lrd lhx${big ? " big" : ""}${crash ? " d" : ""}`} style={{ color: fg }} onClick={onClick} disabled={!onClick} title={title}>
      <span className="hx" style={{ background: bg }} /><span className="n">{l.ga ? "GA" : crash ? "✕" : l.pts}</span>
      {l.star && !l.ga && <span className="m st">★</span>}
      {l.night && <span className="m nd" />}
      {l.sl !== undefined && !l.ga && <span className="m bL"><SlideArrow d={l.sl} /></span>}
      {l.big && !l.ga && <span className="m bR">R</span>}
      {l.site && <span className={`cb ${l.site === "ship" ? "ss" : "sf"}`} />}
    </button>
  );
}
/** The slide's arrow: white with a black edge, turned 45° per step (0 = up, forward). */
export function SlideArrow({ d }: { d: number }) {
  const p = "M5 9V1.6M1.8 4.6 5 1.4l3.2 3.2";
  return <svg viewBox="0 0 10 10" width="100%" height="100%" style={{ transform: `rotate(${d * 45}deg)`, overflow: "visible" }} aria-hidden><path d={p} fill="none" stroke="#000" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" /><path d={p} fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
/** The round, or the hexagon for a helicopter. */
export const LMark = (p: { l: Rd | null; onClick?: () => void; big?: boolean; title?: string; hex?: boolean }) => (p.hex || p.l?.heli ? <LHex {...p} /> : <LRound {...p} />);

export function LHLegend({ lang }: { lang: L }) {
  const L = T[lang];
  return (
    <div className="gleg">
      {[5, 4, 3, 2, 1].map((p) => <span key={p}><LHex l={{ pts: p }} />{p} {L.pts}</span>)}
      <span><LHex l={{ pts: null, ga: true }} />{L.ga}</span>
      <span><LHex l={{ pts: 0, crash: true }} />{L.d}</span>
      <span><LHex l={{ pts: 5, star: true }} />{L.star}</span>
      <span><LHex l={{ pts: 4, night: true }} />{L.night}</span>
      <span><LHex l={{ pts: 3, sl: 6 }} />{L.slideL}</span>
      <span><LHex l={{ pts: 3, big: true }} />{L.bounce}</span>
      <span><LHex l={{ pts: 4, site: "field" }} />{L.field}</span>
      <span><LHex l={{ pts: 4, site: "ship" }} />{L.ship}</span>
    </div>
  );
}

export function LLegend({ lang }: { lang: L }) {
  const L = T[lang];
  return (
    <div className="gleg">
      {[5, 4, 3, 2, 1].map((p) => <span key={p}><LRound l={{ pts: p }} />{p} {L.pts}</span>)}
      <span><LRound l={{ pts: null, ga: true }} />{L.ga}</span>
      <span><LRound l={{ pts: 0, crash: true }} />{L.d}</span>
      <span><LRound l={{ pts: 5, star: true }} />{L.star}</span>
      <span><LRound l={{ pts: 4, night: true }} />{L.night}</span>
      <span><LRound l={{ pts: 3, long: true }} />{L.long}</span>
      <span><LRound l={{ pts: 3, big: true }} />{L.bounce}</span>
      <span><LRound l={{ pts: 4, fm: true }} />{L.form}</span>
      <span><LRound l={{ pts: 4, cg: 3 }} />{L.cbar}</span>
    </div>
  );
}

type Open = { land: RunwayLanding; ac: string; pilot: string; event: string; /** Mission title (Tommy 19/12). */ mission?: string; sortie: string; end?: string; params: Params; editor: boolean };
export function useLandingDetail(log: FlightLog) {
  const [open, setOpen] = useState<Open | null>(null);
  const [msg, setMsg] = useState("");
  const show = async (x: LogLanding) => {
    setMsg("");
    const ev = log.events[x.e]?.id;
    const sid = x.id.replace(/#ga\d+$/, "");
    const r = await fetch(`/api/zone/stats?event=${encodeURIComponent(ev)}&landing=${encodeURIComponent(sid)}`).catch(() => null);
    const j = r?.ok ? await r.json() : null;
    const s = j?.sortie ?? j?.stats?.sorties?.find((y: { id: string }) => y.id === sid);
    if (s?.land) setOpen({ land: { ...s.land, ...(x.fm ? { form: { with: x.fm.w, c: x.fm.c } } : {}), ...(x.cp ? { cpos: x.cp } : {}) }, ac: x.ac, pilot: log.pilots[x.p]?.name ?? "", event: ev, mission: log.events[x.e]?.title, sortie: sid, end: s.end, params: j.params ?? {}, editor: !!j.editor });
    else setMsg("login");
  };
  return { open, setOpen, show, msg };
}

/** The squadron's landings (public): one row per pilot, average of the last N and the rounds. */
export function LandingBoard({ log, lang, params, only, heli, last }: { log: FlightLog; lang: L; params: Params; only?: string; /** Helicopters only (their own tab); else everything but them. */ heli?: boolean; /** Only the row, no filters: how many marks (La mia Landing Board has its own filters). */ last?: number }) {
  const L = T[lang];
  const [f, setF] = useState<Filter>({});
  const [n0, setN] = useState(Number(params.ldLast ?? 20));
  const n = last || n0;
  const fl = useMemo(() => filterLog(log, f), [log, f]);
  const d = useLandingDetail(log);
  const ls = (fl.landings ?? []).filter((x) => !!x.heli === !!heli);
  const ps = [...new Set(ls.map((x) => x.p))].filter((p) => !only || fl.pilots[p]?.id === only);
  const rows = ps.map((p) => { const mine = ls.filter((x) => x.p === p).sort((a, b) => ord(b) - ord(a)); return { p, mine, avg: landingAvg(mine, n), count: mine.filter((x) => !x.ga).length }; })
    .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));
  const tlr = topRule(withDefaults(params), "tl");
  const tl = useMemo(() => topLandings(log, tlr), [log, tlr.mode, tlr.n, tlr.from, tlr.to, tlr.min]);
  return (
    <div className="stx">
      {!only && <><p className="sub">{heli ? L.leadH : L.lead}</p><StatsNote lang={lang} /></>}
      {!last && <><FilterBar log={log} f={f} setF={setF} lang={lang} />
      <div className="sfilt"><span className="sf"><span className="lab">{L.last}</span><Dropdown label={L.last} value={String(n)} onChange={(v) => setN(Number(v))} items={[5, 10, 20, 30].map((x) => ({ v: String(x), t: `${x} ${L.n}` }))} /></span></div></>}
      {!only && <details className="fold" style={{ margin: "4px 0 10px" }}><summary>{L.legend}</summary><div style={{ marginTop: 10 }}>{heli ? <LHLegend lang={lang} /> : <LLegend lang={lang} />}</div></details>}
      {rows.length ? <div className="swrap"><table className="gboard"><thead><tr><th>{L.pilot}</th><th>{L.avg}</th><th>{L.last} {n} <span className="recent">· {lang === "en" ? "most recent on the left" : "il più recente a sinistra"}</span></th></tr></thead><tbody>
        {withCadets(rows, (r) => !!fl.pilots[r.p]?.cadet, lang, 3, (r) => <tr key={r.p}>
          <Who p={fl.pilots[r.p]} lang={lang}>{(tl[fl.pilots[r.p]?.id ?? ""] ?? []).filter((k) => (k === "Elicotteri") === !!heli).map((k) => <span key={k} className="tophook">TOP LANDING · {k}</span>)}<small>{r.count} {r.count === 1 ? (lang === "en" ? "landing" : "atterraggio") : L.n}</small></Who>
          <td className="num">{r.avg === null ? "–" : nf(r.avg, lang, 2)}</td>
          <td><div className="row lrow">{Array.from({ length: n }, (_, k) => r.mine[k] ?? null).map((x, k) => <LMark key={k} hex={heli} l={x} onClick={x ? () => d.show(x) : undefined} title={x ? `${fl.events[x.e]?.title ?? ""} · ${x.ac}${x.place ? ` · ${x.place}` : ""}${x.fpm !== undefined && !x.ga ? ` · ${Math.abs(x.fpm)} ft/min` : ""}` : undefined} />)}</div></td>
        </tr>)}
      </tbody></table></div> : <p className="meta">{L.none}</p>}
      {!only && <p className="meta tlrule">Top Landing: {topRuleText(tlr, lang, log, "tl")} · {lang === "en" ? `min. ${tlr.min} landings` : `minimo ${tlr.min} atterraggi`}</p>}
      {d.msg === "login" && <p className="meta">{L.login}</p>}
      {d.open && <LandingDetail o={d.open} lang={lang} onClose={() => d.setOpen(null)} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// The detail.

const lev = (items: Item[], k: ItemKey) => items.find((x) => x.k === k)?.level;
const cls = (l?: number) => (l === undefined ? "" : l === 0 ? "ok" : l === 1 ? "w" : "bad");
const f1 = (v: number, lang: L, d = 1) => v.toLocaleString(lang === "en" ? "en-GB" : "it-IT", { maximumFractionDigits: d, minimumFractionDigits: 0 });

export function LandingDetail({ o, lang, onClose }: { o: Open; lang: L; onClose: () => void }) {
  const L = T[lang];
  const P = withDefaults(o.params);
  const [land, setLand] = useState(o.land);
  const g = gradeLanding(land, o.ac, P, o.end);
  const W = windows(o.ac, P);
  const [edit, setEdit] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (pts: number | null) => {
    setBusy(true);
    const r = await fetch("/api/zone/stats", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ act: "landing", event: o.event, id: o.sortie, pts }) });
    setBusy(false);
    if (r.ok) { const d = await r.json().catch(() => ({})); setLand({ ...land, over: d.over ?? undefined }); setEdit(null); }
  };
  const date = new Date(land.at).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " Z";
  const rw = runwayOf(land);
  const fa = finalAoa(land, W.aoa);
  const out = g.items.filter((x) => x.level > 0);
  const summary = g.crash ? L.crash : g.off ? L.offRw : g.star ? L.perfect
    : `${L.grade} ${g.pts}: ${out.map((x) => `−${f1(x.minus, lang)} ${L.minus} ${L.items[x.k]}`).join(", ") || "—"}.`;
  const rate = Math.abs(land.fpm);
  // Helicopters (Tommy 11/12): their own tiles and views.
  const hl = land.hl && W.std.key === "Elicotteri" ? land.hl : undefined;
  return (
    <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="opmodal-box wide pdeb ldeb">
        <div className="phead">{hl ? <LHex big l={{ pts: g.pts, crash: g.crash, night: land.night, star: g.star, big: g.big, sl: slideLevel(hl, P) > 0 ? slideDir(hl.sl) : undefined, site: hl.site }} /> : <LRound big l={{ pts: g.pts, crash: g.crash, night: land.night, star: g.star, long: g.long, big: g.big, cg: readCircuit(land, P, rw)?.grade, fm: land.form }} />}
          <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}><h2 className="disp dtitle" style={{ margin: 0 }}>{L.title}{o.pilot ? ` · ${shortPilot(o.pilot)}` : ""}<span className={`gsrc${g.auto ? "" : " lso"}`}>{g.auto ? L.auto : `${L.byHand} ${land.over?.by ?? ""}`}</span></h2>
            <div className="meta">{o.mission ? <><a className="mlink" href={`/${lang}/operazioni/${encodeURIComponent(o.event)}`}>{o.mission}</a> · </> : ""}{o.ac}{land.form ? ` · ${lang === "en" ? "formation landing with" : "atterraggio in formazione con"} ${land.form.with}` : ""}{hl && !rw && land.place ? ` · ${land.place}` : ""}{hl?.site ? ` · ${L.siteW[hl.site]}` : ""}{hl ? ` · ${hl.kind === "hover" ? L.fromHov : L.noHovK}` : ""}{hl ? "" : rw ? ` · ${rw.ab}, ${lang === "en" ? "runway" : "pista"} ${rw.name}` : land.place ? ` · ${land.place}` : ""} · {land.night ? (lang === "en" ? "night" : "notte") : (lang === "en" ? "day" : "giorno")} · {date}</div></div></div>
        <h3 className="lhead">{g.crash ? L.crashH : g.off ? L.offH : g.star ? L.perfectH : out.map((x) => L.items[x.k]).join(" · ").replace(/^./, (c) => c.toUpperCase()) || L.okH}</h3>
        <p className="meta" style={{ margin: "2px 0 0" }}>{summary}</p>
        {hl ? <HeliTiles land={land} hl={hl} items={g.items} rate={W.rate} P={P} lang={lang} /> : <div className="skp lkp">
          <div><b className={cls(lev(g.items, "rate"))}>{rate}</b><span>{L.rate}</span><small>{L.win} {W.rate[0]}–{W.rate[1]}</small></div>
          <div><b className={cls(lev(g.items, "g"))}>{land.g > 1.001 ? f1(land.g, lang, 2) : "—"}</b><span>{L.gTd}</span><small>{L.within} {f1(range(P, "ldG")[0], lang)} G · {land.gEst ? L.calc : L.rec}</small></div>
          <div><b className={cls(lev(g.items, "aoa"))}>{fa ? `${f1(fa.worst, lang)}°` : land.aoa !== null && land.aoa !== undefined ? `${f1(land.aoa, lang)}°` : "—"}</b><span>{fa ? L.aoaF : L.aoa}</span><small>{W.aoa ? `${L.win} ${f1(W.aoa[0], lang)}–${f1(W.aoa[1], lang)} · ` : ""}{land.aoaRec ? L.rec : L.calc}</small></div>
          <div><b className={cls(lev(g.items, "pitch"))}>{land.pitch !== null && land.pitch !== undefined ? `${f1(land.pitch, lang)}°` : "—"}</b><span>{L.pitch}</span><small>{W.pitch !== undefined ? `${L.under} ${W.pitch}°` : "—"}</small></div>
          <div><b className={cls(lev(g.items, "drift"))}>{land.drift !== null && land.drift !== undefined ? `${f1(Math.abs(land.drift), lang)}°` : "—"}</b><span>{L.drift}{land.drift ? ` ${land.drift < 0 ? L.left : L.right}` : ""}</span><small>{L.within} {range(P, "ldDrift")[0]}°</small></div>
          <div><b>{land.kt ?? "—"} kt</b><span>{L.speed}</span></div>
          <div><b className={cls(lev(g.items, "point"))}>{rw ? `${rw.along.toLocaleString(lang === "en" ? "en-GB" : "it-IT")} m` : "—"}</b><span>{L.thr}</span><small>{rw ? `${L.aimC} ${rw.aim} m · ${g.zone ? L.zones[g.zone] : ""}` : "—"}</small></div>
          <div><b className={cls(lev(g.items, "cl"))}>{rw ? `${Math.round(Math.abs(rw.cross) * FT)} ft ${rw.cross < 0 ? L.left : L.right}` : "—"}</b><span>{L.cl}</span><small>{rw ? `${Math.round((Math.abs(rw.cross) / (rw.wid / 2)) * 100)}%` : "—"}</small></div>
          <div><b className={land.bounce ? "bad" : "ok"}>{land.bounce ? 1 : 0}</b><span>{L.bounces}</span><small>{land.bounce ? `${f1(land.bounce.h, lang)} m · ${f1(land.bounce.s, lang)} s` : L.none2}</small></div>
        </div>}
        {hl ? <><div className="ldd"><HeliApproach land={land} P={P} lang={lang} /><HeliSpeed land={land} P={P} lang={lang} /><HeliHover h={hl} P={P} lang={lang} /><HeliSlide h={hl} P={P} lang={lang} /><HeliAttitude h={hl} pitch={land.pitch} P={P} lang={lang} /></div><p className="meta">{L.noHeli}</p></> : <div className="ldd">
          <div className="pn full"><span className="t">{lang === "en" ? "Grade summary" : "Riepilogo del voto"}</span><GradeTable land={land} g={g} ac={o.ac} P={P} lang={lang} /></div>
          <div className="pn full"><span className="t">{rw ? L.runwayN.replace("{n}", rw.name) : L.runway}</span>{rw ? <RunwayView land={land} rw={rw} P={P} lang={lang} /> : <p className="meta" style={{ margin: "6px 2px" }}>{L.noRw}</p>}</div>
          <ProfileView land={land} win={W.aoa} lang={lang} />
          <LateralView land={land} lang={lang} />
          <DriftView drift={land.drift ?? 0} P={P} lang={lang} />
          <PitchView land={land} ideal={W.aoa ? (W.aoa[0] + W.aoa[1]) / 2 : undefined} lang={lang} />
          <CircuitView land={land} rw={rw} P={P} editor={o.editor} event={o.event} sortie={o.sortie} onFclp={(v) => setLand({ ...land, fclp: v || undefined })} lang={lang} />
          <div className="pn full"><span className="t">{L.aoaT}</span><AoaTrace land={land} win={W.aoa} lang={lang} /></div>
          <div className="pn full"><span className="t">{L.table}</span><ApproachTable land={land} ac={o.ac} P={P} lang={lang} /></div>
        </div>}
        {o.editor && (edit === null
          ? <div className="sacts"><button type="button" className="btn s o" onClick={() => setEdit(g.pts)}>{L.fix}</button>{land.over && <button type="button" className="btn s o" disabled={busy} onClick={() => save(null)}>{L.restore}</button>}<button type="button" className="btn s o" onClick={onClose}>{L.close}</button></div>
          : <div className="sacts"><span className="schips">{[5, 4, 3, 2, 1, 0].map((p) => <button key={p} type="button" className={edit === p ? "on" : ""} onClick={() => setEdit(p)}>{p === 0 ? "D" : p}</button>)}</span><button type="button" className="btn s" disabled={busy} onClick={() => save(edit)}>{L.save}</button><button type="button" className="btn s o" onClick={() => setEdit(null)}>{L.cancel}</button></div>)}
        {!o.editor && <div className="sacts"><button type="button" className="btn s o" onClick={onClose}>{L.close}</button></div>}
      </div>
    </div>
  );
}

/** The numbers of a helicopter landing (preview elicotteri-v1/5-dettaglio). */
function HeliTiles({ land, hl, items, rate, P, lang }: { land: RunwayLanding; hl: HeliLanding; items: Item[]; rate: [number, number]; P: Params; lang: L }) {
  const L = T[lang], K = HT[lang];
  const lv = (v: number, id: string) => { const [a, b] = range(P, id); return v <= a ? 0 : v <= b ? 1 : 2; };
  const [f, r] = hl.sl, run = hl.kind === "run";
  const fwdId = f < 0 ? "hSlBack" : run ? "hRun" : "hSlFwd";
  const ap = heliApproach(land.path ?? [], P);
  const hv = hl.hov, hs = hv?.pts.map((p) => p[1]) ?? [], dd = hv ? Math.max(...hv.pts.map((p) => Math.hypot(p[2], p[3]))) : 0;
  const hovLv = Math.max(lev(items, "hov") ?? 0, lev(items, "hdrift") ?? 0, lev(items, "hhdg") ?? 0);
  return (
    <div className="skp lkp">
      <div><b className={cls(lev(items, "rate"))}>{Math.abs(land.fpm)}</b><span>{L.rate}</span><small>{L.winUp} {rate[1]}</small></div>
      <div><b className={cls(lev(items, "g"))}>{land.g > 1.001 ? f1(land.g, lang, 2) : "—"}</b><span>{L.gTd}</span><small>{L.within} {f1(range(P, "ldG")[0], lang)} G · {land.gEst ? L.calc : L.rec}</small></div>
      <div><b className={cls(lv(Math.abs(r), "hSlLat"))}>{f1(Math.abs(r), lang)} kt {r < 0 ? K.left : K.right}</b><span>{L.sideT}</span><small>{L.sideW} {f1(range(P, "hSlLat")[0], lang)} kt</small></div>
      <div><b className={cls(lv(Math.abs(f), fwdId))}>{f1(Math.abs(f), lang)} kt</b><span>{f < 0 ? K.back : K.fwd}</span><small>{f < 0 ? `${L.within} ${f1(range(P, "hSlBack")[0], lang)} kt` : `${run ? L.runW : L.fwdW} ${f1(range(P, fwdId)[0], lang)} kt`}</small></div>
      {hl.yaw !== undefined ? <div><b className={cls(lev(items, "yaw"))}>{f1(Math.abs(hl.yaw), lang)}°</b><span>{L.hdgT}</span><small>{L.within} ±{range(P, "hYaw")[0]}°</small></div>
        : hv ? <div><b className={cls(lev(items, "hhdg"))}>±{f1(hv.hdg, lang)}°</b><span>{L.hdgH}</span><small>{L.within} ±{range(P, "hHovY")[0]}°</small></div> : null}
      <div><b className={cls(lev(items, "att"))}>{hl.roll !== null ? `${f1(hl.roll, lang)}°` : "—"} · {land.pitch !== null && land.pitch !== undefined ? `${f1(land.pitch, lang)}°` : "—"}</b><span>{L.rollT}</span><small>{L.within} ±{range(P, "hAtt")[0]}°</small></div>
      <div><b className={cls(lev(items, "ang"))}>{ap.ang !== undefined ? `${f1(ap.ang, lang)}°` : "—"}</b><span>{L.appT}{ap.kind ? ` ${K.kinds[ap.kind]}` : ""}</span><small>{ap.dev !== undefined ? `${L.keep}${range(P, "hAng")[0]}° · ${L.maxT} ${f1(ap.dev, lang)}°` : "—"}</small></div>
      <div><b className={hv ? cls(hovLv) : ""}>{hv ? `${f1(hv.s, lang)} s` : "—"}</b><span>{L.hovT}</span><small>{hv ? `${f1(Math.min(...hs), lang)}–${f1(Math.max(...hs), lang)} ft · ${L.drift} ${f1(dd, lang)} ft` : L.noneT}</small></div>
      <div><b className={land.bounce ? "bad" : "ok"}>{land.bounce ? 1 : 0}</b><span>{L.bounces}</span><small>{land.bounce ? `${f1(land.bounce.h, lang)} m · ${f1(land.bounce.s, lang)} s` : L.none2}</small></div>
    </div>
  );
}

/** The grade item by item (Tommy 19/12): the standard, the value flown and what it cost; beside it the wind on the final,
 *  turned so that the runway points up (only in the Tacview of whoever recorded). */
function GradeTable({ land, g, ac, P, lang }: { land: RunwayLanding; g: ReturnType<typeof gradeLanding>; ac: string; P: Params; lang: L }) {
  const L = T[lang], en = lang === "en", W = windows(ac, P), rw = runwayOf(land), fa = finalAoa(land, W.aoa);
  const n = (v: number, d = 1) => f1(v, lang, d);
  const fx = land.form ? num(P, "ldFormX") : 1;
  const side = (v: number) => (v < 0 ? L.left : L.right);
  const std = (x: Item): [string, string] => {
    const [a, b] = x.k === "g" ? range(P, "ldG") : x.k === "drift" ? range(P, "ldDrift") : x.k === "cl" ? range(P, "ldCl") : range(P, "ldDots"); void b;
    switch (x.k) {
      case "rate": return [`${W.rate[0]}–${W.rate[1]} ft/min`, `${Math.abs(land.fpm)} ft/min`];
      case "g": return [`≤ ${n(a)} G`, `${n(land.g, 2)} G`];
      case "aoa": return [W.aoa ? `${n(W.aoa[0])}–${n(W.aoa[1])}°` : "—", fa ? `${n(fa.worst)}°` : "—"];
      case "pitch": return [W.pitch !== undefined ? `≤ ${W.pitch}°` : "—", land.pitch != null ? `${n(land.pitch)}°` : "—"];
      case "drift": return [`≤ ${a}°`, land.drift != null ? `${n(Math.abs(land.drift))}°${land.drift ? ` ${side(land.drift)}` : ""}` : "—"];
      case "point": { if (!rw) return ["—", "—"]; const z = zonesOf(rw.len, P); return [`${rw.aim - z.ob}–${rw.aim + z.oa} m`, `${rw.along.toLocaleString(en ? "en-GB" : "it-IT")} m · ${L.zones[g.zone ?? "ok"]}`]; }
      case "cl": { if (!rw) return ["—", "—"]; const pc = Math.round((Math.abs(rw.cross - (land.form?.c ?? 0)) / (rw.wid / 2)) * 100);
        return [`≤ ${Math.round(a * fx)}% ${en ? "of the half-width" : "di metà pista"}${land.form ? (en ? " (formation)" : " (formazione)") : ""}`, `${pc}% · ${Math.round(Math.abs(rw.cross) * FT)} ft ${side(rw.cross)}`]; }
      case "gs": case "loc": return [`≤ ${n(a)} dot`, `${n(x.v ?? 0)} dot`];
      case "bounce": return [`≤ ${n(num(P, "ldBounceM"))} m · ${n(num(P, "ldBounceS"))} s`, land.bounce ? `${n(land.bounce.h)} m · ${n(land.bounce.s)} s` : "—"];
      default: return ["—", x.v !== undefined ? n(x.v) : "—"];
    }
  };
  const res = (x: Item) => x.level === 0 ? (en ? "Within standard" : "In standard") : `${x.level === 1 ? (en ? "A little out" : "Un po' fuori") : (en ? "Well out" : "Molto fuori")} · −${n(x.minus)}`;
  return (
    <div className="lgt">
      <table className="stbl"><thead><tr><th>{en ? "Item" : "Voce"}</th><th>Standard</th><th>{en ? "Flown" : "Il tuo valore"}</th><th>{en ? "Result" : "Esito"}</th></tr></thead>
        <tbody>{g.items.map((x) => { const [a, b] = std(x); return <tr key={x.k}><td>{L.items[x.k].replace(/^./, (c) => c.toUpperCase())}</td><td>{a}</td><td>{b}</td><td className={x.level === 0 ? "ev-ok" : x.level === 1 ? "ev-warn" : "ev-bad"}>{res(x)}</td></tr>; })}
          <tr className="tot"><td colSpan={3}>{g.auto ? (en ? "Grade: 5 minus the items out of standard" : "Voto: 5 meno le voci fuori standard") : `${L.byHand} ${land.over?.by ?? ""}`}</td><td><b>{g.crash ? "D" : g.pts}</b></td></tr></tbody>
      </table>
      <div className="lwind"><span className="meta">{en ? "Wind on the final" : "Vento sul finale"}</span>
        <WindRose brc={land.axis ?? 0} from={land.wFrom} kt={land.wKt} en={en} top={rw ? `RWY ${rw.name}` : "RWY"} /></div>
    </div>
  );
}

function ApproachTable({ land, ac, P, lang }: { land: RunwayLanding; ac: string; P: Params; lang: L }) {
  const L = T[lang];
  const ref = approachRef(land);
  const W = windows(ac, P);
  const path = finalLeg(land.path ?? []);
  if (path.length < 3) return <p className="meta">—</p>;
  const at = (dBefore: number) => { let best = path[0], bd = Infinity; for (const p of path) { const d = Math.abs(ref.gpi - p[0] - dBefore); if (d < bd) { bd = d; best = p; } } return bd < 400 ? best : null; };
  const rows: [string, (typeof path)[number] | null][] = [[`5 nm`, at(5 * NM)], ["3 nm", at(3 * NM)], ["2 nm", at(2 * NM)], ["1 nm", at(NM)], [ref.thr !== undefined ? L.thrP : L.tdP, ref.thr !== undefined ? at(ref.gpi - ref.thr) : path[path.length - 1]]];
  const [a, b] = range(P, "ldDots");
  const c = (v: number) => (Math.abs(v) <= a ? "ev-ok" : Math.abs(v) <= b ? "ev-warn" : "ev-bad");
  return (
    <table className="stbl"><thead><tr><th>{L.point}</th><th>{L.gsC}</th><th>{L.locC}</th><th>AoA{W.aoa ? ` (${f1(W.aoa[0], lang)}–${f1(W.aoa[1], lang)}°)` : ""}</th><th>{L.spd}</th><th>{L.rateC}</th></tr></thead>
      <tbody>{rows.filter(([, p]) => p).map(([n, p]) => { const d = dotsAt(p!, ref); const aoa = p![5];
        return <tr key={n}><td>{n}</td><td className={c(d.gs)}>{d.gs > 0 ? "+" : ""}{f1(d.gs, lang)}</td><td className={land.rw ? c(d.loc) : ""}>{land.rw ? `${d.loc > 0 ? "+" : ""}${f1(d.loc, lang)}` : "—"}</td>
          <td className={aoa !== null && W.aoa ? (aoa >= W.aoa[0] && aoa <= W.aoa[1] ? "ev-ok" : "ev-warn") : ""}>{aoa !== null ? `${f1(aoa, lang)}°` : "—"}</td><td>{p![3]} kt</td><td>{Math.abs(p![4])}</td></tr>; })}</tbody>
    </table>
  );
}

/** Landing Board page: the two tabs (Tommy 8/12: "Greenie Board · appontaggi" and "Atterraggi"). */
/** The tab in the link, keeping the rest (?p= on La mia Landing Board). */
const setQ = (t: string) => { const q = new URLSearchParams(location.search); q.set("t", t); history.replaceState(null, "", `?${q}`); };
export function LandingTabs({ lang, greenie, landings, helis, start, names }: { lang: L; greenie: React.ReactNode; landings: React.ReactNode; helis?: React.ReactNode; start?: "g" | "l" | "h"; /** Tab names (the Zona page uses its own) */ names?: [string, string] }) {
  const [tab, setTab] = useState<"g" | "l" | "h">(start ?? "g");
  return (
    <div>
      <div className="htabs ltabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "g"} className={tab === "g" ? "on" : ""} onClick={() => { setTab("g"); setQ("greenie"); }}>{names?.[0] ?? "Greenie Board"}</button>
        <button type="button" role="tab" aria-selected={tab === "l"} className={tab === "l" ? "on" : ""} onClick={() => { setTab("l"); setQ("atterraggi"); }}>{names?.[1] ?? (lang === "en" ? "Landings" : "Atterraggi")}</button>
        {helis && <button type="button" role="tab" aria-selected={tab === "h"} className={tab === "h" ? "on" : ""} onClick={() => { setTab("h"); setQ("elicotteri"); }}>{lang === "en" ? "Helicopters" : "Elicotteri"}</button>}
      </div>
      <div hidden={tab !== "g"}>{greenie}</div>
      <div hidden={tab !== "l"}>{landings}</div>
      {helis && <div hidden={tab !== "h"}>{helis}</div>}
    </div>
  );
}
