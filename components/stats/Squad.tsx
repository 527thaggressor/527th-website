"use client";
// Squadron pages (Tommy 8/12/2026): "Il nostro anno in volo" (public, rankings with an
// aircraft menu on every item, records top 3) and the Greenie Board (public; each pilot
// also sees their own in the Zona Aggressors with the trend).
import { useMemo, useState } from "react";
import { StatsNote } from "./StatsNote";
import { TOP_HOOK_AC, topHooks, filterLog, totals, byKey, gpa, RECORDS, recordTable, ord, posLabel, GRADE_POINTS, type FlightLog, type Filter, type LogPass } from "@/lib/flight-log";
import { CARRIER_AC, GRADE_STYLE } from "@/lib/greenie";
import { HELO } from "@/lib/op-draft";
import { lsoTranslate, type Pass } from "@/lib/tacstats";
import { Dropdown } from "./Dropdown";
import { taskText, taskCode } from "@/lib/ops";
import { FilterBar, GROUP_COLOR, nf, FLIGHT_TEXT, RecVal } from "./FlightStats";
import { GSquare, GLegend, PassDebrief } from "./Greenie";
import { Who, withCadets } from "./BoardWho";
import type { Params } from "@/lib/stats-params";
import { topRule, eventsIn, lastOf, topRuleText, type TopRule } from "@/lib/top-rule";

type L = "it" | "en";
const S = {
  it: { lead: "Le statistiche della squadriglia dai Tacview delle missioni.", total: "Totali", ranks: "Classifiche", recs: "Record della squadriglia", recsD: "I primi tre di ogni record. Passa sopra un valore (o toccalo) per vedere aereo e armamento.",
    r: { sorties: "Sortite", hours: "Ore di volo", aa: "Velivoli abbattuti", ag: "Bersagli a terra", ship: "Navi affondate", surv: "Survivability", survD: "% rientri alla base · min. 3 sortite", top: "Top Hook", topD: "media voti, min. {n} appontaggi", role: "Ruolo più svolto", roleD: "sortite nel ruolo che fa di più", aar: "Rifornimenti in volo", multi: "Multiruolo", multiD: "tipi di missione diversi", helo: "Elicotteristi", heloD: "ore su elicottero" },
    nobody: "Ancora nessuno.", acAll: "Tutti i velivoli", gb: { title: "Greenie Board", lead: "Gli appontaggi dei piloti del 527th con il voto LSO. Clicca una casella per il debrief dell'appontaggio.", pilot: "Pilota", gpa: "Media", traps: "Appontaggi", last: "Ultimi", passes: "passaggi", src: "Voti", srcAll: "Tutti", srcLso: "Confermati dall'LSO", srcAuto: "Automatici", none: "Nessun appontaggio con questi filtri.", login: "Accedi per vedere il debrief completo dell'appontaggio.", legend: "Legenda" },
    my: { title: "La mia Greenie", trend: "Andamento della media", grades: "Voti", wires: "Cavi presi", dn: "Giorno / notte", day: "Giorno", night: "Notte", list: "I miei appontaggi", none: "Nessun appontaggio nei Tacview, per ora.", all: "Vedi la Greenie Board della squadriglia" } },
  en: { lead: "The squadron's statistics from the missions' Tacviews.", total: "Totals", ranks: "Rankings", recs: "Squadron records", recsD: "The top three of each record. Hover over a value (or tap it) to see the aircraft and weapons.",
    r: { sorties: "Sorties", hours: "Flight hours", aa: "Aircraft shot down", ag: "Ground targets", ship: "Ships sunk", surv: "Survivability", survD: "% back at base · min. 3 sorties", top: "Top Hook", topD: "grade average, min. {n} traps", role: "Most flown role", roleD: "sorties in their main role", aar: "Air-to-air refuelling", multi: "Multirole", multiD: "different mission types", helo: "Helicopter pilots", heloD: "hours on helicopters" },
    nobody: "Nobody yet.", acAll: "All aircraft", gb: { title: "Greenie Board", lead: "The 527th pilots' carrier landings with the LSO grade. Click a square for the landing debrief.", pilot: "Pilot", gpa: "Average", traps: "Traps", last: "Last", passes: "passes", src: "Grades", srcAll: "All", srcLso: "Confirmed by the LSO", srcAuto: "Automatic", none: "No carrier landings with these filters.", login: "Sign in to see the full landing debrief.", legend: "Legend" },
    my: { title: "My Greenie", trend: "Average over time", grades: "Grades", wires: "Wires caught", dn: "Day / night", day: "Day", night: "Night", list: "My carrier landings", none: "No carrier landings in the Tacviews, for now.", all: "See the squadron's Greenie Board" } },
};

