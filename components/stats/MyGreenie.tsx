"use client";
import Qhelp from "@/components/Qhelp";
// "La mia Greenie": the pilot's trend, as the approved preview greenie-board v3/3
// (Tommy 8/12/2026): average over time against the squadron, sections in standard,
// wires and grades, qualifications and milestones, recurring faults with the LSO's
// advice (what to fix), the three grids glideslope / speed / lineup and the NATOPS-style sheet.
import { useMemo, useState } from "react";
import { gpa, ord, passPoints, type FlightLog, type LogPass } from "@/lib/flight-log";
import { CARRIER_AC, GRADE_STYLE } from "@/lib/greenie";
import { withDefaults, type Params } from "@/lib/stats-params";
import { GSquare } from "./Greenie";
import { GreenieBoard, useDebrief } from "./Squad";
import { PassDebrief } from "./PassDebrief";
import { LsoCalls, LsoLegend } from "./LsoCode";
import { PatternTrend, Case3Trend } from "./TrendCircuit";

type L = "it" | "en";
type Sec = "X" | "IM" | "IC" | "AR";
const SECS: Sec[] = ["X", "IM", "IC", "AR"];
const T = {
  it: { none: "Nessun appontaggio nei Tacview, per ora.", all: "Tutti", day: "Giorno", night: "Notte", sess: "Sessioni", ops: "Operazioni", training: "Training", last: "Ultimi", allN: "Tutti", avg: "Media voti", avgD: "giorno {d} · notte {n} · squadriglia {s}", board: "Boarding rate", boardD: "giorno {d} · notte {n} · squadriglia {s}", traps: "Appontaggi", trapsD: "{t} trap su {n} tentativi", lastT: "Ultimo appontaggio", trend: "Media nel tempo", trendD: "Quadratini = voto di ogni appontaggio · linea rossa = media degli ultimi {n} · tratteggio = squadriglia.", secs: "Sezioni in standard", secsD: "% di appontaggi in standard in ogni sezione · barretta bianca = squadriglia", wires: "Cavi presi", wiresD: "Obiettivo: il 3. Il {p}% dei trap sul 3.", grades: "Voti", quals: "Qualifiche e traguardi", qDay: "Qualifica giorno ({n} trap)", qNight: "Qualifica notte ({n} trap)", lastNight: "Ultimo trap di notte", bolter: "Bolter rate", grooveAvg: "Groove medio", hBoard: "Appontaggi riusciti (trap) su tutti i tentativi, compresi bolter e wave-off.", hBolter: "Quante volte il gancio non ha preso nessun cavo e sei dovuto ripartire, su tutti i tentativi.", hGroove: "Tempo medio nel groove: dall'allineamento in finale all'appontaggio. Lo standard è 15–18 secondi.", centurion: "Verso i 100 trap (Centurion)", qNote: "Numeri delle qualifiche da confermare con il nostro LSO.", faults: "Difetti ricorrenti", faultsD: "Le chiamate che prendi più spesso della squadriglia, con il consiglio dell'LSO.", noFaults: "Nessun difetto ricorrente: continua così.", inN: "in {k} appontaggi su {n}", double: "il doppio della squadriglia", more: "più della squadriglia ({s}%)", gGs: "Glideslope", gSp: "Velocità", gLu: "Allineamento", gridD: "Ogni casella = quante volte hai ricevuto quella chiamata in quel punto. Giallo = alto / veloce / a sinistra, blu = basso / lento / a destra.", noSpeed: "Serve l'AoA nel Tacview (DCS non sempre lo scrive).", on: "sul glideslope", onSp: "in velocità", onLu: "sull'asse", shipsS: "Navi", shipsA: "Velivoli", ships: "Navi e velivoli", shipsD: "Su quale nave e con quale velivolo apponti meglio: media dei voti e percentuale di trap.", avgW: "media", sheet: "Scheda andamento (come il manuale LSO NATOPS)", sheetD: "Dal più recente. Clic su una riga: debrief di quell'appontaggio.", date: "Data", grade: "Voto", wire: "Cavo", inc: "in corrente", passes: "appontaggi" },
  en: { none: "No carrier landings in the Tacviews, for now.", all: "All", day: "Day", night: "Night", sess: "Sessions", ops: "Operations", training: "Training", last: "Last", allN: "All", avg: "Grade average", avgD: "day {d} · night {n} · squadron {s}", board: "Boarding rate", boardD: "day {d} · night {n} · squadron {s}", traps: "Traps", trapsD: "{t} traps of {n} attempts", lastT: "Last trap", trend: "Average over time", trendD: "Squares = grade of each pass · red line = average of the last {n} · dashed = squadron.", secs: "Sections in standard", secsD: "% of passes in standard in each section · white tick = squadron", wires: "Wires caught", wiresD: "Target: the 3. {p}% of the traps on the 3.", grades: "Grades", quals: "Qualifications and milestones", qDay: "Day qualification ({n} traps)", qNight: "Night qualification ({n} traps)", lastNight: "Last night trap", bolter: "Bolter rate", grooveAvg: "Average groove", hBoard: "Successful traps out of all attempts, bolters and wave-offs included.", hBolter: "How often the hook caught no wire and you had to go round, out of all attempts.", hGroove: "Average time in the groove: from lining up on final to the trap. The standard is 15–18 seconds.", centurion: "Towards 100 traps (Centurion)", qNote: "Qualification numbers to be confirmed with our LSO.", faults: "Recurring faults", faultsD: "The calls you get more often than the squadron, with the LSO's advice.", noFaults: "No recurring faults: keep it up.", inN: "in {k} passes of {n}", double: "twice the squadron", more: "more than the squadron ({s}%)", gGs: "Glideslope", gSp: "Speed", gLu: "Lineup", gridD: "Each box = how many times you got that call at that point. Yellow = high / fast / left, blue = low / slow / right.", noSpeed: "Needs the AoA in the Tacview (DCS doesn't always write it).", on: "on glideslope", onSp: "on speed", onLu: "on centreline", shipsS: "Ships", shipsA: "Aircraft", ships: "Ships and aircraft", shipsD: "On which ship and with which aircraft you land best: grade average and trap rate.", avgW: "average", sheet: "Trend sheet (as the NATOPS LSO manual)", sheetD: "Newest first. Click a row: the debrief of that pass.", date: "Date", grade: "Grade", wire: "Wire", inc: "current", passes: "passes" },
};
const SEC_NAME = { it: { X: "all'inizio", IM: "a metà del glideslope", IC: "vicino alla nave", AR: "sulla rampa" }, en: { X: "at the start", IM: "in the middle", IC: "in close", AR: "at the ramp" } };
const CODE_NAME = { it: { HI: "Alto", LO: "Basso", LUL: "A sinistra", LUR: "A destra", F: "Veloce", SLO: "Lento" }, en: { HI: "High", LO: "Low", LUL: "Lined up left", LUR: "Lined up right", F: "Fast", SLO: "Slow" } };
const TIPS: Record<string, { it: string; en: string }> = {
  HI: { it: "Riduci un filo di potenza appena la palla sale, poi riprendi: piccole correzioni, non tirare giù il muso.", en: "Take off a little power as soon as the ball rises, then put it back: small corrections, don't push the nose down." },
  LO: { it: "Più potenza appena si vede la palla scendere: con l'AoA giusto la quota si corregge con il motore.", en: "More power as soon as the ball starts to drop: at the right AoA you fix height with the throttle." },
  LUL: { it: "Stai a destra della linea centrale fin dall'inizio: correggi presto e con poco bank, poi rilivella.", en: "Stay right on the centreline from the start: correct early with little bank, then level the wings." },
  LUR: { it: "Tendi a restare a destra: il ponte si sposta verso destra, anticipa la correzione a sinistra.", en: "You tend to stay right: the deck moves to the right, start the left correction earlier." },
  F: { it: "Troppo veloce: tieni l'AoA on speed (8,1° sull'Hornet) e lascia il gas al motore della quota.", en: "Too fast: hold on-speed AoA (8.1° on the Hornet)." },
  SLO: { it: "Lento vicino alla nave: di solito va insieme al basso; si tira su il muso invece di dare motore.", en: "Slow in close: usually goes with low; you pull the nose up instead of adding power." },
};

