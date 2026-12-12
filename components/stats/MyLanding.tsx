"use client";
// La mia Landing Board › Atterraggi / Elicotteri (Tommy 12/12/2026, preview landing-board-mia-v1/1–3): the
// pilot's runway or helicopter landings with their trend, as "La mia Greenie": average over time, items in
// their window against the squadron, where you touch (or the slide), rate at the contact, the visual circuit,
// bases and aircraft, recurring faults with advice and the trend sheet (a row opens the landing's detail).
import { useState } from "react";
import { ord, type FlightLog, type LogLanding } from "@/lib/flight-log";
import type { Params } from "@/lib/stats-params";
import { LandingBoard, LMark, LandingDetail, useLandingDetail, ROUND_COLOR } from "./Landing";
import { CircuitTrend } from "./TrendCircuit";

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
  it: { none: "Nessun atterraggio nei Tacview, per ora.", noneH: "Nessun atterraggio in elicottero nei Tacview, per ora.", all: "Tutti", allF: "Tutte", day: "Giorno", night: "Notte", sess: "Sessioni", ops: "Operazioni", training: "Training", last: "Ultimi", avg: "Media voti", avgD: "giorno {d} · notte {n} · squadriglia {s}", perf: "Perfetti", perfD: "tutto in finestra · squadriglia {s}%", n: "Atterraggi", nH: "Atterraggi in elicottero", nD: "{g} riattaccate · {b} rimbalzoni", nDH: "{h} da hover · {s} senza", aim: "Sull'aiming point", aimD: "{l} lunghi · {o} fuori pista", site: "Base · campo · nave", siteD: "base = pista, piazzola, FARP, aeroporto", lastT: "Ultimo atterraggio", ago: "{n} gg fa", trend: "Media nel tempo", trendD: "{m} = voto di ogni atterraggio · linea rossa = media degli ultimi 5 · tratteggio = squadriglia.", rounds: "Tondi", hexes: "Esagoni", sq: "squadriglia", items: "Voci in finestra", itemsD: "% di atterraggi con la voce in finestra · barretta bianca = squadriglia", where: "Dove tocchi", whereD: "Tutte le piste messe alla stessa scala: in lungo i metri dall'aiming point, in largo la % di metà pista. Verde = ottimale, ambra = un po' corto o lungo. Colore del pallino = voto.", thr: "soglia", aimP: "aiming point", tdz: "fine TDZ", fromAim: "dall'aiming point", slide: "Scivolata al contatto", slideD: "Ogni punto = un atterraggio (media dell'ultimo secondo). Pieno = da hover, vuoto = senza hover (lì avanti fino a 17 kt va bene), ▲ = oltre 8 kt avanti. Zone del contatto da hover.", fwd: "avanti", back: "indietro", lt: "sx", rt: "dx", rate: "Rateo al contatto", rateD: "ft/min · verde = finestra del velivolo, ambra un po' fuori, rosso molto fuori.", rateDH: "ft/min · verde = fino a 100, ambra un po' fuori, rosso molto fuori.", apH: "Avvicinamenti e hover", shallow: "Radente (~5°)", normal: "Normale (8–12°)", steep: "Ripido (~15°)", fromH: "Da hover", hovOk: "Hover in finestra", nights: "Di notte", bases: "Basi e velivoli", avgW: "media", perfW: "perfetti", spd: "Velocità al contatto", ga: "Riattaccate", basesD: "Dove atterri meglio e peggio, con quale velivolo. Il vento non c'è nelle registrazioni del server.", faults: "Difetti ricorrenti", faultsD: "Le voci che sbagli più spesso della squadriglia, con il consiglio.", noFaults: "Nessun difetto ricorrente: continua così.", outIn: "fuori finestra in {k} atterraggi su {n}", double: "il doppio della squadriglia", more: "più della squadriglia ({s}%)", tip: "Consiglio", sheet: "Scheda andamento", sheetD: "Dal più recente. Clic su una riga: il dettaglio di quell'atterraggio.", date: "Data", grade: "Voto", ac: "Velivolo", rw: "Pista", whereC: "Dove", allIn: "tutto in finestra", bounce: "rimbalzone", field: "campo", ship: "nave", base: "base", login: "Accedi per vedere il dettaglio." },
  en: { none: "No landings in the Tacviews, for now.", noneH: "No helicopter landings in the Tacviews, for now.", all: "All", allF: "All", day: "Day", night: "Night", sess: "Sessions", ops: "Operations", training: "Training", last: "Last", avg: "Grade average", avgD: "day {d} · night {n} · squadron {s}", perf: "Perfect", perfD: "everything in its window · squadron {s}%", n: "Landings", nH: "Helicopter landings", nD: "{g} go-arounds · {b} big bounces", nDH: "{h} from a hover · {s} without", aim: "On the aiming point", aimD: "{l} long · {o} off the runway", site: "Base · field · ship", siteD: "base = runway, pad, FARP, airport", lastT: "Last landing", ago: "{n} d ago", trend: "Average over time", trendD: "{m} = grade of each landing · red line = average of the last 5 · dashed = squadron.", rounds: "Rounds", hexes: "Hexagons", sq: "squadron", items: "Items in their window", itemsD: "% of landings with the item in its window · white tick = squadron", where: "Where you touch", whereD: "Every runway on the same scale: along, metres from the aiming point; across, % of half the width. Green = optimal, amber = a little short or long. Dot colour = grade.", thr: "threshold", aimP: "aiming point", tdz: "end of TDZ", fromAim: "from the aiming point", slide: "Slide at the contact", slideD: "Each dot = a landing (average of the last second). Filled = from a hover, empty = without one (there forward up to 17 kt is fine), ▲ = over 8 kt forward. Zones of a contact from a hover.", fwd: "forward", back: "back", lt: "L", rt: "R", rate: "Rate at the contact", rateD: "ft/min · green = the aircraft's window, amber a little out, red well out.", rateDH: "ft/min · green = up to 100, amber a little out, red well out.", apH: "Approaches and hover", shallow: "Shallow (~5°)", normal: "Normal (8–12°)", steep: "Steep (~15°)", fromH: "From a hover", hovOk: "Hover in its window", nights: "At night", bases: "Bases and aircraft", avgW: "average", perfW: "perfect", spd: "Speed at the contact", ga: "Go-arounds", basesD: "Where you land best and worst, and with which aircraft. The server's recordings have no wind.", faults: "Recurring faults", faultsD: "The items you get wrong more often than the squadron, with advice.", noFaults: "No recurring faults: keep it up.", outIn: "out of its window in {k} landings of {n}", double: "twice the squadron", more: "more than the squadron ({s}%)", tip: "Advice", sheet: "Trend sheet", sheetD: "Newest first. Click a row: that landing's detail.", date: "Date", grade: "Grade", ac: "Aircraft", rw: "Runway", whereC: "Where", allIn: "everything in its window", bounce: "big bounce", field: "field", ship: "ship", base: "base", login: "Sign in to see the detail." },
};

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const avg = (xs: LogLanding[]) => { const g = xs.filter((x) => !x.ga && x.pts !== null); return g.length ? g.reduce((a, x) => a + (x.pts ?? 0), 0) / g.length : null; };