type Row = { p: number; v: number; sub?: string };
function rankRows(log: FlightLog, id: string, rule: TopRule, last: number, ac = ""): Row[] {
  const ps = [...new Set(log.sorties.map((s) => s.p).concat(log.passes.map((x) => x.p)))];
  const rows: Row[] = [];
  for (const p of ps) {
    const t = totals(log, p, last);
    switch (id) {
      case "sorties": rows.push({ p, v: t.sorties }); break;
      case "hours": rows.push({ p, v: t.hours }); break;
      case "aa": rows.push({ p, v: t.aa }); break;
      case "ag": rows.push({ p, v: t.ag }); break;
      case "ship": rows.push({ p, v: t.ship }); break;
      case "surv": if (t.landed + t.lost + t.ejected + t.crash >= 3) rows.push({ p, v: t.survivability, sub: `${t.landed}/${t.landed + t.lost + t.ejected + t.crash}` }); break;
      case "top": { const re = TOP_HOOK_AC.find((x) => x.key === ac)?.re ?? TOP_HOOK_AC[0].re; const evs = eventsIn(log, rule); const P = log.passes.filter((x) => x.p === p && re.test(x.ac) && (!evs || evs.has(x.e))); const g = gpa(P, lastOf(rule)); if (P.filter((x) => x.result === "trap").length >= rule.min && g !== null) rows.push({ p, v: g, sub: `${P.length}` }); break; }
      case "role": { const k = byKey(log, p, "task").filter((x) => x.key !== "—")[0]; if (k) rows.push({ p, v: k.sorties, sub: k.key }); break; }
      case "aar": rows.push({ p, v: t.aar }); break;
      case "multi": rows.push({ p, v: new Set(log.sorties.filter((s) => s.p === p && s.task).map((s) => s.task)).size }); break;
      case "helo": rows.push({ p, v: Math.round(log.sorties.filter((s) => s.p === p && HELO.test(s.ac)).reduce((a, s) => a + s.dur, 0) / 360) / 10 }); break;
    }
  }
  return rows.filter((r) => r.v > 0).sort((a, b) => b.v - a.v);
}

