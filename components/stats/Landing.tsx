"use client";
// Landing Board · Atterraggi (Tommy 8/12/2026, previews atterraggi-board-v1 1–16): the round
// with the points (5 → 1, GA, D), the board, and the landing detail: the runway seen from
// above with its touchdown zone and aiming point, the vertical profile with the glideslope
// dots, the lateral alignment with ILS/VOR/TACAN dots coming out of the station, drift,
// pitch and AoA, the approach point by point. Lines only, a white dot on the aircraft.
import { useMemo, useState } from "react";
import { filterLog, landingAvg, ord, topLandings, type FlightLog, type Filter, type LogLanding } from "@/lib/flight-log";
import { gradeLanding, windows, approachRef, dotsAt, finalLeg, tdzOf, type RunwayLanding, type Item, type ItemKey } from "@/lib/landing";
import { withDefaults, range, type Params } from "@/lib/stats-params";
import { Dropdown } from "./Dropdown";
import { FilterBar, nf } from "./FlightStats";
import { Who, withCadets } from "./BoardWho";
import { topRule, topRuleText } from "@/lib/top-rule";
import { CircuitView } from "./Circuit";

type L = "it" | "en";
const FT = 3.28084, NM = 1852;
const rad = (d: number) => (d * Math.PI) / 180;
/** SVG coordinates to 0.1 px: Math.tan and co. may differ in the last digit between the server and the browser. */
const q = (n: number) => Math.round(n * 10) / 10;
export const ROUND_COLOR: Record<number, [string, string]> = { 5: ["#0f6b37", "#fff"], 4: ["#1d8f4a", "#fff"], 3: ["#c99a1c", "#1a1a1a"], 2: ["#7a4b2a", "#fff"], 1: ["#b3202e", "#fff"] };

const T = {
  it: {
    board: "Atterraggi", lead: "Gli atterraggi su pista dei piloti del 527th, con il voto da 5 a 1 calcolato dal Tacview. Clicca un tondo per il dettaglio.", pilot: "Pilota", avg: "Media", last: "Ultimi", n: "atterraggi", none: "Nessun atterraggio con questi filtri.", login: "Accedi per vedere il dettaglio dell'atterraggio.", legend: "Legenda",
    pts: "punti", ga: "riattaccata (GA): non conta nella media", d: "distrutto (0)", star: "perfetto: tutto in finestra", night: "notte", long: "lungo, oltre la touchdown zone", bounce: "rimbalzone (più di 1 m o di 1 s in aria)",
    title: "Dettaglio dell'atterraggio", auto: "Automatico dal Tacview", byHand: "Corretto da", rate: "ft/min", aoa: "AoA al contatto", pitch: "assetto", drift: "deriva", speed: "velocità al suolo", thr: "dalla soglia", cl: "dall'asse pista", bounces: "rimbalzi",
    win: "finestra", under: "sotto", within: "entro", none2: "nessuno", left: "a sx", right: "a dx", calc: "calcolato", rec: "registrato nel Tacview",
    runway: "Pista · dove hai toccato", runwayN: "Pista {n} (dalla direzione della pista) · dove hai toccato", whole: "pista intera", zoom: "riquadro = zoom (larghezza ×1,5)", contact: "contatto", fromThr: "dalla soglia", toLeft: "a sinistra", toRight: "a destra", noRw: "Pista non ancora rilevata: punto di contatto e asse pista non sono giudicati. Arriveranno con la tabella delle piste di DCS e la posizione degli aiming point.", tdz: "touchdown zone", aim: "aiming point", off: "fuori pista", longL: "oltre = lungo (L)", start: "inizio TDZ · soglia", end: "fine TDZ",
    prof: "Profilo verticale · glideslope", profD: "Glideslope 3°, 1 dot = 0,35° come l'indicatore ILS.", profX: "Espansa: scostamenti dalla glideslope ingranditi ×3, per vedere i dettagli; le quote in piedi qui non valgono.", profR: "Reale: angoli veri, quota in piedi sull'asse a destra.", vReal: "Reale", vExp: "Espansa", latV: "A vista: linee a 25, 50, 100 e 150 m dall'asse pista.", aoaT: "Angolo d'attacco nel finale", aoaD: "La banda è la finestra dell'AoA in avvicinamento del velivolo. Dalla linea tratteggiata (50 ft) comincia la flare: lì l'AoA sale apposta e non conta.", flare: "inizio flare · 50 ft", winB: "finestra", lat: "Allineamento laterale", latD: "I dot partono a raggiera dalla stazione, come sullo strumento: ILS 1,25° per dot (antenna a fine pista). VOR e TACAN 5° per dot, approssimati: dipende da dove sta la stazione.", latNo: "Senza la pista si vede solo lo scostamento dall'asse della corsa a terra.", visual: "A vista",
    drift2: "Deriva al contatto", nose: "muso", track: "traiettoria", pa: "Assetto e angolo d'attacco", horizon: "orizzonte", desc: "discesa", ideal: "AoA ideale", idealNose: "muso ideale", speedTd: "velocità al contatto", rateTd: "rateo al contatto", x4: "angolo ingrandito ×4", x2: "angoli ingranditi ×2",
    table: "L'avvicinamento punto per punto", point: "Punto", gsC: "Glideslope (dot)", locC: "Allineamento (dot)", spd: "Velocità", rateC: "Rateo di discesa (ft/min)", thrP: "Soglia", tdP: "Contatto",
    grade: "Voto", minus: "per", fix: "Correggi il voto", save: "Salva", cancel: "Annulla", close: "Chiudi", restore: "Torna al voto automatico",
    items: { rate: "rateo di discesa", aoa: "AoA", pitch: "assetto", drift: "deriva", point: "punto di contatto", cl: "asse pista", gs: "glideslope nell'ultimo miglio", loc: "allineamento nell'ultimo miglio", bounce: "rimbalzone" } as Record<ItemKey, string>,
    perfect: "Tutto in finestra: voto 5.", perfectH: "Atterraggio perfetto", offH: "Fuori pista", crashH: "Velivolo distrutto", okH: "In finestra", dotW: "dot", onGlide: "3° on glide", centre: "centro", sxS: "sx", dxS: "dx", rwS: "pista", offRw: "Fuori pista: voto 1.", crash: "Velivolo distrutto all'atterraggio.",
  },
  en: {
    board: "Landings", lead: "The 527th pilots' runway landings, graded 5 to 1 from the Tacview. Click a round for the detail.", pilot: "Pilot", avg: "Average", last: "Last", n: "landings", none: "No landings with these filters.", login: "Sign in to see the landing detail.", legend: "Legend",
    pts: "points", ga: "go-around: doesn't count in the average", d: "destroyed (0)", star: "perfect: everything in its window", night: "night", long: "long, past the touchdown zone", bounce: "big bounce (over 1 m or 1 s in the air)",
    title: "Landing detail", auto: "Automatic from the Tacview", byHand: "Corrected by", rate: "ft/min", aoa: "AoA at the contact", pitch: "pitch", drift: "drift", speed: "ground speed", thr: "from the threshold", cl: "from the centreline", bounces: "bounces",
    win: "window", under: "under", within: "within", none2: "none", left: "left", right: "right", calc: "calculated", rec: "recorded in the Tacview",
    runway: "Runway · where you touched", runwayN: "Runway {n} (seen from the approach) · where you touched", whole: "whole runway", zoom: "box = zoom (width ×1.5)", contact: "touchdown", fromThr: "from the threshold", toLeft: "left", toRight: "right", noRw: "Runway not surveyed yet: touchdown point and centreline are not judged. They come with DCS's runway table and the aiming point positions.", tdz: "touchdown zone", aim: "aiming point", off: "off the runway", longL: "past it = long (L)", start: "TDZ start · threshold", end: "TDZ end",
    prof: "Vertical profile · glideslope", profD: "3° glidepath, 1 dot = 0.35° as the ILS indicator.", profX: "Expanded: deviations from the glidepath magnified ×3, to see the detail; the heights in feet don't apply here.", profR: "Real: true angles, height in feet on the right.", vReal: "Real", vExp: "Expanded", latV: "Visual: lines at 25, 50, 100 and 150 m from the runway axis.", aoaT: "Angle of attack on final", aoaD: "The band is the aircraft's approach AoA window. From the dashed line (50 ft) the flare starts: the AoA rises on purpose there and doesn't count.", flare: "flare start · 50 ft", winB: "window", lat: "Lateral alignment", latD: "The dots come out of the station, as on the instrument: ILS 1.25° per dot (antenna at the runway end). VOR and TACAN 5° per dot, approximate: it depends on where the station is.", latNo: "Without the runway only the offset from the rollout axis shows.", visual: "Visual",
    drift2: "Drift at the contact", nose: "nose", track: "track", pa: "Pitch and angle of attack", horizon: "horizon", desc: "descent", ideal: "ideal AoA", idealNose: "ideal nose", speedTd: "speed at touchdown", rateTd: "sink rate at touchdown", x4: "angle magnified ×4", x2: "angles magnified ×2",
    table: "The approach point by point", point: "Point", gsC: "Glideslope (dot)", locC: "Lineup (dot)", spd: "Speed", rateC: "Rate ft/min", thrP: "Threshold", tdP: "Contact",
    grade: "Grade", minus: "for", fix: "Correct the grade", save: "Save", cancel: "Cancel", close: "Close", restore: "Back to the automatic grade",
    items: { rate: "rate", aoa: "AoA", pitch: "pitch", drift: "drift", point: "touchdown point", cl: "centreline", gs: "glideslope in the last mile", loc: "lineup in the last mile", bounce: "big bounce" } as Record<ItemKey, string>,
    perfect: "Everything in its window: grade 5.", perfectH: "A perfect landing", offH: "Off the runway", crashH: "Aircraft destroyed", okH: "In its window", dotW: "dot", onGlide: "3° on glide", centre: "centre", sxS: "L", dxS: "R", rwS: "runway", offRw: "Off the runway: grade 1.", crash: "Aircraft destroyed on landing.",
  },
};