const fmt = (v: number | null, lang: L) => (v === null ? "—" : v.toLocaleString(lang === "en" ? "en-GB" : "it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const calls = (c?: string) => (c ?? "").split(" ").flatMap((p) => { const m = /^([(_])(HI|LO|LUL|LUR|F|SLO)[)_](X|IM|IC|AR)$/.exec(p); return m ? [{ code: m[2], lvl: m[1] === "(" ? 1 : 2, sec: m[3] as Sec }] : []; });
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export function MyGreenie({ log, me, lang, params }: { log: FlightLog; me: string; lang: L; params: Params }) {
  const L = T[lang];
  const P = withDefaults(params);
  const p = log.pilots.findIndex((x) => x.id === me);
  const d = useDebrief(log);
  const [dn, setDn] = useState<"" | "d" | "n">("");
  const [ses, setSes] = useState<"" | "ops" | "training">("");
  const [n, setN] = useState(20);
  const [kc, setKc] = useState<"" | "1" | "3">("");
  const [sa, setSa] = useState<"s" | "a">("s");
  const keep = (x: LogPass) => CARRIER_AC.test(x.ac) && (!kc || String(x.case) === kc) && (!dn || (dn === "n") === x.night) && (!ses || (ses === "training") === (log.events[x.e]?.kind === "training"));
  const allMine = useMemo(() => (p < 0 ? [] : log.passes.filter((x) => x.p === p && CARRIER_AC.test(x.ac)).sort((a, b) => ord(a) - ord(b))), [log, p]);
  const mine = allMine.filter(keep).slice(n ? -n : 0);
  const squad = log.passes.filter(keep);
  if (!allMine.length) return <p className="meta">{L.none}</p>;
  const last = Number(params.gpaLast ?? 10);
  const traps = (xs: LogPass[]) => xs.filter((x) => x.result === "trap").length;
  const board = (xs: LogPass[]) => pct(traps(xs), xs.length);
  // Average over time.
  const trend = mine.map((_, i) => gpa(mine.slice(Math.max(0, i - 4), i + 1), 5) ?? 0);
  const sq = gpa(squad, 1000);
  const W = 640, H = 200, tx = (i: number) => 36 + (i / Math.max(1, mine.length - 1)) * (W - 50), ty = (v: number) => H - 26 - ((v - 1) / 4) * (H - 46);
  // Sections in standard: the pattern against the standards, the groove sections with no call.
  const sstd = (xs: LogPass[]) => {
    const out: { k: string; ok: number; n: number }[] = [];
    for (const s of SECS) out.push({ k: s, ok: xs.filter((x) => !calls(x.comment).some((c) => c.sec === s)).length, n: xs.length });
    const tr = xs.filter((x) => x.result === "trap"); out.push({ k: lang === "en" ? "Wire 3" : "Cavo 3", ok: tr.filter((x) => x.wire === 3).length, n: tr.length });
    return out;
  };
  const myStd = sstd(mine), sqStd = sstd(squad);
  // Recurring faults: calls (code + section) you get more often than the squadron.
  const rate = (xs: LogPass[], code: string, sec: Sec) => (xs.length ? xs.filter((x) => calls(x.comment).some((c) => c.code === code && c.sec === sec)).length / xs.length : 0);
  const keys = [...new Set(mine.flatMap((x) => calls(x.comment).map((c) => `${c.code}:${c.sec}`)))];
  const faults = keys.map((k) => { const [code, sec] = k.split(":") as [string, Sec]; const r = rate(mine, code, sec), s = rate(squad, code, sec); return { code, sec, r, s, k: Math.round(r * mine.length) }; })
    .filter((f) => f.r >= 0.2 && f.k >= 2 && f.r >= f.s * 1.2).sort((a, b) => b.r - a.r).slice(0, 4);
  // Grids.
  const grid = (rows: { lab: string; code?: string; lvl?: number; up?: boolean }[]) => (
    <table className="ggrid"><thead><tr><th />{SECS.map((s) => <th key={s}>{s}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r.lab}><th>{r.lab}</th>{SECS.map((s) => {
        const v = r.code ? mine.filter((x) => calls(x.comment).some((c) => c.code === r.code && c.lvl === r.lvl && c.sec === s)).length : mine.filter((x) => !calls(x.comment).some((c) => c.sec === s && rows.some((rr) => rr.code === c.code))).length;
        return <td key={s} className={v ? (r.code ? (r.up ? "up" : "dn") : "mid") : ""}>{v || ""}</td>;
      })}</tr>)}</tbody></table>
  );
  const gsRows = [{ lab: "H", code: "HI", lvl: 2, up: true }, { lab: "(H)", code: "HI", lvl: 1, up: true }, { lab: L.on }, { lab: "(LO)", code: "LO", lvl: 1 }, { lab: "LO", code: "LO", lvl: 2 }];
  const spRows = [{ lab: "F", code: "F", lvl: 2, up: true }, { lab: "(F)", code: "F", lvl: 1, up: true }, { lab: L.onSp }, { lab: "(SLO)", code: "SLO", lvl: 1 }, { lab: "SLO", code: "SLO", lvl: 2 }];
  const luRows = [{ lab: "LUL", code: "LUL", lvl: 2, up: true }, { lab: "(LUL)", code: "LUL", lvl: 1, up: true }, { lab: L.onLu }, { lab: "(LUR)", code: "LUR", lvl: 1 }, { lab: "LUR", code: "LUR", lvl: 2 }];
  const hasSpeed = mine.some((x) => calls(x.comment).some((c) => c.code === "F" || c.code === "SLO"));
  // Qualifications (numbers to confirm with the LSO).
  const qd = 10, qn = 6;
  const dayT = allMine.filter((x) => !x.night && x.result === "trap").length, nightT = allMine.filter((x) => x.night && x.result === "trap").length;
  const lastNight = [...allMine].reverse().find((x) => x.night && x.result === "trap");
  const lastP = allMine[allMine.length - 1];
  const gr = mine.filter((x) => x.groove !== undefined);
  const dateOf = (x: LogPass) => new Date(log.events[x.e]?.date ?? x.at).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "numeric" });
  const daysAgo = lastP ? Math.round((Date.now() - new Date(log.events[lastP.e]?.date ?? lastP.at).getTime()) / 86_400_000) : 0;
  const wires = [1, 2, 3, 4].map((w) => ({ w, n: mine.filter((x) => x.wire === w).length })), maxW = Math.max(1, ...wires.map((w) => w.n));
  const grades = (Object.keys(GRADE_STYLE) as LogPass["grade"][]).map((g) => ({ g, n: mine.filter((x) => x.grade === g).length })).filter((x) => x.n), maxG = Math.max(1, ...grades.map((g) => g.n));
  const chip = <V extends string | number>(v: V, cur: V, set: (v: V) => void, t: string) => <button type="button" className={cur === v ? "on" : ""} onClick={() => set(v)}>{t}</button>;
  const avgOf = (xs: LogPass[]) => fmt(gpa(xs, last), lang);
  // Ships and aircraft (Tommy 19/12): passes, average and boarding rate for each.
  const byShip = [...new Set(mine.map((x) => x.sh ?? "—"))].map((s) => { const xs = mine.filter((x) => (x.sh ?? "—") === s); return { s, n: xs.length, a: gpa(xs, 1000), b: board(xs) }; }).sort((a, b) => b.n - a.n);
  const byAcG = [...new Set(mine.map((x) => x.ac))].map((ac) => { const xs = mine.filter((x) => x.ac === ac); return { ac, n: xs.length, a: gpa(xs, 1000), b: board(xs) }; }).sort((a, b) => b.n - a.n);
  return (
    <div className="stx mygr">
      <GreenieBoard log={log} lang={lang} params={params} only={me} last={n || 20} />
      <div className="schips">
        {chip<"" | "d" | "n">("", dn, setDn, L.all)}{chip<"" | "d" | "n">("d", dn, setDn, L.day)}{chip<"" | "d" | "n">("n", dn, setDn, L.night)}
        <span className="lab" style={{ margin: "0 4px 0 14px", alignSelf: "center", fontSize: 11.5, color: "var(--mute)", letterSpacing: ".06em", textTransform: "uppercase" }}>Case</span>
        {chip<"" | "1" | "3">("", kc, setKc, L.all)}{chip<"" | "1" | "3">("1", kc, setKc, "Case I")}{chip<"" | "1" | "3">("3", kc, setKc, "Case III")}
        <span className="lab" style={{ margin: "0 4px 0 14px", alignSelf: "center", fontSize: 11.5, color: "var(--mute)", letterSpacing: ".06em", textTransform: "uppercase" }}>{L.sess}</span>
        {chip<"" | "ops" | "training">("", ses, setSes, L.all)}{chip<"" | "ops" | "training">("ops", ses, setSes, L.ops)}{chip<"" | "ops" | "training">("training", ses, setSes, L.training)}
        <span className="lab" style={{ margin: "0 4px 0 14px", alignSelf: "center", fontSize: 11.5, color: "var(--mute)", letterSpacing: ".06em", textTransform: "uppercase" }}>{L.last}</span>
        {[10, 20, 50, 0].map((x) => <span key={x}>{chip(x, n, setN, x ? `${x}` : L.allN)}</span>)}
      </div>
      <div className="skp">
        <div><b>{avgOf(mine)}</b><span>{L.avg}</span><small>{L.avgD.replace("{d}", avgOf(mine.filter((x) => !x.night))).replace("{n}", avgOf(mine.filter((x) => x.night))).replace("{s}", fmt(sq, lang))}</small></div>
        <div><b>{board(mine)}%</b><span>{L.board}<Qhelp text={L.hBoard} /></span><small>{L.boardD.replace("{d}", `${board(mine.filter((x) => !x.night))}%`).replace("{n}", `${board(mine.filter((x) => x.night))}%`).replace("{s}", `${board(squad)}%`)}</small></div>
        <div><b>{traps(mine)}</b><span>{L.traps}</span><small>{L.trapsD.replace("{t}", String(traps(mine))).replace("{n}", String(mine.length))}</small></div>
        <div><b>{daysAgo} {lang === "en" ? "d" : "g"}</b><span>{L.lastT}</span><small>{lastP ? `${dateOf(lastP)} · ${log.events[lastP.e]?.title ?? ""}` : ""}</small></div>
      </div>
      <div className="mg2">
        <div className="swrap pad"><h3>{L.trend}</h3>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={L.trend}>
            {[1, 2, 3, 4, 5].map((v) => <g key={v}><line x1={36} x2={W - 10} y1={ty(v)} y2={ty(v)} stroke="#33353b" /><text x={8} y={ty(v) + 4} fill="#8b8d94" fontSize="12">{v}</text></g>)}
            {sq !== null && <><line x1={36} x2={W - 10} y1={ty(sq)} y2={ty(sq)} stroke="#cacaca" strokeDasharray="5 4" /><text x={W - 12} y={ty(sq) - 5} fill="#cacaca" fontSize="11" textAnchor="end">{lang === "en" ? "squadron" : "squadriglia"} {fmt(sq, lang)}</text></>}
            {mine.map((x, i) => <rect key={x.id} x={tx(i) - 4} y={ty(Math.max(1, passPoints(x) ?? 1)) - 4} width={8} height={8} fill={GRADE_STYLE[x.grade].bg} />)}
            <polyline fill="none" stroke="#ec1b30" strokeWidth={2.2} points={trend.map((v, i) => `${tx(i)},${ty(Math.max(1, v))}`).join(" ")} />
            {mine.length > 0 && <><text x={36} y={H - 6} fill="#8b8d94" fontSize="11">{dateOf(mine[0])}</text><text x={W - 10} y={H - 6} fill="#8b8d94" fontSize="11" textAnchor="end">{dateOf(mine[mine.length - 1])}</text></>}
          </svg>
          <p className="cap">{L.trendD.replace("{n}", "5")}</p>
        </div>
        <div className="swrap pad"><h3>{L.secs}</h3><p className="cap" style={{ marginTop: 0 }}>{L.secsD}</p>
          {myStd.filter((r) => r.n).map((r) => { const v = pct(r.ok, r.n), s = sqStd.find((x) => x.k === r.k); const sv = s ? pct(s.ok, s.n) : 0; return (
            <div key={r.k} className="sbar"><span>{r.k}</span><span className="bar"><i style={{ width: `${v}%`, background: v >= 80 ? "#1d8f4a" : v >= 50 ? "#c99a1c" : "#b3202f" }} /><em style={{ left: `${sv}%` }} /></span><b>{v}%</b><small className="meta">/ {sv}%</small></div>); })}
        </div>
      </div>
      <PatternTrend mine={mine} all={squad} params={P} lang={lang} />
      <Case3Trend mine={mine} all={squad} params={P} lang={lang} />
      <div className="mg2 eq">
        <div className="swrap pad"><h3>{L.wires}</h3>{wires.map((w) => <div key={w.w} className="sbar"><span>{L.wire} {w.w}</span><span className="bar"><i style={{ width: `${(w.n / maxW) * 100}%`, background: w.w === 3 ? "#1d8f4a" : "#6a6d76" }} /></span><b>{w.n}</b></div>)}
          <p className="cap">{L.wiresD.replace("{p}", String(pct(wires[2].n, traps(mine))))}</p></div>
        <div className="swrap pad"><h3>{L.grades}</h3>{grades.map((g) => <div key={g.g} className="sbar"><span>{GRADE_STYLE[g.g][lang]}</span><span className="bar"><i style={{ width: `${(g.n / maxG) * 100}%`, background: GRADE_STYLE[g.g].bg }} /></span><b>{g.n}</b></div>)}</div>
        <div className="swrap pad"><h3>{L.quals}</h3>
          <table className="kv"><tbody>
            <tr><td>{L.qDay.replace("{n}", String(qd))}</td><td className={dayT >= qd ? "ev-ok" : "ev-warn"}>{dayT >= qd ? "✓ " : ""}{dayT}/{qd}</td></tr>
            <tr><td>{L.qNight.replace("{n}", String(qn))}</td><td className={nightT >= qn ? "ev-ok" : "ev-warn"}>{nightT >= qn ? "✓ " : ""}{nightT}/{qn}</td></tr>
            <tr><td>{L.lastNight}</td><td>{lastNight ? dateOf(lastNight) : "—"}</td></tr>
            <tr><td>{L.bolter}<Qhelp text={L.hBolter} /></td><td>{pct(mine.filter((x) => x.result === "bolter").length, mine.length)}%</td></tr>
            <tr><td>{L.grooveAvg}<Qhelp text={L.hGroove} /></td><td>{gr.length ? `${(gr.reduce((a, x) => a + x.groove!, 0) / gr.length).toFixed(1).replace(".", lang === "en" ? "." : ",")} s` : "—"}</td></tr>
            <tr><td>{L.centurion}</td><td>{traps(allMine)}/100</td></tr>
          </tbody></table>
          <p className="cap">{L.qNote}</p>
        </div>
        <div className="swrap pad"><h3 className="tgh">{L.ships}<span className="schips">{chip<"s" | "a">("s", sa, setSa, L.shipsS)}{chip<"s" | "a">("a", sa, setSa, L.shipsA)}</span></h3>
          <table className="kv"><tbody>
            {sa === "s" && byShip.map((x) => <tr key={x.s}><td>{x.s.replace(/_/g, " ")} · {x.n}</td><td>{L.avgW} <span className={x.a !== null && x.a >= 4 ? "ev-ok" : "ev-warn"}>{fmt(x.a, lang)}</span> · {x.b}% trap</td></tr>)}
            {sa === "a" && byAcG.map((x) => <tr key={x.ac}><td>{x.ac} · {x.n}</td><td>{L.avgW} <span className={x.a !== null && x.a >= 4 ? "ev-ok" : "ev-warn"}>{fmt(x.a, lang)}</span> · {x.b}% trap</td></tr>)}
          </tbody></table><p className="cap">{L.shipsD}</p></div>
      </div>
      <div className="swrap pad faults"><h3>{L.faults}</h3><p className="cap" style={{ marginTop: 0 }}>{L.faultsD}</p>
        {faults.length ? <ul>{faults.map((f) => <li key={`${f.code}${f.sec}`}><b>{CODE_NAME[lang][f.code as "HI"]} {SEC_NAME[lang][f.sec]}</b> ({f.code} {lang === "en" ? "at" : "a"} {f.sec}) {L.inN.replace("{k}", String(f.k)).replace("{n}", String(mine.length))}{f.s > 0 && f.r >= f.s * 2 ? `: ${L.double}` : f.s > 0 ? `: ${L.more.replace("{s}", String(Math.round(f.s * 100)))}` : ""}. <span className="meta">{lang === "en" ? "LSO advice" : "Consiglio LSO"}: {TIPS[f.code]?.[lang]}</span></li>)}</ul> : <p className="meta">{L.noFaults}</p>}
      </div>
      <LsoLegend lang={lang} />
      <div className="mg3">
        <div className="swrap pad"><h3>{L.gGs} <small className="meta">{mine.length} {L.passes}</small></h3>{grid(gsRows)}</div>
        <div className="swrap pad"><h3>{L.gSp} <small className="meta">{mine.length} {L.passes}</small></h3>{hasSpeed ? grid(spRows) : <p className="meta">{L.noSpeed}</p>}</div>
        <div className="swrap pad"><h3>{L.gLu} <small className="meta">{mine.length} {L.passes}</small></h3>{grid(luRows)}</div>
      </div>
      <p className="cap" style={{ marginBottom: 14 }}>{L.gridD}</p>
      <div className="swrap pad"><h3>{L.sheet}</h3><p className="cap" style={{ marginTop: 0 }}>{L.sheetD}</p>
        <table className="stbl natops"><thead><tr><th>{L.date}</th><th>{L.grade}</th>{SECS.map((s) => <th key={s}>{s}</th>)}<th className="r">{L.wire}</th></tr></thead>
          <tbody>{[...mine].reverse().map((x) => { const c = calls(x.comment); return (
            <tr key={x.id} onClick={() => d.show(x)} style={{ cursor: "pointer" }}><td>{dateOf(x)}</td><td><span className="nbar" style={{ background: GRADE_STYLE[x.grade].bg, color: GRADE_STYLE[x.grade].fg, width: `${Math.max(18, ((passPoints(x) ?? 1) / 5) * 110)}px` }}>{passPoints(x) !== undefined ? String(passPoints(x)).replace(".", lang === "en" ? "." : ",") : "–"}</span></td>
              {SECS.map((s) => <td key={s}><LsoCalls lang={lang} sec={s} text={c.filter((y) => y.sec === s).map((y) => (y.lvl === 1 ? `(${y.code})` : y.code)).join(" ")} /></td>)}<td className="r">{x.wire ?? (x.result === "bolter" ? "B" : x.result === "wo" ? "WO" : "—")}</td></tr>); })}</tbody></table>
      </div>
      {d.msg === "login" && <p className="meta">{lang === "en" ? "Sign in to see the full debrief." : "Accedi per vedere il debrief completo."}</p>}
      {d.open && <PassDebrief pass={d.open.pass} params={d.open.params} mission={d.open.mission} event={d.open.event} who={d.open.who} lang={lang} onClose={() => d.setOpen(null)} />}
    </div>
  );
}