export function MyLanding({ log, me, lang, params, heli }: { log: FlightLog; me: string; lang: L; params: Params; heli?: boolean }) {
  const L = T[lang], en = lang === "en";
  const fmt = (v: number | null) => (v === null ? "—" : v.toLocaleString(en ? "en-GB" : "it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const [dn, setDn] = useState<"" | "d" | "n">("");
  const [ses, setSes] = useState<"" | "ops" | "training">("");
  const [n, setN] = useState(20);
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
      <div className="mg3">
        {heli ? <SlideAll rows={mine} L={L} /> : <TouchAll rows={mine} L={L} />}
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
          : <div className="swrap pad"><h3>{L.bases}</h3>
          <table className="kv"><tbody>
            {byBase.map((x) => <tr key={x.b}><td>{x.b} · {x.n}</td><td>{L.avgW} <span className={x.a !== null && x.a >= 4 ? "ev-ok" : "ev-warn"}>{fmt(x.a)}</span></td></tr>)}
            {byAc.map((a) => <tr key={a.ac}><td>{a.ac} · {a.n}</td><td>{L.avgW} {fmt(a.a)} · {a.st}% {L.perfW}</td></tr>)}
            <tr><td>{L.spd}</td><td>{kts.length ? `${Math.round(kts.reduce((a, x) => a + x, 0) / kts.length)} kt (${Math.min(...kts)}–${Math.max(...kts)})` : "—"}</td></tr>
            <tr><td>{L.ga}</td><td>{mineGA.filter((x) => x.ga).length}</td></tr>
            <tr><td>{L.nights}</td><td>{mine.filter((x) => x.night).length} · {L.avgW} {fmt(avg(mine.filter((x) => x.night)))}</td></tr>
          </tbody></table><p className="cap">{L.basesD}</p></div>}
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
/** Where you touch: every touchdown on one runway drawn to scale around the aiming point. */
function TouchAll({ rows, L }: { rows: LogLanding[]; L: TL }) {
  const xs = rows.filter((r) => r.al !== undefined);
  const W = 360, H = 170, x0 = 20, x1 = W - 10, a0 = -500, a1 = 1000, x = (a: number) => x0 + ((a - a0) / (a1 - a0)) * (x1 - x0), cy = 80, half = 34, y = (c: number) => cy + c * half;
  return (
    <div className="swrap pad"><h3>{L.where}</h3>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={L.where}>
        <rect x={x(-400)} y={cy - half} width={x(a1) - x(-400)} height={half * 2} fill="#2a2c31" />
        <rect x={x(-50)} y={cy - half} width={x(50) - x(-50)} height={half * 2} fill="#1d8f4a" opacity={0.25} />
        <rect x={x(-150)} y={cy - half} width={x(-50) - x(-150)} height={half * 2} fill="#c99a1c" opacity={0.18} /><rect x={x(50)} y={cy - half} width={x(200) - x(50)} height={half * 2} fill="#c99a1c" opacity={0.18} />
        <line x1={x(-400)} x2={x(-400)} y1={cy - half} y2={cy + half} stroke="#fff" strokeWidth={2} /><text x={x(-400)} y={cy - half - 6} fill="#8b8d94" fontSize="10" textAnchor="middle">{L.thr}</text>
        <rect x={x(-25)} y={cy - half + 8} width={x(25) - x(-25)} height={10} fill="#fff" opacity={0.7} /><rect x={x(-25)} y={cy + half - 18} width={x(25) - x(-25)} height={10} fill="#fff" opacity={0.7} />
        <text x={x(0)} y={cy - half - 6} fill="#8b8d94" fontSize="10" textAnchor="middle">{L.aimP}</text>
        <line x1={x(500)} x2={x(500)} y1={cy - half} y2={cy + half} stroke="#8b8d94" strokeDasharray="3 3" /><text x={x(500)} y={cy - half - 6} fill="#8b8d94" fontSize="10" textAnchor="middle">{L.tdz}</text>
        <line x1={x0} x2={x1} y1={cy} y2={cy} stroke="#5b6170" strokeDasharray="8 6" />
        {xs.map((r) => <circle key={r.id} cx={x(Math.max(a0, Math.min(a1, r.al!)))} cy={y(Math.max(-1.3, Math.min(1.3, r.cr ?? 0)))} r={4} fill={ROUND_COLOR[Math.max(1, r.pts ?? 1)][0]} stroke="#000" strokeWidth={0.6} />)}
        <text x={x0} y={H - 8} fill="#8b8d94" fontSize="10">−500 m</text><text x={x1} y={H - 8} fill="#8b8d94" fontSize="10" textAnchor="end">+1000 m {L.fromAim}</text>
      </svg>
      <p className="cap">{L.whereD}</p></div>
  );
}

/** Every slide at the contact on the top view, with the zones of a hover landing. */
function SlideAll({ rows, L }: { rows: LogLanding[]; L: TL }) {
  const S = 240, c = S / 2, k = (S / 2 - 30) / 8;
  const ell = (l: number, f: number, b: number, col: string, op: number) => { const pts: string[] = []; for (let a = 0; a <= 360; a += 6) { const r = (a * Math.PI) / 180, vx = Math.sin(r), vy = Math.cos(r); pts.push(`${c + vx * l * k},${c - vy * (vy > 0 ? f : b) * k}`); } return <polygon points={pts.join(" ")} fill={col} fillOpacity={op} stroke={col} strokeDasharray="3 3" />; };
  return (
    <div className="swrap pad"><h3>{L.slide}</h3>
      <svg viewBox={`0 0 ${S} ${S}`} width="100%" style={{ maxWidth: 260, display: "block", margin: "0 auto" }} role="img" aria-label={L.slide}>
        <rect x={22} y={22} width={S - 44} height={S - 44} fill="#b3202e" fillOpacity={0.1} />{ell(4, 6, 2, "#c99a1c", 0.22)}{ell(2, 3, 1, "#6fd897", 0.16)}
        <line x1={c} x2={c} y1={22} y2={S - 22} stroke="#2c2f36" /><line x1={22} x2={S - 22} y1={c} y2={c} stroke="#2c2f36" />
        <text x={c} y={14} fill="#9a9ea6" fontSize="10" textAnchor="middle">{L.fwd}</text><text x={c} y={S - 6} fill="#9a9ea6" fontSize="10" textAnchor="middle">{L.back}</text>
        <text x={4} y={c + 4} fill="#9a9ea6" fontSize="10">{L.lt}</text><text x={S - 4} y={c + 4} fill="#9a9ea6" fontSize="10" textAnchor="end">{L.rt}</text>
        {rows.filter((r) => r.sv).map((r) => { const [f, s] = r.sv!; const cx = c + Math.max(-8, Math.min(8, s)) * k, cy = c - Math.max(-8, Math.min(8, f)) * k;
          return f > 8 ? <path key={r.id} d={`M${cx - 4},${cy + 3} L${cx},${cy - 4} L${cx + 4},${cy + 3} Z`} fill="none" stroke="#fff" strokeWidth={1.2} /> : <circle key={r.id} cx={cx} cy={cy} r={3.5} fill={r.hk === "hover" ? "#fff" : "transparent"} stroke="#fff" strokeWidth={1.2} />; })}
      </svg>
      <p className="cap">{L.slideD}</p></div>
  );
}