type Rd = { pts: number | null; ga?: boolean; crash?: boolean; night?: boolean; star?: boolean; long?: boolean; big?: boolean };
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
    </button>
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
    </div>
  );
}

type Open = { land: RunwayLanding; ac: string; pilot: string; event: string; sortie: string; end?: string; params: Params; editor: boolean };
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
    if (s?.land) setOpen({ land: s.land, ac: x.ac, pilot: log.pilots[x.p]?.name ?? "", event: ev, sortie: sid, end: s.end, params: j.params ?? {}, editor: !!j.editor });
    else setMsg("login");
  };
  return { open, setOpen, show, msg };
}

/** The squadron's landings (public): one row per pilot, average of the last N and the rounds. */
export function LandingBoard({ log, lang, params, only }: { log: FlightLog; lang: L; params: Params; only?: string }) {
  const L = T[lang];
  const [f, setF] = useState<Filter>({});
  const [n, setN] = useState(Number(params.ldLast ?? 10));
  const fl = useMemo(() => filterLog(log, f), [log, f]);
  const d = useLandingDetail(log);
  const ls = fl.landings ?? [];
  const ps = [...new Set(ls.map((x) => x.p))].filter((p) => !only || fl.pilots[p]?.id === only);
  const rows = ps.map((p) => { const mine = ls.filter((x) => x.p === p).sort((a, b) => ord(b) - ord(a)); return { p, mine, avg: landingAvg(mine, n), count: mine.filter((x) => !x.ga).length }; })
    .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));
  const tlr = topRule(withDefaults(params), "tl");
  const tl = useMemo(() => topLandings(log, tlr), [log, tlr.mode, tlr.n, tlr.from, tlr.to, tlr.min]);
  return (
    <div className="stx">
      {!only && <p className="sub">{L.lead}</p>}
      <FilterBar log={log} f={f} setF={setF} lang={lang} />
      <div className="sfilt"><span className="lab">{L.last}</span><Dropdown label={L.last} value={String(n)} onChange={(v) => setN(Number(v))} items={[5, 10, 20, 30].map((x) => ({ v: String(x), t: `${x} ${L.n}` }))} /></div>
      {!only && <details style={{ margin: "4px 0 10px" }}><summary className="meta">{L.legend}</summary><div style={{ marginTop: 10 }}><LLegend lang={lang} /></div></details>}
      {rows.length ? <div className="swrap"><table className="gboard"><thead><tr><th>{L.pilot}</th><th style={{ textAlign: "right" }}>{L.avg}</th><th>{L.last} {n}</th></tr></thead><tbody>
        {withCadets(rows, (r) => !!fl.pilots[r.p]?.cadet, lang, 3, (r) => <tr key={r.p}>
          <Who p={fl.pilots[r.p]} lang={lang}>{(tl[fl.pilots[r.p]?.id ?? ""] ?? []).map((k) => <span key={k} className="tophook">TOP LANDING · {k}</span>)}<small>{r.count} {r.count === 1 ? (lang === "en" ? "landing" : "atterraggio") : L.n}</small></Who>
          <td className="num">{r.avg === null ? "–" : nf(r.avg, lang, 2)}</td>
          <td><div className="row lrow">{Array.from({ length: n }, (_, k) => r.mine[k] ?? null).map((x, k) => <LRound key={k} l={x} onClick={x ? () => d.show(x) : undefined} title={x ? `${fl.events[x.e]?.title ?? ""} · ${x.ac}${x.place ? ` · ${x.place}` : ""}${x.fpm !== undefined && !x.ga ? ` · ${Math.abs(x.fpm)} ft/min` : ""}` : undefined} />)}</div></td>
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
  const rw = land.rw;
  const out = g.items.filter((x) => x.level > 0);
  const summary = g.crash ? L.crash : g.off ? L.offRw : g.star ? L.perfect
    : `${L.grade} ${g.pts}: ${out.map((x) => `−${f1(x.minus, lang)} ${L.minus} ${L.items[x.k]}`).join(", ") || "—"}.`;
  const rate = Math.abs(land.fpm);
  return (
    <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="opmodal-box wide pdeb ldeb">
        <div className="phead"><LRound big l={{ pts: g.pts, crash: g.crash, night: land.night, star: g.star, long: g.long, big: g.big }} />
          <div style={{ flex: 1, textAlign: "left" }}><h2 className="disp" style={{ margin: 0 }}>{L.title}{o.pilot ? ` · ${o.pilot}` : ""}<span className={`gsrc${g.auto ? "" : " lso"}`}>{g.auto ? L.auto : `${L.byHand} ${land.over?.by ?? ""}`}</span></h2>
            <div className="meta">{o.ac}{rw ? ` · ${rw.ab}, ${lang === "en" ? "runway" : "pista"} ${rw.name}` : land.place ? ` · ${land.place}` : ""} · {land.night ? (lang === "en" ? "night" : "notte") : (lang === "en" ? "day" : "giorno")} · {date}</div></div></div>
        <h3 className="lhead">{g.crash ? L.crashH : g.off ? L.offH : g.star ? L.perfectH : out.map((x) => L.items[x.k]).join(" · ").replace(/^./, (c) => c.toUpperCase()) || L.okH}</h3>
        <p className="meta" style={{ margin: "2px 0 0" }}>{summary}</p>
        <div className="skp lkp">
          <div><b className={cls(lev(g.items, "rate"))}>{rate}</b><span>{L.rate}</span><small>{L.win} {W.rate[0]}–{W.rate[1]}</small></div>
          <div><b className={cls(lev(g.items, "aoa"))}>{land.aoa !== null && land.aoa !== undefined ? `${f1(land.aoa, lang)}°` : "—"}</b><span>{L.aoa}</span><small>{W.aoa ? `${L.win} ${f1(W.aoa[0], lang)}–${f1(W.aoa[1], lang)} · ` : ""}{land.aoaRec ? L.rec : L.calc}</small></div>
          <div><b className={cls(lev(g.items, "pitch"))}>{land.pitch !== null && land.pitch !== undefined ? `${f1(land.pitch, lang)}°` : "—"}</b><span>{L.pitch}</span><small>{W.pitch !== undefined ? `${L.under} ${W.pitch}°` : "—"}</small></div>
          <div><b className={cls(lev(g.items, "drift"))}>{land.drift !== null && land.drift !== undefined ? `${f1(Math.abs(land.drift), lang)}°` : "—"}</b><span>{L.drift}{land.drift ? ` ${land.drift < 0 ? L.left : L.right}` : ""}</span><small>{L.within} {range(P, "ldDrift")[0]}°</small></div>
          <div><b>{land.kt ?? "—"} kt</b><span>{L.speed}</span></div>
          <div><b className={cls(lev(g.items, "point"))}>{rw ? `${rw.along.toLocaleString(lang === "en" ? "en-GB" : "it-IT")} m` : "—"}</b><span>{L.thr}</span><small>{rw ? `TDZ 0–${tdzOf(rw, P)} m · ${L.aim} ${rw.aim} m` : "—"}</small></div>
          <div><b className={cls(lev(g.items, "cl"))}>{rw ? `${Math.round(Math.abs(rw.cross) * FT)} ft ${rw.cross < 0 ? L.left : L.right}` : "—"}</b><span>{L.cl}</span><small>{rw ? `${Math.round((Math.abs(rw.cross) / (rw.wid / 2)) * 100)}%` : "—"}</small></div>
          <div><b className={land.bounce ? "bad" : "ok"}>{land.bounce ? 1 : 0}</b><span>{L.bounces}</span><small>{land.bounce ? `${f1(land.bounce.h, lang)} m · ${f1(land.bounce.s, lang)} s` : L.none2}</small></div>
        </div>
        <div className="ldd">
          <div className="pn full"><span className="t">{rw ? L.runwayN.replace("{n}", rw.name) : L.runway}</span>{rw ? <RunwayView land={land} P={P} lang={lang} /> : <p className="meta" style={{ margin: "6px 2px" }}>{L.noRw}</p>}</div>
          <ProfileView land={land} lang={lang} />
          <LateralView land={land} lang={lang} />
          <div className="pn"><span className="t">{L.drift2}</span><DriftView drift={land.drift ?? 0} lang={lang} /></div>
          <div className="pn"><span className="t">{L.pa}</span><PitchView land={land} ideal={W.aoa ? (W.aoa[0] + W.aoa[1]) / 2 : undefined} lang={lang} /></div>
          <CircuitView land={land} ac={o.ac} lang={lang} />
          <div className="pn full"><span className="t">{L.aoaT}</span><AoaTrace land={land} win={W.aoa} lang={lang} /></div>
          <div className="pn full"><span className="t">{L.table}</span><ApproachTable land={land} ac={o.ac} P={P} lang={lang} /></div>
        </div>
        {o.editor && (edit === null
          ? <div className="sacts"><button type="button" className="btn s o" onClick={() => setEdit(g.pts)}>{L.fix}</button>{land.over && <button type="button" className="btn s o" disabled={busy} onClick={() => save(null)}>{L.restore}</button>}<button type="button" className="btn s o" onClick={onClose}>{L.close}</button></div>
          : <div className="sacts"><span className="schips">{[5, 4, 3, 2, 1, 0].map((p) => <button key={p} type="button" className={edit === p ? "on" : ""} onClick={() => setEdit(p)}>{p === 0 ? "D" : p}</button>)}</span><button type="button" className="btn s" disabled={busy} onClick={() => save(edit)}>{L.save}</button><button type="button" className="btn s o" onClick={() => setEdit(null)}>{L.cancel}</button></div>)}
        {!o.editor && <div className="sacts"><button type="button" className="btn s o" onClick={onClose}>{L.close}</button></div>}
      </div>
    </div>
  );
}

/** The runway from above, threshold on the left: real length and width, ICAO marks, the
 *  touchdown zone (dashed start and end), the aiming point, the approach and the contact. */
function RunwayView({ land, P, lang }: { land: RunwayLanding; P: Params; lang: L }) {
  const L = T[lang];
  const loc = lang === "en" ? "en-GB" : "it-IT";
  const rw = land.rw!;
  const W = 1140, H = 215, half = rw.wid / 2, tdz = tdzOf(rw, P);
  const Z0 = -150, Z1 = Math.min(rw.len + 60, Math.max(1500, rw.along + 300));
  // zoom: real length, width ×1,5 (approved preview 16-dettaglio-v6)
  const sx = (W - 40) / (Z1 - Z0), sy = 1.5 * sx;
  const X = (m: number) => q(20 + (m - Z0) * sx), yc = 118, Y = (m: number) => q(yc + m * sy);
  const yb = Math.min(Y(-half), yc - 34) - 12;
  // ICAO Annex 14: threshold stripes by width, centreline 30 m + 20 m gap, aiming point 50 m long,
  // touchdown zone pairs every 150 m (the one on the aiming point left out), 3-3-2-2-1-1 stripes
  const n = rw.wid >= 60 ? 8 : rw.wid >= 45 ? 6 : rw.wid >= 30 ? 4 : rw.wid >= 23 ? 3 : 2;
  const span = half - 3 - 1.5, sw = span / (2 * n - 1);
  const dashes: number[] = []; for (let f = 90; f < Math.min(Z1, rw.len - 60); f += 50) dashes.push(f);
  const aimW = rw.wid >= 45 ? 9 : rw.wid / 5, aimIn = rw.wid >= 45 ? 9 : rw.wid / 5;
  const nPairs = rw.len < 900 ? 1 : rw.len < 1200 ? 2 : rw.len < 1500 ? 3 : rw.len < 2400 ? 4 : 6;
  const STRIPES = [3, 3, 2, 2, 1, 1];
  const slots: number[] = []; for (let at = 150; slots.length < nPairs && at < rw.len / 2; at += 150) if (Math.abs(at - rw.aim) > 50) slots.push(at);
  const pts = (land.path ?? []).filter((p) => rw.along + p[0] >= Z0).map((p) => [X(rw.along + p[0]), Y(rw.cross + p[1])]);
  const tdX = X(rw.along), tdY = Y(rw.cross);
  // the whole runway above, with the zoomed part boxed
  const OW = W - 60, ox = (m: number) => q(20 + (m / rw.len) * OW), oy = 14;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={L.runway}>
      <rect x={20} y={oy} width={OW} height={7} fill="#3b3d44" />
      <rect x={20} y={oy} width={ox(tdz) - 20} height={7} fill="#1d8f4a" />
      <rect x={ox(Math.max(0, Z0))} y={oy - 3} width={ox(Math.min(Z1, rw.len)) - ox(Math.max(0, Z0))} height={13} fill="none" stroke="#9a9ea6" strokeDasharray="3 3" />
      <circle cx={ox(Math.max(0, Math.min(rw.len, rw.along)))} cy={oy + 3.5} r={3.5} fill="#fff" />
      <text x={20 + OW} y={oy + 20} fill="#9a9ea6" fontSize={10} textAnchor="end">{L.whole} {rw.len.toLocaleString(loc)} × {rw.wid} m · {L.zoom}</text>
      <rect x={0} y={42} width={W} height={H - 42} fill="#22271f" />
      <rect x={X(Z0)} y={Y(-half)} width={(0 - Z0) * sx} height={2 * half * sy} fill="#33353b" />
      {[0, 1, 2].map((k) => { const x = X(-30 - k * 40); return <polyline key={k} points={`${x},${Y(-half)} ${x + 25 * sx},${yc} ${x},${Y(half)}`} fill="none" stroke="#c99a1c" strokeWidth={2} />; })}
      <rect x={X(0)} y={Y(-half)} width={(Math.min(Z1, rw.len) - 0) * sx} height={2 * half * sy} fill="#3b3d44" />
      {[-half, half - 0.9].map((d) => <rect key={d} x={X(0)} y={Y(d)} width={(Math.min(Z1, rw.len)) * sx} height={Math.max(1, 0.9 * sy)} fill="#fff" />)}
      {[-1, 1].flatMap((side) => Array.from({ length: n }, (_, j) => { const d0 = 1.5 + j * 2 * sw; const y = side < 0 ? Y(-d0 - sw) : Y(d0); return <rect key={`${side}${j}`} x={X(6)} y={y} width={30 * sx} height={Math.max(1, sw * sy)} fill="#fff" />; }))}
      <text transform={`translate(${X(48)},${yc}) rotate(90)`} fill="#fff" fontFamily="var(--display)" fontWeight={700} fontSize={Math.max(10, Math.min(9 * sy, 22))} textAnchor="middle" dominantBaseline="central">{rw.name}</text>
      {dashes.map((f) => <rect key={f} x={X(f)} y={Y(-0.45)} width={30 * sx} height={Math.max(1.2, 0.9 * sy)} fill="#fff" />)}
      {slots.flatMap((at, k) => [-1, 1].flatMap((side) => Array.from({ length: STRIPES[k] ?? 1 }, (_, j) => {
        const d = aimIn + j * 3.3;   // 1,8 m stripes, 1,5 m apart, outwards from the inner edge
        return <rect key={`${at}${side}${j}`} x={X(at)} y={side < 0 ? Y(-d - 1.8) : Y(d)} width={22.5 * sx} height={Math.max(1, 1.8 * sy)} fill="#fff" />;
      })))}
      {[-1, 1].map((side) => <rect key={side} x={X(rw.aim)} y={side < 0 ? Y(-aimIn - aimW) : Y(aimIn)} width={50 * sx} height={aimW * sy} fill="#fff" />)}
      <rect x={X(0)} y={yb} width={tdz * sx} height={5} fill="#1d8f4a" opacity={0.85} />
      <text x={X(tdz * 0.75)} y={yb - 4} fill="#6fd897" fontSize={11} textAnchor="middle">{L.tdz}</text>
      <rect x={X(rw.aim)} y={yb - 9} width={50 * sx} height={5} fill="#3dff8a" /><text x={X(rw.aim) - 6} y={yb - 4} fill="#3dff8a" fontSize={11} textAnchor="end">{L.aim}</text>
      {[[0, L.start], [tdz, `${L.end} · ${tdz} m`]].map(([at, lab]) => <g key={String(at)}><line x1={X(+at)} x2={X(+at)} y1={yb - 20} y2={Y(half) + 12} stroke="#6fd897" strokeWidth={1.4} strokeDasharray="5 4" /><text x={X(+at) + 5} y={yb - 13} fill="#6fd897" fontSize={10.5}>{lab}</text></g>)}
      <rect x={X(tdz)} y={yb} width={Math.max(0, (Math.min(Z1, rw.len) - tdz) * sx)} height={5} fill="#c99a1c" opacity={0.8} /><text x={X((tdz + Math.min(Z1, rw.len)) / 2)} y={yb - 4} fill="#e0b23a" fontSize={11} textAnchor="middle">{L.longL}</text>
      <rect x={X(Z0)} y={yb} width={-Z0 * sx} height={5} fill="#b3202e" opacity={0.8} /><text x={X(Z0 / 2)} y={yb - 4} fill="#e5484d" fontSize={11} textAnchor="middle">{L.off}</text>
      <text x={X(rw.aim + 25)} y={Y(half) + 18} fill="#9a9ea6" fontSize={10.5} textAnchor="middle">{L.aim} {rw.aim} m</text>
      {pts.length > 1 && <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#ec1b30" strokeWidth={2} />}
      <circle cx={tdX} cy={tdY} r={5} fill="none" stroke="#fff" strokeWidth={1.8} /><circle cx={tdX} cy={tdY} r={1.6} fill="#fff" />
      <line x1={tdX} x2={tdX} y1={tdY + 7} y2={Y(half) + 26} stroke="#fff" strokeDasharray="2 3" />
      <text x={Math.min(W - 20, Math.max(20, tdX))} y={Y(half) + 38} fill="#fff" fontSize={11.5} textAnchor={tdX > W - 330 ? "end" : tdX < 330 ? "start" : "middle"}>{L.contact} · {rw.along.toLocaleString(loc)} m ({Math.round(rw.along * FT).toLocaleString(loc)} ft) {L.fromThr} · {Math.round(Math.abs(rw.cross) * FT)} ft {rw.cross < 0 ? L.toLeft : L.toRight}</text>
      {[0, 250, 500, 750, 1000, 1250, 1500, 2000, 2500, 3000].filter((m) => m <= Z1).map((m) => <text key={m} x={X(m)} y={H - 6} fill="#9a9ea6" fontSize={10.5} textAnchor="middle">{m} m</text>)}
    </svg>
  );
}

const RAYS: [number, string, string][] = [[0, "#6fd897", "6 4"], [1, "#c99a1c", "3 4"], [-1, "#c99a1c", "3 4"], [2, "#b3202e", "3 4"], [-2, "#b3202e", "3 4"]];

/** Up to 2 decimals, without trailing zeros (3,35° · 1,25° · 2,5°). */
const f2 = (n: number, lang: L) => (Math.round(n * 100) / 100).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { maximumFractionDigits: 2 });

function ProfileView({ land, lang }: { land: RunwayLanding; lang: L }) {
  const L = T[lang];
  const [dm, setDm] = useState(5);
  const ref = approachRef(land);
  const W = 540, pl = 118, pr = 52, pb = 24, PH = 218;   // PH: plot height of the real view
  const [vm, setVm] = useState<"real" | "exp">("real");
  const E = vm === "exp" ? 3 : 1;   // expanded: deviations from the 3° glidepath ×3, a wider fan (Tommy 9/12)
  const gsFt = (d: number) => Math.tan(rad(3)) * d * FT, dev = (d: number, k: number) => gsFt(d) + (Math.tan(rad(3 + k * 0.35)) - Math.tan(rad(3))) * d * FT * E;
  const maxD = dm * NM, top = dev(maxD, 2), g = gsFt(maxD);
  // where the 3° line ends (Tommy 9/12): real, where −1 dot was (flatter); expanded, where +1 dot was (steeper, taller chart)
  const greenPx = vm === "exp" ? PH * (dev(maxD, 1) / top) : PH * (Math.tan(rad(2.65)) / Math.tan(rad(3.7)));
  const pxFt = greenPx / g, ph = Math.max(PH, Math.ceil(top * pxFt) + 6), H = pb + 28 + ph, maxH = ph / pxFt;
  const stepFt = [100, 200, 250, 500, 1000].find((s) => maxH / s <= 5) ?? 1000;
  const x = (dBefore: number) => q(pl + (1 - dBefore / maxD) * (W - pl - pr));
  const y = (ft: number) => q(H - pb - ft * pxFt);
  const path = finalLeg(land.path ?? []).map((p) => [ref.gpi - p[0], p[2]] as [number, number]).filter(([d]) => d <= maxD && d >= -200).map(([d, h]) => [d, gsFt(d) + (h - gsFt(d)) * E] as [number, number]);
  const nmStep = dm >= 10 ? 2 : dm >= 3 ? 1 : 0.25;
  const ticks: number[] = []; for (let n = dm; n >= -1e-9; n -= nmStep) ticks.push(Math.round(n * 100) / 100);
  return (
    <div className="pn"><span className="t">{L.prof}</span>
      <span className="chips">{([["real", L.vReal], ["exp", L.vExp]] as const).map(([k, t]) => <button key={k} type="button" className={vm === k ? "on" : ""} onClick={() => setVm(k)}>{t}</button>)}</span>
      <div className="chips2">{[10, 5, 3, 1].map((n) => <button key={n} type="button" className={dm === n ? "on" : ""} onClick={() => setDm(n)}>{n} nm</button>)}</div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%">
        <line x1={pl} x2={W - pr} y1={H - pb} y2={H - pb} stroke="#5b6170" strokeWidth={2} />
        {RAYS.map(([k, c, da]) => { const a = 3 + k * 0.35, yy = y(dev(maxD, k)); return <g key={k}><line x1={x(0)} y1={y(0)} x2={x(maxD)} y2={yy} stroke={c} strokeDasharray={da} strokeWidth={1.2} /><text x={x(maxD) - 5} y={yy + 3.5} fill={c} fontSize={9.5} textAnchor="end">{k === 0 ? L.onGlide : `${k > 0 ? "+" : "−"}${Math.abs(k)} ${L.dotW} · ${f2(a, lang)}°`}</text></g>; })}
        {path.length > 1 && <polyline points={path.map(([d, h]) => `${x(d).toFixed(1)},${y(h).toFixed(1)}`).join(" ")} fill="none" stroke="#ec1b30" strokeWidth={2} />}
        {path.length > 0 && <circle cx={x(path[path.length - 1][0])} cy={y(path[path.length - 1][1])} r={3} fill="#fff" />}
        {ticks.map((n) => <text key={n} x={x(n * NM)} y={H - 6} fill="#9a9ea6" fontSize={10} textAnchor="middle">{f2(n, lang)} nm</text>)}
                {E === 1 && Array.from({ length: Math.floor(maxH / stepFt) + 1 }, (_, k) => k * stepFt).map((ft, k, all) => <text key={ft} x={W - pr + 6} y={y(ft) + 4} fill="#9a9ea6" fontSize={10}>{k === all.length - 1 ? `${ft} ft` : ft}</text>)}
      </svg>
      <p className="meta cap">{L.profD} {E === 1 ? L.profR : L.profX}</p>
    </div>
  );
}

function LateralView({ land, lang }: { land: RunwayLanding; lang: L }) {
  const L = T[lang];
  const [mode, setMode] = useState<"ils" | "vor" | "tacan" | "vis">("ils");
  const [dm, setDm] = useState(5);
  const ref = approachRef(land);
  const W = 540, H = 270, pl = 118, pr = 48;
  const maxD = dm * NM;
  const perDot = mode === "ils" ? 1.25 : 5;
  const stX = ref.loc - (ref.thr ?? 0);   // station: metres past the threshold
  // visual: parallel lines every 50 m up to 250 m each side (Tommy 9/12); the instruments: the fan from the station
  const span = mode === "vis" ? 165 : Math.round(Math.tan(rad(2.2 * perDot)) * (stX + maxD));
  const x = (dBefore: number) => q(pl + (1 - dBefore / maxD) * (W - pl - pr));
  const y = (m: number) => q(H / 2 - 8 + (m / span) * (H / 2 - 26));
  const path = finalLeg(land.path ?? []).map((p) => [(ref.thr ?? 0) - p[0], p[1] - ref.offset] as [number, number]).filter(([d, m]) => d <= maxD && d >= 0 && Math.abs(m) < span * 1.1);
  const nmStep = dm >= 10 ? 2 : dm >= 3 ? 1 : 0.25;
  const ticks: number[] = []; for (let n = dm; n >= -1e-9; n -= nmStep) ticks.push(Math.round(n * 100) / 100);
  const VIS = [25, 50, 100, 150];
  return (
    <div className="pn"><span className="t">{L.lat}</span>
      <span className="chips">{([["ils", "ILS"], ["vor", "VOR"], ["tacan", "TACAN"], ["vis", L.visual]] as const).map(([k, t]) => <button key={k} type="button" className={mode === k ? "on" : ""} onClick={() => setMode(k)}>{t}</button>)}</span>
      <div className="chips2">{[10, 5, 3, 1].map((n) => <button key={n} type="button" className={dm === n ? "on" : ""} onClick={() => setDm(n)}>{n} nm</button>)}</div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%">
        <line x1={pl} x2={W - pr} y1={y(0)} y2={y(0)} stroke="#6fd897" strokeDasharray="6 4" strokeWidth={1.3} /><text x={pl - 5} y={y(0) + 3.5} fill="#6fd897" fontSize={9.5} textAnchor="end">{L.centre}</text>
        <line x1={x(0) - 4} x2={x(0) + 8} y1={y(0)} y2={y(0)} stroke="#fff" strokeWidth={2} /><text x={x(0) + 12} y={y(0) + 4} fill="#9a9ea6" fontSize={10}>{L.rwS}</text>
        {mode === "vis" && VIS.flatMap((m) => [-1, 1].map((sd) => { const c = m <= 25 ? "#6fd897" : m <= 100 ? "#c99a1c" : "#b3202e", op = 1; return <g key={`${m}${sd}`} opacity={op}><line x1={pl} x2={W - pr} y1={y(sd * m)} y2={y(sd * m)} stroke={c} strokeDasharray="3 4" strokeWidth={1.1} /><text x={pl - 5} y={y(sd * m) + 3.5} fill={c} fontSize={9.5} textAnchor="end">{m} m {sd < 0 ? L.sxS : L.dxS}</text></g>; }))}
        {mode !== "vis" && RAYS.filter(([k]) => k !== 0).map(([k, c, da]) => { const a = Math.tan(rad(k * perDot)); return <g key={k}><line x1={x(0)} y1={y(a * stX)} x2={x(maxD)} y2={y(a * (stX + maxD))} stroke={c} strokeDasharray={da} strokeWidth={1.2} /><text x={x(maxD) - 5} y={y(a * (stX + maxD)) + 3.5} fill={c} fontSize={9.5} textAnchor="end">{`${Math.abs(k)} ${L.dotW} ${k < 0 ? L.sxS : L.dxS} · ${f2(Math.abs(k) * perDot, lang)}°`}</text></g>; })}
        {path.length > 1 && <polyline points={path.map(([d, m]) => `${x(d).toFixed(1)},${y(m).toFixed(1)}`).join(" ")} fill="none" stroke="#ec1b30" strokeWidth={2} />}
        {path.length > 0 && <circle cx={x(path[path.length - 1][0])} cy={y(path[path.length - 1][1])} r={3} fill="#fff" />}
        {ticks.map((n) => <text key={n} x={x(n * NM)} y={H - 6} fill="#9a9ea6" fontSize={10} textAnchor="middle">{f2(n, lang)} nm</text>)}
        <text x={W - pr + 12} y={y(-span * 0.85) + 4} fill="#9a9ea6" fontSize={10}>{L.sxS}</text><text x={W - pr + 12} y={y(span * 0.85) + 4} fill="#9a9ea6" fontSize={10}>{L.dxS}</text>
      </svg>
      <p className="meta cap">{mode === "vis" ? L.latV : land.rw ? L.latD : L.latNo}</p>
    </div>
  );
}

function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p = (a: number) => [cx + r * Math.cos(rad(a)), cy - r * Math.sin(rad(a))];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 0 ${a1 > a0 ? 0 : 1} ${x1.toFixed(1)},${y1.toFixed(1)}`;
}

function DriftView({ drift, lang }: { drift: number; lang: L }) {
  const L = T[lang];
  const cx = 150, cy = 210, M = 4;
  const end = (a: number, r: number) => [q(cx + Math.sin(rad(a * M)) * r), q(cy - Math.cos(rad(a * M)) * r)];
  const [nx, ny] = end(drift, 180);
  return (
    <svg viewBox="0 0 300 240" width="100%" style={{ maxHeight: 290 }}>
      <rect x={110} y={0} width={80} height={240} fill="#3b3d44" /><line x1={150} x2={150} y1={0} y2={240} stroke="#fff" strokeDasharray="10 8" opacity={0.5} />
      <line x1={cx} y1={cy} x2={cx} y2={cy - 180} stroke="#6fd897" strokeWidth={2} />
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#ec1b30" strokeWidth={2} />
      <path d={arc(cx, cy, 140, 90, 90 - drift * M)} stroke="#f3b223" fill="none" strokeWidth={2.5} /><circle cx={cx} cy={cy} r={3} fill="#fff" />
      <text x={6} y={40} fill="#f3b223" fontSize={14} fontWeight={600}>{lang === "en" ? "drift" : "deriva"} {f1(Math.abs(drift), lang)}° {drift < 0 ? L.left : L.right}</text><text x={6} y={56} fill="#9a9ea6" fontSize={10}>{L.x4}</text>
      <g fontSize={11} fill="#9a9ea6"><line x1={205} x2={221} y1={196} y2={196} stroke="#ec1b30" strokeWidth={2} /><text x={226} y={200}>{L.nose}</text><line x1={205} x2={221} y1={214} y2={214} stroke="#6fd897" strokeWidth={2} /><text x={226} y={218}>{L.track}</text></g>
    </svg>
  );
}

/** AoA along the final, like the carrier pass (Tommy 9/12): the approach window as a band, the flare apart. */
function AoaTrace({ land, win, lang }: { land: RunwayLanding; win?: [number, number]; lang: L }) {
  const L = T[lang];
  const [dm, setDm] = useState(2);
  const W = 1140, H = 200, pl = 50, pr = 20, pt = 14, pb = 24;
  const maxD = dm * NM;
  const pts = (land.path ?? []).filter((p) => p[5] !== null && -p[0] <= maxD && p[0] <= 0).map((p) => [-p[0], p[5] as number, p[2]] as [number, number, number]);
  if (pts.length < 3) return <p className="meta" style={{ margin: "6px 2px" }}>—</p>;
  const vals = pts.map((p) => p[1]).concat(win ?? []);
  const lo = Math.floor(Math.min(...vals) - 1), hi = Math.ceil(Math.max(...vals) + 1);
  const x = (d: number) => q(pl + (1 - d / maxD) * (W - pl - pr)), y = (a: number) => q(pt + ((hi - a) / (hi - lo)) * (H - pt - pb));
  const fl = pts.find((p) => p[2] <= 50);
  const step = hi - lo > 12 ? 4 : 2;
  const ys: number[] = []; for (let a = Math.ceil(lo / step) * step; a <= hi; a += step) ys.push(a);
  const nmStep = dm >= 3 ? 0.5 : 0.25;
  const ticks: number[] = []; for (let n = dm; n >= -1e-9; n -= nmStep) ticks.push(Math.round(n * 100) / 100);
  return (
    <>
      <span className="chips">{[3, 2, 1].map((n) => <button key={n} type="button" className={dm === n ? "on" : ""} onClick={() => setDm(n)}>{n} nm</button>)}</span>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%">
        {win && <><rect x={pl} y={y(win[1])} width={W - pl - pr} height={y(win[0]) - y(win[1])} fill="#1d8f4a" opacity={0.22} /><line x1={pl} x2={W - pr} y1={y((win[0] + win[1]) / 2)} y2={y((win[0] + win[1]) / 2)} stroke="#6fd897" strokeDasharray="6 4" /><text x={W - pr - 4} y={y(win[1]) - 4} fill="#6fd897" fontSize={10.5} textAnchor="end">{L.winB} {f1(win[0], lang)}–{f1(win[1], lang)}°</text></>}
        {ys.map((a) => <g key={a}><line x1={pl} x2={W - pr} y1={y(a)} y2={y(a)} stroke="#2c2f36" /><text x={pl - 6} y={y(a) + 4} fill="#9a9ea6" fontSize={10} textAnchor="end">{a}°</text></g>)}
        {fl && <><line x1={x(fl[0])} x2={x(fl[0])} y1={pt} y2={H - pb} stroke="#9a9ea6" strokeDasharray="4 4" /><text x={x(fl[0]) - 5} y={pt + 10} fill="#9a9ea6" fontSize={10.5} textAnchor="end">{L.flare}</text></>}
        <polyline points={pts.map(([d, a]) => `${x(d)},${y(a)}`).join(" ")} fill="none" stroke="#f3b223" strokeWidth={2.2} />
        <circle cx={x(pts[pts.length - 1][0])} cy={y(pts[pts.length - 1][1])} r={3.5} fill="#fff" />
        {ticks.map((n) => <text key={n} x={x(n * NM)} y={H - 6} fill="#9a9ea6" fontSize={10} textAnchor="middle">{f2(n, lang)} nm</text>)}
      </svg>
      <p className="meta cap">{L.aoaD}</p>
    </>
  );
}

function PitchView({ land, ideal, lang }: { land: RunwayLanding; ideal?: number; lang: L }) {
  const L = T[lang];
  const pitch = land.pitch ?? 0, aoa = land.aoa ?? pitch, gam = pitch - aoa;
  const ox = 60, oy = 150, K = 2, Lr = 250;
  const ray = (a: number, r: number) => [q(ox + r * Math.cos(rad(a * K))), q(oy - r * Math.sin(rad(a * K)))];
  const [px, py] = ray(pitch, Lr), [gx, gy] = ray(gam, Lr);
  const NOSE = "#7cc4ff", PATH = "#6fd897", AOA = "#f3b223";
  const lab = (a: number, r: number, dy = 0) => { const [x, y] = ray(a, r); return { x: x + 8, y: y + 4 + dy }; };
  return (
    <svg viewBox="0 0 520 250" width="100%" style={{ maxHeight: 300 }}>
      <line x1={10} x2={510} y1={oy} y2={oy} stroke="#5b6170" strokeWidth={1.5} /><text x={12} y={oy + 18} fill="#9a9ea6" fontSize={11}>{L.horizon}</text><text x={12} y={22} fill="#9a9ea6" fontSize={10}>{L.x2}</text>
      {ideal !== undefined && (() => { const [ix, iy] = ray(gam + ideal, Lr - 20); return <>
        <line x1={ox} y1={oy} x2={ix} y2={iy} stroke="#fff" strokeWidth={1.5} strokeDasharray="5 4" />
        <path d={arc(ox, oy, 120, gam * K, (gam + ideal) * K)} stroke="#fff" fill="none" strokeWidth={1.8} strokeDasharray="4 3" />
        <line x1={300} x2={326} y1={18} y2={18} stroke="#fff" strokeWidth={1.5} strokeDasharray="5 4" /><text x={332} y={22} fill="#fff" fontSize={11.5}>{L.idealNose} · {L.ideal} {f1(ideal, lang)}°</text></>; })()}
      <line x1={ox} y1={oy} x2={gx} y2={gy} stroke={PATH} strokeWidth={2.2} />
      <line x1={ox} y1={oy} x2={px} y2={py} stroke={NOSE} strokeWidth={2.4} />
      <path d={arc(ox, oy, 180, 0, pitch * K)} stroke={NOSE} fill="none" strokeWidth={2} opacity={0.8} />
      <path d={arc(ox, oy, 225, gam * K, pitch * K)} stroke={AOA} fill="none" strokeWidth={3} />
      <circle cx={ox} cy={oy} r={3.5} fill="#fff" />
      <text x={12} y={240} fill="#fff" fontSize={14} fontWeight={700}>{land.kt ?? "—"} kt</text><text x={12} y={224} fill="#9a9ea6" fontSize={10}>{L.speedTd}</text>
      <text x={510} y={240} fill="#fff" fontSize={14} fontWeight={700} textAnchor="end">{Math.abs(land.fpm)} ft/min</text><text x={510} y={224} fill="#9a9ea6" fontSize={10} textAnchor="end">{L.rateTd}</text>
      <text {...lab(pitch, Lr, -4)} fill={NOSE} fontSize={13} fontWeight={600}>{L.nose} · {L.items.pitch} {f1(pitch, lang)}°</text>
      <text {...lab(gam, Lr, 6)} fill={PATH} fontSize={12.5} fontWeight={600}>{L.track} · {L.desc} {f1(gam, lang)}°</text>
      {(() => { const [x, y] = ray((gam + pitch) / 2, 232); return <text x={x + 8} y={y + 4} fill={AOA} fontSize={13} fontWeight={700}>AoA {land.aoa !== null && land.aoa !== undefined ? `${f1(aoa, lang)}°` : "—"}</text>; })()}
    </svg>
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
export function LandingTabs({ lang, greenie, landings, start }: { lang: L; greenie: React.ReactNode; landings: React.ReactNode; start?: "g" | "l" }) {
  const [tab, setTab] = useState<"g" | "l">(start ?? "g");
  return (
    <div>
      <div className="htabs ltabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "g"} className={tab === "g" ? "on" : ""} onClick={() => { setTab("g"); history.replaceState(null, "", "?t=greenie"); }}>Greenie Board</button>
        <button type="button" role="tab" aria-selected={tab === "l"} className={tab === "l" ? "on" : ""} onClick={() => { setTab("l"); history.replaceState(null, "", "?t=atterraggi"); }}>Landing Board</button>
      </div>
      <div hidden={tab !== "g"}>{greenie}</div>
      <div hidden={tab !== "l"}>{landings}</div>
    </div>
  );
}
