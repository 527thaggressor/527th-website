"use client";
// La mia Landing Board › Atterraggi / Elicotteri (Tommy 12/12/2026, preview landing-board-mia-v1/1–3): the
// pilot's runway or helicopter landings with their trend, as "La mia Greenie": average over time, items in
// their window against the squadron, where you touch (or the slide), rate at the contact, the visual circuit,
// bases and aircraft, recurring faults with advice and the trend sheet (a row opens the landing's detail).
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Dropdown } from "./Dropdown";
import { useZoom } from "./useZoom";
import { ord, type FlightLog, type LogLanding } from "@/lib/flight-log";
import type { Params } from "@/lib/stats-params";
import { LandingBoard, LMark, LandingDetail, useLandingDetail, ROUND_COLOR } from "./Landing";
import { CircuitTrend } from "./TrendCircuit";
import { RunwayMarks, rwBands, oppName } from "./LandingViews";
import { marksOf } from "@/lib/runway-marks";
import { zonesOf } from "@/lib/landing";

type L = "it" | "en";
const ITEMS: Record<"l" | "h", [string, string, string][]> = {
  l: [["rate", "Rateo di discesa", "Sink rate"], ["g", "G al contatto", "G at the contact"], ["aoa", "AoA nel finale", "AoA on final"], ["pitch", "Assetto", "Attitude"], ["drift", "Deriva", "Drift"], ["point", "Punto di contatto", "Touchdown point"], ["cl", "Asse pista", "Centreline"], ["gs", "Glideslope (ultimo miglio)", "Glideslope (last mile)"], ["loc", "Localizer (ultimo miglio)", "Localizer (last mile)"]],
  h: [["rate", "Rateo di discesa", "Sink rate"], ["g", "G al contatto", "G at the contact"], ["slide", "Scivolata", "Slide"], ["att", "Rollio e beccheggio", "Roll and pitch"], ["yaw", "Prua / traiettoria", "Heading / track"], ["hov", "Quota in hover", "Hover height"], ["hdrift", "Deriva in hover", "Hover drift"], ["hhdg", "Prua in hover", "Hover heading"], ["ang", "Angolo d'avvicinamento", "Approach angle"], ["acc", "Velocità che cala", "Slowing down"]],
};
const TIPS: Record<string, [string, string]> = {
  rate: ["Richiamata più dolce e progressiva negli ultimi 50 ft: il contatto arriva da solo, senza \"posare\" l'aereo.", "A softer, progressive flare in the last 50 ft: let the contact come, don't put the aircraft down."],
  g: ["G alti al contatto vanno con un rateo alto: richiama prima e in modo più continuo.", "High G at the contact go with a high sink rate: flare earlier and more smoothly."],
  point: ["Punta il velocity vector sull'aiming point fino alla richiamata e togli motore al momento giusto: atterrare lungo mangia pista.", "Keep the velocity vector on the aiming point until the flare and take the power off on time: landing long eats runway."],
  drift: ["Con vento al traverso togli la deriva con la pedaliera subito prima del contatto (de-crab) o vola con l'ala bassa.", "In a crosswind kick out the drift with rudder just before the contact (de-crab) or fly wing-low."],
  cl: ["Correggi l'asse presto in finale con poco bank: vicino alla pista solo piccole correzioni.", "Correct the centreline early on final with little bank: near the runway only small corrections."],
  gs: ["Tieni il velocity vector sull'aiming point: quota con il muso e velocità con il motore restando sui 3°.", "Keep the velocity vector on the aiming point: height with the nose, speed with the throttle, on 3°."],
  loc: ["Allineati presto sull'asse del localizer: nell'ultimo miglio solo piccole correzioni.", "Line up early on the localizer: in the last mile only small corrections."],
  aoa: ["Tieni l'AoA on speed in finale: è la velocità giusta per il tuo peso.", "Hold on-speed AoA on final: it's the right speed for your weight."],
  pitch: ["Assetto alto al contatto: rischi di toccare con la coda. Richiama meno e tocca prima.", "High attitude at the contact: you risk a tail strike. Flare less and touch earlier."],
  slide: ["Fermati in hover sopra il punto e annulla la deriva con il ciclico prima di scendere: si tocca senza scivolare.", "Stop in a hover over the spot and kill the drift with the cyclic before going down: touch without sliding."],
  att: ["Livella l'elicottero prima di toccare: un pattino o una ruota sola a terra porta al ribaltamento dinamico.", "Level the helicopter before touching: one skid or wheel on the ground leads to dynamic rollover."],
  yaw: ["Senza hover allinea il muso alla traiettoria prima di toccare.", "Without a hover line the nose up with the track before touching."],
  hov: ["In hover guarda lontano e fai piccole correzioni di collettivo: la quota si tiene meglio.", "In a hover look far ahead and make small collective inputs: the height holds better."],
  hdrift: ["Scegli due riferimenti fuori dal parabrezza: se si muovono, correggi subito con il ciclico.", "Pick two references outside: if they move, correct at once with the cyclic."],
  hhdg: ["Tieni la prua con piccoli colpi di pedaliera: in hover la coppia cambia a ogni correzione di collettivo.", "Hold the heading with small pedal inputs: in a hover the torque changes with every collective input."],
  ang: ["Tieni un punto fisso nel parabrezza durante l'avvicinamento: se sale o scende, l'angolo sta cambiando.", "Keep a fixed point in the windscreen on the approach: if it moves up or down, the angle is changing."],
  acc: ["Rallenta in modo continuo fino all'hover, senza ri-accelerare: decidi presto il punto d'arrivo.", "Slow down steadily to the hover, without speeding up again: choose the spot early."],
};
const T = {
  it: { none: "Nessun atterraggio nei Tacview, per ora.", noneH: "Nessun atterraggio in elicottero nei Tacview, per ora.", all: "Tutti", allF: "Tutte", day: "Giorno", night: "Notte", sess: "Sessioni", ops: "Operazioni", training: "Training", last: "Ultimi", avg: "Media voti", avgD: "giorno {d} · notte {n} · squadriglia {s}", perf: "Perfetti", perfD: "tutto in finestra · squadriglia {s}%", n: "Atterraggi", nH: "Atterraggi in elicottero", nD: "{g} riattaccate · {b} rimbalzoni", nDH: "{h} da hover · {s} senza", aim: "Sull'aiming point", aimD: "{l} lunghi · {o} fuori pista", site: "Base · campo · nave", siteD: "base = pista, piazzola, FARP, aeroporto", lastT: "Ultimo atterraggio", ago: "{n} gg fa", trend: "Media nel tempo", trendD: "{m} = voto di ogni atterraggio · linea rossa = media degli ultimi 5 · tratteggio = squadriglia.", rounds: "Tondi", hexes: "Esagoni", sq: "squadriglia", items: "Voci in finestra", itemsD: "% di atterraggi con la voce in finestra · barretta bianca = squadriglia", where: "Punti di contatto", whereD: "La pista vera dall'alto, con i marking ICAO della sua classe e le fasce del voto (Standard e parametri). Stesse proporzioni del dettaglio (in largo ×2): trascina la pista, oppure il riquadro tratteggiato sulla barra della pista intera, per vedere il resto. Colore del pallino = voto.", whereO: "Con Tutte, gli atterraggi su altre piste sono riportati su questa allineando il centro dell'aiming point e la % di metà pista: scegli una pista per vederla com'è.", wholeV: "Pista intera", scrollH: "trascina il riquadro", across: "in largo", thr: "soglia", aimP: "aiming point", tdz: "fine TDZ", fromAim: "dall'aiming point", slide: "Scivolata al contatto", slideD: "Ogni punto = un atterraggio (media dell'ultimo secondo). Pieno = da hover, vuoto = senza hover (lì avanti fino a 17 kt va bene), ▲ = oltre 8 kt avanti. Zone del contatto da hover.", fwd: "avanti", back: "indietro", lt: "sx", rt: "dx", rate: "Rateo al contatto", rateD: "ft/min · verde = finestra del velivolo, ambra un po' fuori, rosso molto fuori.", rateDH: "ft/min · verde = fino a 100, ambra un po' fuori, rosso molto fuori.", apH: "Avvicinamenti e hover", shallow: "Radente (~5°)", normal: "Normale (8–12°)", steep: "Ripido (~15°)", fromH: "Da hover", hovOk: "Hover in finestra", nights: "Di notte", grades: "Voti", gradesD: "Quanti atterraggi per ogni voto, nel periodo scelto.", quals: "Qualifiche e traguardi", qStars: "Atterraggi perfetti (stella)", qStreak: "Miglior serie in standard (voto 4 o 5)", qNow: "in corso", qNight: "Atterraggi di notte", qLast: "ultimo", qBases: "Basi diverse", qForm: "Atterraggi in formazione", q100: "Verso i 100 atterraggi", qD: "Contati su tutti i tuoi atterraggi, senza filtri.", perfG: "5", destr: "D · distrutto", basesB: "Basi", basesA: "Velivoli", bases: "Basi e velivoli", avgW: "media", perfW: "perfetti", spd: "Velocità al contatto", ga: "Riattaccate", basesD: "Dove e con quale velivolo atterri meglio: media dei voti.", faults: "Difetti ricorrenti", faultsD: "Le voci che sbagli più spesso della squadriglia, con il consiglio.", noFaults: "Nessun difetto ricorrente: continua così.", outIn: "fuori finestra in {k} atterraggi su {n}", double: "il doppio della squadriglia", more: "più della squadriglia ({s}%)", tip: "Consiglio", sheet: "Scheda andamento", sheetD: "Dal più recente. Clic su una riga: il dettaglio di quell'atterraggio.", date: "Data", grade: "Voto", ac: "Velivolo", rw: "Pista", whereC: "Dove", allIn: "tutto in finestra", bounce: "rimbalzone", field: "campo", ship: "nave", base: "base", login: "Accedi per vedere il dettaglio.", here: "atterraggi qui", tipPin: "Clic per fermare il riquadro e aprire il dettaglio.", tipOpen: "Clic su una riga: il dettaglio di quell'atterraggio.", left: "a sinistra", right: "a destra", noHov: "senza hover" },
  en: { none: "No landings in the Tacviews, for now.", noneH: "No helicopter landings in the Tacviews, for now.", all: "All", allF: "All", day: "Day", night: "Night", sess: "Sessions", ops: "Operations", training: "Training", last: "Last", avg: "Grade average", avgD: "day {d} · night {n} · squadron {s}", perf: "Perfect", perfD: "everything in its window · squadron {s}%", n: "Landings", nH: "Helicopter landings", nD: "{g} go-arounds · {b} big bounces", nDH: "{h} from a hover · {s} without", aim: "On the aiming point", aimD: "{l} long · {o} off the runway", site: "Base · field · ship", siteD: "base = runway, pad, FARP, airport", lastT: "Last landing", ago: "{n} d ago", trend: "Average over time", trendD: "{m} = grade of each landing · red line = average of the last 5 · dashed = squadron.", rounds: "Rounds", hexes: "Hexagons", sq: "squadron", items: "Items in their window", itemsD: "% of landings with the item in its window · white tick = squadron", where: "Touchdown points", whereD: "The real runway from above, with the ICAO marks of its class and the grading bands (Standards and parameters). Same proportions as the detail (across ×2): drag the runway, or the dashed box on the whole-runway bar, to see the rest. Dot colour = grade.", whereO: "With All, landings on other runways are brought onto this one by the aiming point centre and the % of half the width: pick a runway to see it as it is.", wholeV: "Whole runway", scrollH: "drag the box", across: "across", thr: "threshold", aimP: "aiming point", tdz: "end of TDZ", fromAim: "from the aiming point", slide: "Slide at the contact", slideD: "Each dot = a landing (average of the last second). Filled = from a hover, empty = without one (there forward up to 17 kt is fine), ▲ = over 8 kt forward. Zones of a contact from a hover.", fwd: "forward", back: "back", lt: "L", rt: "R", rate: "Rate at the contact", rateD: "ft/min · green = the aircraft's window, amber a little out, red well out.", rateDH: "ft/min · green = up to 100, amber a little out, red well out.", apH: "Approaches and hover", shallow: "Shallow (~5°)", normal: "Normal (8–12°)", steep: "Steep (~15°)", fromH: "From a hover", hovOk: "Hover in its window", nights: "At night", grades: "Grades", gradesD: "How many landings for each grade, in the chosen period.", quals: "Qualifications and milestones", qStars: "Perfect landings (star)", qStreak: "Best streak in standard (grade 4 or 5)", qNow: "current", qNight: "Night landings", qLast: "last", qBases: "Different bases", qForm: "Formation landings", q100: "Towards 100 landings", qD: "Counted on all your landings, without filters.", perfG: "5", destr: "D · destroyed", basesB: "Bases", basesA: "Aircraft", bases: "Bases and aircraft", avgW: "average", perfW: "perfect", spd: "Speed at the contact", ga: "Go-arounds", basesD: "Where and with which aircraft you land best: grade average.", faults: "Recurring faults", faultsD: "The items you get wrong more often than the squadron, with advice.", noFaults: "No recurring faults: keep it up.", outIn: "out of its window in {k} landings of {n}", double: "twice the squadron", more: "more than the squadron ({s}%)", tip: "Advice", sheet: "Trend sheet", sheetD: "Newest first. Click a row: that landing's detail.", date: "Date", grade: "Grade", ac: "Aircraft", rw: "Runway", whereC: "Where", allIn: "everything in its window", bounce: "big bounce", field: "field", ship: "ship", base: "base", login: "Sign in to see the detail.", here: "landings here", tipPin: "Click to hold the box and open the detail.", tipOpen: "Click a line: that landing's detail.", left: "left", right: "right", noHov: "without a hover" },
};

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const avg = (xs: LogLanding[]) => { const g = xs.filter((x) => !x.ga && x.pts !== null); return g.length ? g.reduce((a, x) => a + (x.pts ?? 0), 0) / g.length : null; };