function RankCard({ log, id, lang, params }: { log: FlightLog; id: keyof (typeof S)["it"]["r"]; lang: L; params: Params }) {
  const L = S[lang];
  // Top Hook is one per aircraft (F/A-18, F-14, A-4): its menu has no "all aircraft".
  const [ac, setAc] = useState(id === "top" ? TOP_HOOK_AC[0].key : "");
  const rule = topRule(params, "th"), last = Number(params.gpaLast ?? 10);
  const fl = useMemo(() => (ac && id !== "top" ? filterLog(log, { ac }) : log), [log, ac, id]);
  const rows = rankRows(fl, id, rule, last, id === "top" ? ac : "").slice(0, 5);
  const acs = [...new Set(log.sorties.map((s) => s.ac))].filter((a) => id !== "top" || CARRIER_AC.test(a)).filter((a) => id !== "helo" || HELO.test(a)).sort();
  const dk = `${id}D` as keyof (typeof S)["it"]["r"];
  const fmt = (r: Row) => (id === "surv" ? `${r.v}%` : id === "role" ? `${r.v}` : nf(r.v, lang, 2));
  return (
    <div className="swrap" style={{ padding: "10px 12px", overflow: "visible" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
        <b className="disp" style={{ fontSize: 17, whiteSpace: "nowrap" }}>{L.r[id]}{id === "top" && <span className="tophook sm">TOP HOOK</span>}</b>
        <Dropdown small label={L.acAll} value={ac} onChange={setAc} items={id === "top" ? TOP_HOOK_AC.map((x) => ({ v: x.key, t: x.key })) : [{ v: "", t: L.acAll }, ...acs.map((a) => ({ v: a, t: a }))]} />
      </div>
      {L.r[dk] && <p className="meta" style={{ margin: "2px 0 6px", fontSize: 12.5 }}>{L.r[dk].replace("{n}", String(rule.min))}{id === "top" ? ` · ${topRuleText(rule, lang, log)}` : ""}</p>}
      {rows.length ? <table className="stbl"><tbody>{rows.map((r, k) => <tr key={r.p}><td style={{ width: 34 }}><span className={`rpos p${k + 1}`}>{k < 3 && <b>★</b>}{posLabel(k + 1, lang)}</span></td><td>{log.pilots[r.p]?.slug ? <a href={`/${lang}/roster/${log.pilots[r.p].slug}`}>{log.pilots[r.p].name}</a> : log.pilots[r.p]?.name}{id === "role" && r.sub ? <small className="meta" title={taskText(r.sub, lang) || undefined}> · {taskCode(r.sub)}</small> : null}</td><td className="r"><b>{fmt(r)}</b></td></tr>)}</tbody></table> : <p className="meta">{L.nobody}</p>}
    </div>
  );
}

/** "Il nostro anno in volo". */
export function SquadYear({ log, lang, params }: { log: FlightLog; lang: L; params: Params }) {
  const L = S[lang], F = FLIGHT_TEXT[lang];
  const [f, setF] = useState<Filter>({ year: new Date().getFullYear() });
  const fl = useMemo(() => filterLog(log, f), [log, f]);
  const ps = [...new Set(fl.sorties.map((s) => s.p))];
  const sum = ps.map((p) => totals({ ...fl, kills: fl.kills.filter((k) => !k.crew) }, p)).reduce((a, t) => ({ sorties: a.sorties + t.sorties, hours: a.hours + t.hours, aa: a.aa + t.aa, ag: a.ag + t.ag, ship: a.ship + t.ship, landed: a.landed + t.landed, ended: a.ended + t.landed + t.lost + t.ejected + t.crash, aar: a.aar + t.aar }), { sorties: 0, hours: 0, aa: 0, ag: 0, ship: 0, landed: 0, ended: 0, aar: 0 });
  const missions = new Set(fl.sorties.map((s) => s.e)).size;
  const tables = useMemo(() => RECORDS.map((d) => ({ d, rows: recordTable(fl, d.id).slice(0, 3) })), [fl]);
  return (
    <div className="stx">
      <p className="sub">{L.lead}</p>
      <StatsNote lang={lang} />
      <FilterBar log={log} f={f} setF={setF} lang={lang} />
      <div className="skp">
        <div><b>{missions}</b><span>{F.missions}</span></div>
        <div><b>{sum.sorties}</b><span>{F.sorties}</span><small>{ps.length} {F.pilots}</small></div>
        <div><b>{nf(sum.hours, lang)}</b><span>{F.hours}</span></div>
        <div><b>{nf(sum.aa, lang, 2)}</b><span>{F.aa}</span></div>
        <div><b>{nf(sum.ag, lang, 2)}</b><span>{F.ag}</span></div>
        {sum.ship > 0 && <div><b>{nf(sum.ship, lang, 2)}</b><span>{F.ship}</span></div>}
        <div><b>{sum.ended ? Math.round((sum.landed / sum.ended) * 100) : 0}%</b><span>{F.surv}</span></div>
      </div>
      <h3>{L.ranks}</h3>
      <div className="rgrid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(300px,1fr))" }}>
        {(["sorties", "hours", "aa", "ag", "ship", "surv", "top", "role", "aar", "multi", "helo"] as const).map((id) => <RankCard key={`${id}:${JSON.stringify(f)}`} log={fl} id={id} lang={lang} params={params} />)}
      </div>
      <h3 style={{ marginTop: 24 }}>{L.recs}</h3><p className="sub">{L.recsD}</p>
      {[...new Set(RECORDS.map((d) => d.group))].map((g) => { const tg = tables.filter((x) => x.d.group === g && x.rows.length); return tg.length ? <div key={g}>
      <div className="rgrp"><i style={{ background: GROUP_COLOR[g] }} /><h4>{F.groups[g]}</h4></div>
      <div className="rgrid">{tg.map(({ d, rows }) => (
        <div key={d.id} className="rtile" style={{ ["--c" as string]: GROUP_COLOR[d.group], cursor: "default" }}>
          <div className="t">{lang === "en" ? d.en : d.it}</div>
          <ol style={{ margin: "6px 0 0", paddingLeft: 0, listStyle: "none" }}>{rows.map((r, k) => <li key={r.p} style={{ display: "flex", gap: 8, fontSize: 14, padding: "2px 0" }}>{d.negative ? <span className="rpos neg">{posLabel(k + 1, lang)}</span> : <span className={`rpos p${k + 1}`}><b>★</b></span>}<span>{fl.pilots[r.p]?.name}</span><b style={{ marginLeft: "auto" }}><RecVal log={fl} def={d} x={r} lang={lang}>{nf(r.v, lang, 2)}{d.unit ? ` ${d.unit}` : ""}</RecVal></b></li>)}</ol>
        </div>
      ))}</div></div> : null; })}
    </div>
  );
}