export function MyLanding({ log, me, lang, params, heli }: { log: FlightLog; me: string; lang: L; params: Params; heli?: boolean }) {
  const L = T[lang], en = lang === "en";
  const fmt = (v: number | null) => (v === null ? "—" : v.toLocaleString(en ? "en-GB" : "it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const [dn, setDn] = useState<"" | "d" | "n">("");
  const [ses, setSes] = useState<"" | "ops" | "training">("");
  const [n, setN] = useState(20);
  const [ba, setBa] = useState<"b" | "a">("b");
  const d = useLandingDetail(log);
  const p = log.pilots.findIndex((x) => x.id === me);
  const keep = (x: LogLanding) => !!x.heli === !!heli && (!dn || (dn === "n") === !!x.night) && (!ses || (ses === "training") === (log.events[x.e]?.kind === "training"));
  const allRows = (log.landings ?? []).filter(keep);
  const mineAll = allRows.filter((x) => x.p === p).sort((a, b) => ord(a) - ord(b));
  const mineGA = mineAll.slice(n ? -n : 0);
  const mine = mineGA.filter((x) => !x.ga);
  const all = allRows.filter((x) => !x.ga);
  const items = ITEMS[heli ? "h" : "l"];
  const chip = <V extends string | number>(v: V, cur: V, set: (v: V) => void, t: string) => <button type="button" className={cur === v ? "on" : ""} onClick={() => set(v)}>{t}</button>;
  if (p < 0 || !(log.landings ?? []).some((x) => x.p === p && !!x.heli === !!heli && !x.ga)) return <p className="meta">{heli ? L.noneH : L.none}</p>;
  const sq = avg(all);
  const trend = mine.map((_, i) => avg(mine.slice(Math.max(0, i - 4), i + 1)) ?? 0);
  const W = 640, H = 200, tx = (i: number) => 36 + (i / Math.max(1, mine.length - 1)) * (W - 50), ty = (v: number) => H - 26 - ((v - 1) / 4) * (H - 46);
  const inWin = (xs: LogLanding[], k: string) => { const ys = xs.filter((x) => x.it?.[k] !== undefined); return { n: ys.length, ok: ys.filter((x) => x.it![k] === 0).length }; };
  const dateOf = (x: LogLanding) => new Date(log.events[x.e]?.date ?? x.at).toLocaleDateString(en ? "en-GB" : "it-IT", { day: "numeric", month: "numeric" });
  const last = mine[mine.length - 1];
  const daysAgo = last ? Math.max(0, Math.round((Date.now() - new Date(log.events[last.e]?.date ?? last.at).getTime()) / 86_400_000)) : 0;
  const faults = items.map(([k, it, enN]) => { const m = inWin(mine, k), s = inWin(all, k); const r = m.n ? (m.n - m.ok) / m.n : 0, sr = s.n ? (s.n - s.ok) / s.n : 0; return { k, t: en ? enN : it, r, sr, bad: m.n - m.ok, n: m.n }; })
    .filter((f) => f.n >= 3 && f.r >= 0.25 && f.r > f.sr).sort((a, b) => b.r - a.r).slice(0, 4);
  const byAc = [...new Set(mine.map((r) => r.ac))].map((ac) => { const xs = mine.filter((r) => r.ac === ac); return { ac, n: xs.length, a: avg(xs), st: pct(xs.filter((x) => x.star).length, xs.length) }; });
  const byBase = [...new Set(mine.filter((r) => r.base).map((r) => r.base!))].map((b) => { const xs = mine.filter((r) => r.base === b); return { b, n: xs.length, a: avg(xs) }; }).sort((x, y) => y.n - x.n).slice(0, 4);
  const kts = mine.map((r) => r.kt).filter((v): v is number => v !== undefined);
  const bins = heli ? [0, 50, 100, 150, 250, 400, 600] : [0, 100, 200, 300, 400, 500, 700];
  const fpm = (x: LogLanding) => Math.abs(x.fpm ?? 0);
  const hist = bins.map((b, i) => ({ b, n: mine.filter((r) => r.fpm !== undefined && fpm(r) >= b && (i === bins.length - 1 || fpm(r) < bins[i + 1])).length }));
  const maxH = Math.max(1, ...hist.map((x) => x.n));
  const bar = (v: number, sv: number) => <><span className="bar"><i style={{ width: `${v}%`, background: v >= 80 ? "#1d8f4a" : v >= 50 ? "#c99a1c" : "#b3202f" }} /><em style={{ left: `${sv}%` }} /></span><b>{v}%</b><small className="meta">/ {sv}%</small></>;
  // Grades and milestones (Tommy 19/12, as La mia Greenie): grades in the chosen period, milestones on every landing.
  const gradesL = [5, 4, 3, 2, 1, 0].map((v) => ({ k: v, t: v === 5 ? L.perfG : v === 0 ? L.destr : String(v), c: v === 0 ? "#3a3b40" : ROUND_COLOR[v][0], n: mine.filter((x) => (x.crash ? 0 : x.pts) === v).length })), maxGL = Math.max(1, ...gradesL.map((g) => g.n));
  const allLand = (log.landings ?? []).filter((x) => x.p === p && !!x.heli === !!heli && !x.ga).sort((a, b) => ord(a) - ord(b));
  const stars = allLand.filter((x) => x.star).length, nightsAll = allLand.filter((x) => x.night);
  const streak = allLand.reduce((s, x) => { const now = (x.pts ?? 0) >= 4 && !x.crash ? s.now + 1 : 0; return { now, best: Math.max(s.best, now) }; }, { now: 0, best: 0 });
  const basesAll = new Set(allLand.map((x) => x.base).filter(Boolean)).size, formAll = allLand.filter((x) => x.fm).length;
  const name = (k: string) => { const i = items.find((x) => x[0] === k); return i ? (en ? i[2] : i[1]) : k; };
  return (
    <div className="stx mygr">
      <LandingBoard log={log} lang={lang} params={params} only={me} heli={heli} last={n || 20} />
      <div className="schips">
        {chip<"" | "d" | "n">("", dn, setDn, L.all)}{chip<"" | "d" | "n">("d", dn, setDn, L.day)}{chip<"" | "d" | "n">("n", dn, setDn, L.night)}
        <span className="lab mglab">{L.sess}</span>{chip<"" | "ops" | "training">("", ses, setSes, L.allF)}{chip<"" | "ops" | "training">("ops", ses, setSes, L.ops)}{chip<"" | "ops" | "training">("training", ses, setSes, L.training)}
        <span className="lab mglab">{L.last}</span>{[10, 20, 50, 0].map((x) => <span key={x}>{chip(x, n, setN, x ? `${x}` : L.all)}</span>)}
      </div>
      <div className="skp">
        <div><b>{fmt(avg(mine))}</b><span>{L.avg}</span><small>{L.avgD.replace("{d}", fmt(avg(mine.filter((x) => !x.night)))).replace("{n}", fmt(avg(mine.filter((x) => x.night)))).replace("{s}", fmt(sq))}</small></div>
        <div><b>{pct(mine.filter((x) => x.star).length, mine.length)}%</b><span>{L.perf}</span><small>{L.perfD.replace("{s}", String(pct(all.filter((x) => x.star).length, all.length)))}</small></div>
        <div><b>{mine.length}</b><span>{heli ? L.nH : L.n}</span><small>{heli ? L.nDH.replace("{h}", String(mine.filter((x) => x.hk === "hover").length)).replace("{s}", String(mine.filter((x) => x.hk !== "hover").length)) : L.nD.replace("{g}", String(mineGA.filter((x) => x.ga).length)).replace("{b}", String(mine.filter((x) => x.big).length))}</small></div>
        {heli ? <div><b>{mine.filter((x) => !x.site).length} · {mine.filter((x) => x.site === "field").length} · {mine.filter((x) => x.site === "ship").length}</b><span>{L.site}</span><small>{L.siteD}</small></div>
          : <div><b>{pct(mine.filter((x) => x.it?.point === 0).length, mine.filter((x) => x.it?.point !== undefined).length)}%</b><span>{L.aim}</span><small>{L.aimD.replace("{l}", String(mine.filter((x) => x.long).length)).replace("{o}", String(mine.filter((x) => x.off).length))}</small></div>}
        <div><b>{L.ago.replace("{n}", String(daysAgo))}</b><span>{L.lastT}</span><small>{last ? `${dateOf(last)} · ${log.events[last.e]?.title ?? ""}` : ""}</small></div>
      </div>
      <div className="mg2">
        <div className="swrap pad"><h3>{L.trend}</h3>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={L.trend}>
            {[1, 2, 3, 4, 5].map((v) => <g key={v}><line x1={36} x2={W - 10} y1={ty(v)} y2={ty(v)} stroke="#33353b" /><text x={8} y={ty(v) + 4} fill="#8b8d94" fontSize="12">{v}</text></g>)}
            {sq !== null && <><line x1={36} x2={W - 10} y1={ty(sq)} y2={ty(sq)} stroke="#cacaca" strokeDasharray="5 4" /><text x={W - 12} y={ty(sq) - 5} fill="#cacaca" fontSize="11" textAnchor="end">{L.sq} {fmt(sq)}</text></>}
            {mine.map((x, i) => { const v = Math.max(1, x.pts ?? 1), col = ROUND_COLOR[v][0]; return heli ? <polygon key={x.id} points={[[-5, 0], [-2.5, -4.3], [2.5, -4.3], [5, 0], [2.5, 4.3], [-2.5, 4.3]].map(([a, b]) => `${tx(i) + a},${ty(v) + b}`).join(" ")} fill={col} /> : <circle key={x.id} cx={tx(i)} cy={ty(v)} r={4.5} fill={col} />; })}
            <polyline fill="none" stroke="#ec1b30" strokeWidth={2.2} points={trend.map((v, i) => `${tx(i)},${ty(Math.max(1, v))}`).join(" ")} />
            {mine.length > 0 && <><text x={36} y={H - 6} fill="#8b8d94" fontSize="11">{dateOf(mine[0])}</text><text x={W - 10} y={H - 6} fill="#8b8d94" fontSize="11" textAnchor="end">{dateOf(mine[mine.length - 1])}</text></>}
          </svg>
          <p className="cap">{L.trendD.replace("{m}", heli ? L.hexes : L.rounds)}</p>
        </div>
        <div className="swrap pad"><h3>{L.items}</h3><p className="cap" style={{ marginTop: 0 }}>{L.itemsD}</p>
          {items.map(([k]) => { const m = inWin(mine, k), s = inWin(all, k); if (!m.n) return null; return <div key={k} className="sbar mlb">{<span>{name(k)}</span>}{bar(pct(m.ok, m.n), pct(s.ok, s.n))}</div>; })}
        </div>
      </div>
      {!heli && <CircuitTrend all={all} mine={mine} params={params} lang={lang} />}
      {!heli && <TouchAll rows={mine} L={L} log={log} en={en} onOpen={d.show} P={params} />}
      <div className={heli ? "mg3" : "mg2 eq"}>
        {heli && <SlideAll rows={mine} L={L} log={log} en={en} onOpen={d.show} />}
        <div className="swrap pad"><h3>{L.rate}</h3>
          {hist.map((x, i) => <div key={x.b} className="sbar"><span>{i === hist.length - 1 ? `≥ ${x.b}` : `${x.b}–${bins[i + 1]}`}</span><span className="bar"><i style={{ width: `${(x.n / maxH) * 100}%`, background: heli ? (x.b < 100 ? "#1d8f4a" : x.b < 250 ? "#c99a1c" : "#b3202f") : (x.b >= 100 && x.b < 400 ? "#1d8f4a" : x.b < 600 ? "#c99a1c" : "#b3202f") }} /></span><b>{x.n}</b></div>)}
          <p className="cap">{heli ? L.rateDH : L.rateD}</p></div>
        {heli ? <div className="swrap pad"><h3>{L.apH}</h3>
          <table className="kv"><tbody>
            <tr><td>{L.shallow}</td><td>{mine.filter((x) => x.ang === "shallow").length}</td></tr>
            <tr><td>{L.normal}</td><td>{mine.filter((x) => x.ang === "normal").length}</td></tr>
            <tr><td>{L.steep}</td><td>{mine.filter((x) => x.ang === "steep").length}</td></tr>
            <tr><td>{L.fromH}</td><td>{pct(mine.filter((x) => x.hk === "hover").length, mine.length)}%</td></tr>
            <tr><td>{L.hovOk}</td><td className="ev-ok">{pct(mine.filter((x) => x.it?.hov === 0 && x.it?.hdrift === 0).length, mine.filter((x) => x.it?.hov !== undefined).length)}%</td></tr>
            <tr><td>{L.nights}</td><td>{mine.filter((x) => x.night).length}</td></tr>
          </tbody></table></div>
          : <><div className="swrap pad"><h3>{L.grades}</h3>{gradesL.map((g) => <div key={g.k} className="sbar"><span>{g.t}</span><span className="bar"><i style={{ width: `${(g.n / maxGL) * 100}%`, background: g.c }} /></span><b>{g.n}</b></div>)}
            <p className="cap">{L.gradesD}</p></div>
          <div className="swrap pad"><h3>{L.quals}</h3>
          <table className="kv"><tbody>
            <tr><td>{L.qStars}</td><td className={stars ? "ev-ok" : ""}>{stars}</td></tr>
            <tr><td>{L.qStreak}</td><td>{streak.best}{streak.now ? ` · ${L.qNow} ${streak.now}` : ""}</td></tr>
            <tr><td>{L.qNight}</td><td>{nightsAll.length}{nightsAll.length ? ` · ${L.qLast} ${dateOf(nightsAll[nightsAll.length - 1])}` : ""}</td></tr>
            <tr><td>{L.qBases}</td><td>{basesAll}</td></tr>
            <tr><td>{L.qForm}</td><td>{formAll}</td></tr>
            <tr><td>{L.q100}</td><td>{allLand.length}/100</td></tr>
          </tbody></table><p className="cap">{L.qD}</p></div>
          <div className="swrap pad"><h3 className="tgh">{L.bases}<span className="schips">{chip<"b" | "a">("b", ba, setBa, L.basesB)}{chip<"b" | "a">("a", ba, setBa, L.basesA)}</span></h3>
          <table className="kv"><tbody>
            {ba === "b" && byBase.map((x) => <tr key={x.b}><td>{x.b} · {x.n}</td><td>{L.avgW} <span className={x.a !== null && x.a >= 4 ? "ev-ok" : "ev-warn"}>{fmt(x.a)}</span></td></tr>)}
            {ba === "a" && byAc.map((a) => <tr key={a.ac}><td>{a.ac} · {a.n}</td><td>{L.avgW} {fmt(a.a)} · {a.st}% {L.perfW}</td></tr>)}
            <tr><td>{L.spd}</td><td>{kts.length ? `${Math.round(kts.reduce((a, x) => a + x, 0) / kts.length)} kt (${Math.min(...kts)}–${Math.max(...kts)})` : "—"}</td></tr>
            <tr><td>{L.ga}</td><td>{mineGA.filter((x) => x.ga).length}</td></tr>
            <tr><td>{L.nights}</td><td>{mine.filter((x) => x.night).length} · {L.avgW} {fmt(avg(mine.filter((x) => x.night)))}</td></tr>
          </tbody></table><p className="cap">{L.basesD}</p></div></>}
      </div>
      <div className="swrap pad faults"><h3>{L.faults}</h3><p className="cap" style={{ marginTop: 0 }}>{L.faultsD}</p>
        {faults.length ? <ul>{faults.map((f) => <li key={f.k}><b>{f.t}</b> {L.outIn.replace("{k}", String(f.bad)).replace("{n}", String(f.n))}{f.sr > 0 && f.r >= f.sr * 2 ? `: ${L.double}` : f.sr > 0 ? `: ${L.more.replace("{s}", String(Math.round(f.sr * 100)))}` : ""}. {TIPS[f.k] && <span className="meta">{L.tip}: {TIPS[f.k][en ? 1 : 0]}</span>}</li>)}</ul> : <p className="meta">{L.noFaults}</p>}
      </div>
      <div className="swrap pad"><h3>{L.sheet}</h3><p className="cap" style={{ marginTop: 0 }}>{L.sheetD}</p>
        <table className="stbl natops"><thead><tr><th>{L.date}</th><th>{L.grade}</th><th>{L.ac}</th><th>{heli ? L.whereC : L.rw}</th><th>ft/min</th><th>{en ? "Out of window" : "Fuori finestra"}</th></tr></thead>
          <tbody>{[...mine].reverse().map((x) => { const out = items.filter(([k]) => (x.it?.[k] ?? 0) > 0); return (
            <tr key={x.id} onClick={() => d.show(x)} style={{ cursor: "pointer" }}><td>{dateOf(x)}</td><td><LMark l={x} hex={heli} /></td><td>{x.ac}</td>
              <td>{heli ? (x.site === "field" ? L.field : x.site === "ship" ? L.ship : x.place || L.base) : x.place}</td><td className={(x.it?.rate ?? 0) === 0 ? "ev-ok" : x.it?.rate === 1 ? "ev-warn" : "ev-bad"}>{x.fpm !== undefined ? fpm(x) : "—"}</td>
              <td>{out.length ? out.map(([k]) => <span key={k} className={x.it![k] === 1 ? "ev-warn" : "ev-bad"} style={{ marginRight: 10 }}>{name(k).toLowerCase()}</span>) : <span className="ev-ok">{L.allIn}</span>}{x.big ? <span className="ev-bad"> {L.bounce}</span> : null}</td></tr>); })}</tbody></table>
      </div>
      {d.msg === "login" && <p className="meta">{L.login}</p>}
      {d.open && <LandingDetail o={d.open} lang={lang} onClose={() => d.setOpen(null)} />}
    </div>
  );
}

type TL = (typeof T)["it"];
type Hov = { x: number; y: number; ids: string[]; pin?: boolean };

/** The dots under the pointer (within a few pixels, so the ones on top of each other come together),
 *  their data in a box; a click pins it and its lines open each landing's detail (Tommy 12/12). */
function useHover(pos: Map<string, [number, number]>, toSvg: (cx: number, cy: number) => { x: number; y: number }) {
  const [hov, setHov] = useState<Hov | null>(null);
  const near = (e: React.PointerEvent | React.MouseEvent) => { const p = toSvg(e.clientX, e.clientY); return { p, ids: [...pos.entries()].filter(([, [x, y]]) => Math.hypot(x - p.x, y - p.y) <= 9).sort((a, b) => Math.hypot(a[1][0] - p.x, a[1][1] - p.y) - Math.hypot(b[1][0] - p.x, b[1][1] - p.y)).map(([id]) => id) }; };
  const ev = {
    onPointerMove: (e: React.PointerEvent) => { if (hov?.pin || e.buttons) return; const { p, ids } = near(e); setHov(ids.length ? { x: p.x, y: p.y, ids } : null); },
    onClick: (e: React.MouseEvent) => { const { p, ids } = near(e); setHov(ids.length ? { x: p.x, y: p.y, ids, pin: true } : null); },
    onPointerLeave: () => { if (!hov?.pin) setHov(null); },
  };
  return { hov, setHov, ev };
}

/** The hover box: drawn over the page (a portal on the body), so the card's edges and its sideways
 *  scroll never cut it (Tommy 12/12/2026). Anchored on the dot, turned towards the room left. */
function Tip({ hov, rows, W, H, L, log, en, onOpen, line, el }: { hov: Hov; rows: LogLanding[]; W: number; H: number; L: TL; log: FlightLog; en: boolean; onOpen: (x: LogLanding) => void; line: (x: LogLanding) => string; el: SVGSVGElement | null }) {
  if (!el || typeof document === "undefined") return null;
  const r = el.getBoundingClientRect(), px = r.left + (hov.x / W) * r.width, py = r.top + (hov.y / H) * r.height;
  const xs = hov.ids.map((id) => rows.find((r) => r.id === id)!).filter(Boolean);
  const date = (x: LogLanding) => new Date(log.events[x.e]?.date ?? x.at).toLocaleDateString(en ? "en-GB" : "it-IT", { day: "numeric", month: "numeric", year: "2-digit" });
  return createPortal(<div className={`ztip${hov.pin ? " pin" : ""}`} style={{ left: px + window.scrollX, top: py + window.scrollY, transform: `translate(${px > window.innerWidth * 0.6 ? "-100%" : "0"}, ${py > window.innerHeight * 0.6 ? "-100%" : "0"})` }}>
    {xs.length > 1 && <b className="ztn">{xs.length} {L.here}</b>}
    {xs.slice(0, 8).map((x) => <button key={x.id} type="button" onClick={() => onOpen(x)}><span className="zg" style={{ background: ROUND_COLOR[Math.max(1, x.pts ?? 1)][0] }}>{x.crash ? "D" : x.pts}</span>
      <span><b>{date(x)}</b> · {log.events[x.e]?.title ?? ""}<br />{line(x)}</span></button>)}
    {xs.length > 8 && <small className="meta">+{xs.length - 8}</small>}
    <small className="meta">{hov.pin ? L.tipOpen : L.tipPin}</small>
  </div>, document.body);
}

/** Filters of the chart: runway (or where) and aircraft, only when there is more than one. */
function useFilt(rows: LogLanding[], key: (x: LogLanding) => string | undefined) {
  const [pl, setPl] = useState(""), [ac, setAc] = useState("");
  const pls = [...new Set(rows.map(key).filter((v): v is string => !!v))].sort(), acs = [...new Set(rows.map((x) => x.ac))].sort();
  const keep = rows.filter((x) => (!pl || key(x) === pl) && (!ac || x.ac === ac));
  const bar = (L: TL, plL: string, plAll?: string) => (pls.length > 1 || acs.length > 1) && <div className="sfilt zf">
    {pls.length > 1 && <span className="sf"><span className="lab">{plL}</span><Dropdown label={plL} value={pl} onChange={setPl} items={[{ v: "", t: plAll ?? L.all }, ...pls.map((v) => ({ v, t: v }))]} /></span>}
    {acs.length > 1 && <span className="sf"><span className="lab">{L.ac}</span><Dropdown label={L.ac} value={ac} onChange={setAc} items={[{ v: "", t: L.all }, ...acs.map((v) => ({ v, t: v }))]} /></span>}</div>;
  return { keep, bar };
}

/** Where you touch: the real runway (ICAO marks of its class) whole or around the aiming point, every
 *  touchdown on it; landings on other runways are brought onto it by their aiming point and the % of
 *  half the width. Zoom, filters, hover (Tommy 12/12/2026). */
function TouchAll({ rows, L, log, en, onOpen, P }: { rows: LogLanding[]; L: TL; log: FlightLog; en: boolean; onOpen: (x: LogLanding) => void; P: Params }) {
  const F = useFilt(rows.filter((r) => r.al !== undefined && r.rl), (x) => x.place);
  const xs = F.keep, lang: L = en ? "en" : "it";
  const ref = [...xs].sort((a, b) => b.at - a.at)[0] ?? rows.find((r) => r.rl);
  const [len, wid, aim, tdz] = ref?.rl ?? [2500, 45, 450, 900];
  // One scale, the detail's (across ×2): the window around the aiming point fills the card, the rest
  // of the runway scrolls sideways (Tommy 12/12/2026: proportions stay true).
  const z = zonesOf(len, P), W = 1140, a0 = Math.max(-150, aim - 300), a1 = Math.min(len + 60, Math.max(tdz + 150, aim + z.l + 200));
  const Z0 = -150, Z1 = len + 60, sx = (W - 40) / (a1 - a0), sy = 2 * sx, half = wid / 2;
  const TW = Math.round(40 + (Z1 - Z0) * sx), H = Math.round(wid * sy + 138), yc = 74 + (wid * sy) / 2;
  const Z = useZoom(TW, H, 20), cid = useId().replace(/:/g, "");
  const sc = useRef<HTMLDivElement>(null), drag = useRef<{ x: number; l: number } | null>(null);
  const [vis, setVis] = useState<[number, number]>([a0, a1]);
  const seen = () => { const e = sc.current; if (!e) return; const m = (px: number) => Z0 + ((px / e.scrollWidth) * TW - 20) / sx; setVis([m(e.scrollLeft), m(e.scrollLeft + e.clientWidth)]); };
  const goTo = (m: number) => { const e = sc.current; if (!e) return; e.scrollLeft = ((20 + (m - Z0) * sx) / TW) * e.scrollWidth - e.clientWidth / 2; seen(); };
  useEffect(() => { const e = sc.current; if (e) { e.scrollLeft = ((20 + (a0 - Z0) * sx) / TW) * e.scrollWidth; seen(); } }, [ref?.place, len]); // eslint-disable-line react-hooks/exhaustive-deps
  const X = (a: number) => Z.zx(20 + (a - Z0) * sx), Y = (c: number) => Z.zy(yc + c * sy);
  const pos = new Map(xs.map((r) => [r.id, [X(Math.max(Z0, Math.min(Z1, aim + r.al!))), Y(Math.max(-1.5, Math.min(1.5, r.cr ?? 0)) * half)] as [number, number]]));
  const H2 = useHover(pos, Z.toSvg);
  useEffect(() => { H2.setHov(null); }, [Z.k]); // eslint-disable-line react-hooks/exhaustive-deps
  const others = xs.some((r) => r.place !== ref?.place);
  const by = Y(-half) - 22, seg = rwBands(len, aim, tdz, P, Z0, Z1, lang), end = len;
  const ticks: number[] = []; for (let t = 0; t <= len; t += t < 1200 ? 150 : 300) ticks.push(t);
  const OW = W - 40, ox = (m: number) => 20 + ((m - Z0) / (Z1 - Z0)) * OW;
  // The dashed box on the whole-runway bar is the scrollbar: drag it (or tap the bar) to move the runway.
  const ovDrag = useRef<number | null>(null);
  const ovM = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); return Z0 + ((((e.clientX - r.left) / r.width) * W - 20) / OW) * (Z1 - Z0); };
  const mid = () => { const e = sc.current; return { x: e ? ((e.scrollLeft + e.clientWidth / 2) / e.scrollWidth) * TW : TW / 2, y: H / 2 }; };
  const line = (r: LogLanding) => `${r.place ?? ""} · ${r.ac}\n${r.al! >= 0 ? "+" : "−"}${Math.abs(r.al!)} m ${L.fromAim} · ${Math.round(Math.abs(r.cr ?? 0) * 100)}% ${(r.cr ?? 0) < 0 ? L.left : L.right} · ${Math.abs(r.fpm ?? 0)} ft/min`;
  return (
    <details className="swrap pad foldh"><summary>{L.where}</summary>{F.bar(L, L.rw, L.allF)}
      <svg className="zover" viewBox={`0 0 ${W} 40`} width="100%" role="img" aria-label={L.wholeV} style={{ touchAction: "none", cursor: "grab" }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const m = ovM(e), c = (vis[0] + vis[1]) / 2, inBox = m >= vis[0] && m <= vis[1]; ovDrag.current = inBox ? m - c : 0; if (!inBox) goTo(m); }}
        onPointerMove={(e) => { if (ovDrag.current !== null) goTo(ovM(e) - ovDrag.current); }}
        onPointerUp={() => { ovDrag.current = null; }} onPointerCancel={() => { ovDrag.current = null; }}>
        <rect x={ox(0)} y={8} width={ox(len) - ox(0)} height={9} fill="#3b3d44" />
        {seg.slice(1, 6).map(([a, b, c], k) => b > a && <rect key={k} x={ox(a)} y={8} width={ox(b) - ox(a)} height={9} fill={c} />)}
        {xs.map((r) => <circle key={r.id} cx={ox(aim + r.al!)} cy={12.5} r={2.4} fill="#fff" />)}
        <rect x={ox(Math.max(Z0, vis[0]))} y={3} width={Math.max(4, ox(Math.min(Z1, vis[1])) - ox(Math.max(Z0, vis[0])))} height={19} fill="none" stroke="#9a9ea6" strokeDasharray="3 3" />
        <text x={W - 20} y={37} fill="#9a9ea6" fontSize={10.5} textAnchor="end">{ref ? `${ref.place} · ` : ""}{L.wholeV} {len.toLocaleString(en ? "en-GB" : "it-IT")} × {wid} m · {L.across} ×2 · {L.scrollH}</text>
      </svg>
      <div className="zwrap">{Z.controls(en, mid)}
        <div className="zscroll" ref={sc} onScroll={() => { seen(); if (H2.hov) H2.setHov(null); }}>
          <div style={{ position: "relative", width: `${(TW / W) * 100}%` }}>
            <svg viewBox={`0 0 ${TW} ${H}`} width="100%" role="img" aria-label={L.where} {...Z.bind} style={{ ...Z.bind.style, touchAction: Z.k > 1 ? "none" : "pan-x pan-y", cursor: Z.k > 1 ? "grab" : "ew-resize" }}
              onPointerDown={(e) => { Z.bind.onPointerDown(e); if (Z.k === 1 && e.pointerType === "mouse") drag.current = { x: e.clientX, l: sc.current?.scrollLeft ?? 0 }; }}
              onPointerUp={(e) => { Z.bind.onPointerUp(e); drag.current = null; }}
              onPointerMove={(e) => { Z.bind.onPointerMove(e); if (drag.current && sc.current && e.buttons & 1) { sc.current.scrollLeft = drag.current.l - (e.clientX - drag.current.x); return; } H2.ev.onPointerMove(e); }}
              onClick={H2.ev.onClick} onPointerLeave={(e) => { Z.bind.onPointerLeave(e); drag.current = null; H2.ev.onPointerLeave(); }}>
              <defs><clipPath id={cid}><rect width={TW} height={H - 16} /></clipPath></defs>
              <rect width={TW} height={H} fill="#22271f" />
              <g clipPath={`url(#${cid})`}>
                <RunwayMarks len={len} wid={wid} aim={aim} name={ref?.rn ?? ""} end={end} Z1={Z1} X={X} Y={Y} fs={Math.min(9 * sx * 1.35, 22) * Z.k} dashTo={len - 36 - marksOf(len).thL} />
                <RunwayMarks opp len={len} wid={wid} aim={marksOf(len).aim} name={oppName(ref?.rn ?? "")} end={len} Z1={Z1} X={(a) => X(len - a)} Y={(c) => Y(-c)} fs={Math.min(9 * sx * 1.35, 22) * Z.k} dashTo={0} />
                {seg.map(([a, b, c, t], k) => b > a && <g key={k}><rect x={X(a)} y={by} width={X(b) - X(a)} height={7} fill={c} />{X(b) - X(a) > 70 && <text x={(X(a) + X(b)) / 2} y={by - 5} fill={c === "#55575f" ? "#9a9ea6" : c} fontSize={10.5} textAnchor="middle">{t}</text>}</g>)}
                {[0, tdz].map((a) => <line key={a} x1={X(a)} x2={X(a)} y1={by} y2={Y(half) + 4} stroke="#fff" strokeWidth={1.1} strokeDasharray="4 4" />)}
                <line x1={X(aim)} x2={X(aim)} y1={by + 7} y2={Y(half) + 4} stroke="#6fd897" strokeWidth={1} strokeDasharray="2 3" />
                <text x={X(0)} y={Y(half) + 16} fill="#fff" fontSize={10.5} textAnchor="middle">{L.thr}</text>
                <text x={X(aim)} y={Y(half) + 16} fill="#fff" fontSize={10.5} textAnchor="middle">{L.aimP} · {aim} m</text>
                <text x={X(tdz)} y={Y(half) + 16} fill="#fff" fontSize={10.5} textAnchor="middle">{L.tdz} · {tdz} m</text>
                {xs.map((r) => { const [px, py] = pos.get(r.id)!; const on = H2.hov?.ids.includes(r.id); return <circle key={r.id} cx={px} cy={py} r={on ? 6 : 4.5} fill={ROUND_COLOR[Math.max(1, r.pts ?? 1)][0]} stroke={on ? "#fff" : "#000"} strokeWidth={on ? 1.6 : 0.7} />; })}
                {ticks.map((a) => <text key={a} x={X(a)} y={H - 22} fill="#9a9ea6" fontSize={10} textAnchor="middle">{a} m</text>)}
              </g>
              {Z.k > 1 && <text x={mid().x} y={H - 4} fill="#9a9ea6" fontSize={10.5} textAnchor="middle">zoom ×{Z.k.toFixed(1).replace(".0", "")}</text>}
            </svg>
            {H2.hov && <Tip hov={H2.hov} rows={xs} W={TW} H={H} L={L} log={log} en={en} onOpen={onOpen} line={line} el={Z.bind.ref.current} />}
          </div>
        </div>
      </div>
      <p className="cap">{L.whereD}{others ? ` ${L.whereO}` : ""}</p></details>
  );
}