const sortPasses = (P: LogPass[]) => [...P].sort((a, b) => ord(b) - ord(a));

export function useDebrief(log: FlightLog) {
  const [open, setOpen] = useState<{ pass: Pass; params: Params; mission?: string; event?: string; who?: string } | null>(null);
  const [msg, setMsg] = useState("");
  const show = async (x: LogPass) => {
    setMsg("");
    const ev = log.events[x.e]?.id;
    const r = await fetch(`/api/zone/stats?event=${encodeURIComponent(ev)}&pass=${encodeURIComponent(x.id)}`).catch(() => null);
    const j = r?.ok ? await r.json() : null;
    const pass = j?.pass ?? j?.stats?.passes?.find((y: Pass) => y.id === x.id);
    if (pass) setOpen({ pass, params: j.params ?? {}, mission: log.events[x.e]?.title, event: ev, who: log.pilots[x.p]?.name }); else setMsg("login");
  };
  return { open, setOpen, show, msg };
}

/** The squadron's Greenie Board (public). */
export function GreenieBoard({ log, lang, params, only, last }: { log: FlightLog; lang: L; params: Params; only?: string; /** Only the row, no filters (La mia Landing Board has its own). */ last?: number }) {
  const L = S[lang].gb;
  const [f, setF] = useState<Filter>({});
  const [n0, setN] = useState(Number(params.gbLast ?? 20));
  const n = last || n0;
  const [src, setSrc] = useState<"" | "lso" | "auto">("");
  const [kc, setKc] = useState<"" | "1" | "3">("");
  const [dn, setDn] = useState<"" | "d" | "n">("");
  const fl = useMemo(() => filterLog(log, f), [log, f]);
  const d = useDebrief(log);
  const P = fl.passes.filter((x) => CARRIER_AC.test(x.ac) && (!src || (src === "lso" ? !x.auto : x.auto)) && (!kc || String(x.case) === kc) && (!dn || (dn === "n") === x.night));
  const ps = [...new Set(P.map((x) => x.p))].filter((p) => !only || fl.pilots[p]?.id === only);
  const rows = ps.map((p) => { const mine = sortPasses(P.filter((x) => x.p === p)); return { p, mine, g: gpa(mine, n), traps: mine.filter((x) => x.result === "trap").length }; })
    .sort((a, b) => (b.g ?? -1) - (a.g ?? -1));
  const thr = topRule(params, "th");
  const th = topHooks(log, thr);
  return (
    <div className="stx">
      {!only && <><p className="sub">{L.lead}</p><StatsNote lang={lang} /></>}
      {!last && <><FilterBar log={log} f={f} setF={setF} lang={lang} />
      <div className="sfilt"><span className="sf"><span className="lab">{L.last}</span><Dropdown label={L.last} value={String(n)} onChange={(v) => setN(Number(v))} items={[5, 10, 20, 30].map((x) => ({ v: String(x), t: `${x} ${L.passes}` }))} /></span>
        <span className="sf"><span className="lab">{L.src}</span><Dropdown label={L.src} value={src} onChange={(v) => setSrc(v as "" | "lso" | "auto")} items={[{ v: "", t: L.srcAll }, { v: "lso", t: L.srcLso }, { v: "auto", t: L.srcAuto }]} /></span>
        <span className="sf"><span className="lab">Case</span><Dropdown label="Case" value={kc} onChange={(v) => setKc(v as "" | "1" | "3")} items={[{ v: "", t: lang === "en" ? "All" : "Tutti" }, { v: "1", t: "Case I" }, { v: "3", t: "Case III" }]} /></span>
        <span className="sf"><span className="lab">{lang === "en" ? "Day / night" : "Giorno / notte"}</span><Dropdown label={lang === "en" ? "Day / night" : "Giorno / notte"} value={dn} onChange={(v) => setDn(v as "" | "d" | "n")} items={[{ v: "", t: lang === "en" ? "All" : "Tutti" }, { v: "d", t: lang === "en" ? "Day" : "Giorno" }, { v: "n", t: lang === "en" ? "Night" : "Notte" }]} /></span></div></>}
      {!only && <details className="fold" style={{ marginTop: 12, marginBottom: 12 }}><summary>{L.legend}</summary><div style={{ marginTop: 10 }}><GLegend lang={lang} /></div></details>}
      {rows.length ? <div className="swrap"><table className="gboard"><thead><tr><th>{L.pilot}</th><th>{L.gpa}</th><th>{L.last} {n} <span className="recent">· {lang === "en" ? "most recent on the left" : "il più recente a sinistra"}</span></th></tr></thead><tbody>
        {withCadets(rows, (r) => !!fl.pilots[r.p]?.cadet, lang, 3, (r) => <tr key={r.p}>
          <Who p={fl.pilots[r.p]} lang={lang}>{(th[fl.pilots[r.p]?.id ?? ""] ?? []).map((k) => <span key={k} className="tophook">TOP HOOK · {k}</span>)}<small>{r.traps} {r.traps === 1 ? (lang === "en" ? "trap" : "appontaggio") : L.traps.toLowerCase()}</small></Who>
          <td className="num">{r.g === null ? "–" : nf(r.g, lang, 2)}</td>
          <td><div className="row">{Array.from({ length: n }, (_, k) => r.mine[k] ?? null).map((x, k) => <GSquare key={k} p={x} onClick={x ? () => d.show(x) : undefined} title={x ? `${fl.events[x.e]?.title ?? ""}${x.comment ? ` · ${x.comment}` : ""}` : undefined} />)}</div></td>
        </tr>)}
      </tbody></table></div> : <p className="meta">{L.none}</p>}
      {!only && <p className="meta tlrule">Top Hook: {topRuleText(thr, lang, log)} · {lang === "en" ? `min. ${thr.min} traps` : `minimo ${thr.min} appontaggi`}</p>}
      {d.msg === "login" && <p className="meta">{L.login}</p>}
      {d.open && <PassDebrief pass={d.open.pass} params={d.open.params} mission={d.open.mission} event={d.open.event} who={d.open.who} lang={lang} onClose={() => d.setOpen(null)} />}
    </div>
  );
}

/** The pilot's own Greenie and trend (Zona Aggressors). */