/** Every slide at the contact on the top view, with the zones of a hover landing; filters and hover. */
function SlideAll({ rows, L, log, en, onOpen }: { rows: LogLanding[]; L: TL; log: FlightLog; en: boolean; onOpen: (x: LogLanding) => void }) {
  const F = useFilt(rows.filter((r) => r.sv), (x) => (x.site === "field" ? L.field : x.site === "ship" ? L.ship : x.place || L.base));
  const xs = F.keep;
  const S = 240, c = S / 2, k = (S / 2 - 30) / 8, Z = useZoom(S, S, 6);
  const X = (v: number) => Z.zx(v), Y = (v: number) => Z.zy(v);
  const ell = (l: number, f: number, b: number, col: string, op: number) => { const pts: string[] = []; for (let a = 0; a <= 360; a += 6) { const r = (a * Math.PI) / 180, vx = Math.sin(r), vy = Math.cos(r); pts.push(`${X(c + vx * l * k)},${Y(c - vy * (vy > 0 ? f : b) * k)}`); } return <polygon points={pts.join(" ")} fill={col} fillOpacity={op} stroke={col} strokeDasharray="3 3" />; };
  const pos = new Map(xs.map((r) => { const [f, s] = r.sv!; return [r.id, [X(c + Math.max(-8, Math.min(8, s)) * k), Y(c - Math.max(-8, Math.min(8, f)) * k)] as [number, number]]; }));
  const H2 = useHover(pos, Z.toSvg);
  useEffect(() => { H2.setHov(null); }, [Z.k]); // eslint-disable-line react-hooks/exhaustive-deps
  const line = (r: LogLanding) => { const [f, s] = r.sv!; return `${r.site === "field" ? L.field : r.site === "ship" ? L.ship : r.place || L.base} · ${r.ac}\n${f >= 0 ? L.fwd : L.back} ${Math.abs(f).toFixed(1)} kt · ${s >= 0 ? L.rt : L.lt} ${Math.abs(s).toFixed(1)} kt · ${r.hk === "hover" ? L.fromH.toLowerCase() : L.noHov}`; };
  return (
    <div className="swrap pad"><h3>{L.slide}</h3>{F.bar(L, L.whereC)}
      <div className="zwrap" style={{ maxWidth: 300, margin: "0 auto" }}>{Z.controls(en)}
        <svg viewBox={`0 0 ${S} ${S}`} width="100%" role="img" aria-label={L.slide} {...Z.bind} onPointerMove={(e) => { Z.bind.onPointerMove(e); H2.ev.onPointerMove(e); }} onClick={H2.ev.onClick} onPointerLeave={(e) => { Z.bind.onPointerLeave(e); H2.ev.onPointerLeave(); }}>
          <rect x={X(22)} y={Y(22)} width={(S - 44) * Z.k} height={(S - 44) * Z.k} fill="#b3202e" fillOpacity={0.1} />{ell(4, 6, 2, "#c99a1c", 0.22)}{ell(2, 3, 1, "#6fd897", 0.16)}
          <line x1={X(c)} x2={X(c)} y1={0} y2={S} stroke="#2c2f36" /><line x1={0} x2={S} y1={Y(c)} y2={Y(c)} stroke="#2c2f36" />
          <text x={c} y={14} fill="#9a9ea6" fontSize="10" textAnchor="middle">{L.fwd}</text><text x={c} y={S - 6} fill="#9a9ea6" fontSize="10" textAnchor="middle">{L.back}</text>
          <text x={4} y={c + 4} fill="#9a9ea6" fontSize="10">{L.lt}</text><text x={S - 4} y={c + 4} fill="#9a9ea6" fontSize="10" textAnchor="end">{L.rt}</text>
          {xs.map((r) => { const [cx, cy] = pos.get(r.id)!, on = H2.hov?.ids.includes(r.id), f = r.sv![0];
            return f > 8 ? <path key={r.id} d={`M${cx - 4},${cy + 3} L${cx},${cy - 4} L${cx + 4},${cy + 3} Z`} fill="none" stroke="#fff" strokeWidth={on ? 2 : 1.2} /> : <circle key={r.id} cx={cx} cy={cy} r={on ? 5 : 3.5} fill={r.hk === "hover" ? "#fff" : "transparent"} stroke={on ? "#ec1b30" : "#fff"} strokeWidth={on ? 2 : 1.2} />; })}
        </svg>
        {H2.hov && <Tip hov={H2.hov} rows={xs} W={S} H={S} L={L} log={log} en={en} onOpen={onOpen} line={line} el={Z.bind.ref.current} />}
      </div>
      <p className="cap">{L.slideD}</p></div>
  );
}
