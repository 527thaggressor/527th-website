"use client";
// "Statistiche" of a mission (Tommy 8/12/2026, previews statistiche-tacview v2–v3):
// numbers per pilot, the key moments with light filters (A/A, A/G, take-offs,
// landings, losses, deleted, modified…), the A/A launches with the geometry, the
// carrier passes. Editor and admins correct everything: delete a duplicate, edit,
// add a moment by hand or from the Tacview, add a second Tacview (merged by time).
import { seatOf } from "@/lib/crew";
import { TacDrop } from "@/components/TacDrop";
import { StatsNote } from "./StatsNote";
import { Dropdown } from "./Dropdown";
import { useTacDup, recordTac } from "./TacDup";
import { tacFacts } from "@/lib/tacfile";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { MissionStats as MS, Moment, Pass } from "@/lib/tacstats";
import type { Review } from "@/lib/dcs-merge";
import { live, mslPass, regrade } from "@/lib/tacstats";
import { knownNames, type TacMap } from "@/lib/debrief";
import type { Params } from "@/lib/stats-params";
import { GSquare, PassDebrief } from "./Greenie";
import { LMark, LandingDetail } from "./Landing";
import { markFormations } from "@/lib/landing";
import { slideDir, slideLevel } from "@/lib/heli";
import { gradeLanding } from "@/lib/landing";
import { withDefaults } from "@/lib/stats-params";
import { acName, weaponName } from "@/lib/flight-log";

type Data = { stats: MS | null; editor: boolean; staff: boolean; test: boolean; params: Params };
const FT = 3.28084;
const hms = (ms: number) => new Date(ms).toISOString().slice(11, 19);
const nm = (m?: number) => (m === undefined ? "—" : (m / 1852).toFixed(1).replace(".", ","));
const r2 = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

/** Reads a Tacview in the browser, works out the statistics and saves them (merged with what's there if asked). */
export async function tacviewStats(event: string, text: string, fileName: string, add: boolean, known?: Set<string>): Promise<boolean> {
  const { analyze, merge } = await import("@/lib/tacstats");
  const cur = await fetch(`/api/zone/stats?event=${encodeURIComponent(event)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null) as Data | null;
  const st = analyze(text, fileName, cur?.params, known);
  const next = add && cur?.stats ? merge(cur.stats, st) : st;
  const r = await fetch("/api/zone/stats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, act: "save", stats: next }) }).catch(() => null);
  return !!r?.ok;
}

const T = {
  it: { title: "Statistiche della missione", none: "Ancora nessuna statistica: si calcolano da sole quando si carica il Tacview ufficiale.", files: "Dai Tacview", add: "Aggiungi un altro Tacview", addD: "Unito per orario: lo stesso evento non viene mai contato due volte.", reading: "Leggo il Tacview…", bad: "Non riesco a leggere questo Tacview.",
    pilot: "Pilota", ac: "Velivolo", sorties: "Sortite", hours: "Ore", aa: "Abb. A/A", ag: "Bers. A/G", ships: "Navi", lost: "Morti", aar: "Rifornimenti", traps: "Appontaggi", notMatched: "non abbinato",
    moments: "Momenti chiave", all: "Tutti", fAA: "A/A", fAG: "A/G", fTo: "Decolli", fLand: "Atterraggi", fLoss: "Perdite ed eiezioni", fFF: "Fuoco amico", fAar: "Rifornimenti", fTrap: "Appontaggi", fDel: "Eliminati", fEd: "Modificati",
    kinds: { takeoff: "DECOLLO", landing: "ATTERR.", aa: "A/A", ag: "A/G", ship: "NAVE", loss: "PERSO", eject: "EIEZIONE", refuel: "AAR", trap: "TRAP", manual: "A MANO" } as Record<string, string>,
    from: "da", shared: "condiviso", sharedW: "condiviso con", each: "a testa", sharedT: "In blu: ci sono abbattimenti condivisi, contati in parte (½ a testa se in due).", sharedLeg: "In blu gli abbattimenti condivisi: ognuno prende la sua parte (½ a testa se in due, ⅓ se in tre).", at: "a", del: "Elimina", restore: "Ripristina", edit: "Modifica", addM: "Aggiungi momento", fromTac: "Collega un evento del Tacview", byHand: "A mano", pick: "— scegli un lancio del Tacview —",
    time: "Ora (Z)", kind: "Tipo", target: "Bersaglio", weapon: "Arma", share: "Quota (0–1)", note: "Nota", save: "Salva", cancel: "Annulla", by: "Abbattuto da",
    launches: "Lanci aria-aria", launchesG: "Lanci aria-superficie", ltg: { tgt: "Bersaglio", dist: "Distanza", alt: "Quota di sgancio", spd: "Velocità", miss: "a {m} m dal bersaglio" }, lt: { time: "Ora", pilot: "Pilota", ac: "Velivolo", wpn: "Arma", tgt: "Bersaglio", dist: "Distanza", asp: "Aspetto", talt: "Quota bers.", tspd: "Vel. bers.", spd: "Propria vel.", alt: "Propria quota", res: "Esito", hit: "colpito", miss: "mancato" },
    passes: "Appontaggi", lands: "Atterraggi", openL: "Apri il debrief dell'atterraggio", scope: "Piloti", scAll: "Tutti", sc527: "527th", sc527D: "Solo aggressor e cadetti del 527th (con gli scontri in cui ci sono di mezzo)", open: "Apri il debrief dell'appontaggio", pilots: "Piloti", end: "Fine volo", ff: "Fuoco amico", ffD: "A parte: non conta come abbattimento né come bersaglio.", ffNone: "Nessun fuoco amico in questa missione.", ffShot: "colpito da", ffKill: "ha colpito",
    per: "Per pagina", prev: "‹ Prec.", next: "Succ. ›", page: "pag.",
    ends: { landed: "Rientrato", lost: "Abbattuto", crash: "Schianto", ejected: "Eiettato", disconnected: "Disconnesso", open: "Fine registrazione" } as Record<string, string>,
    clear: "Ricalcola da capo", clearSure: "Cancellare le statistiche di questa missione? Si rifanno ricaricando il Tacview.", edited: "modificato da {by}", manual: "aggiunto a mano", sortHidden: "Sortita eliminata",
    dcsFile: "Stats DCS", tagDcs: "DCS", tagEst: "DCS · stimata", tagTac: "Tacview", tagLso: "voto LSO di DCS", estT: "Arma dedotta dallo script (l'ultima lanciata dal pilota prima dell'abbattimento)", stat: "statica", bld: "edificio",
    rv: { title: "Da verificare", todo: "Da decidere", all: "Tutti", n: "#", kind: "Tipo", pilot: "Pilota", what: "Cosa non torna", state: "Stato", open: "Apri", again: "Rivedi", pending: "da decidere", def: "predefinita", sim: "simile {n}%",
      kinds: { kill: "Abbattimento", tackill: "Abbattimento", sortie: "Sortita" } as Record<string, string>, q: { kill: "È lo stesso abbattimento?", tackill: "Questo abbattimento c'è stato davvero?", sortie: "Di chi è questa sortita?" } as Record<string, string>,
      of: "caso {i} di {n} da decidere", decided: "deciso da {b}", rows: { time: "Ora", pilot: "Pilota", ac: "Velivolo", weapon: "Arma", target: "Bersaglio", dist: "Distanza", end: "Fine volo", from: "Decollo" } as Record<string, string>,
      intro: "Eventi che non combaciano con certezza tra Tacview e stats DCS. Finché nessuno risponde vale la scelta «predefinita».", ok: "Conferma", none: "Nessun dubbio: tutto abbinato da solo." } },
  en: { title: "Mission statistics", none: "No statistics yet: they're worked out when the official Tacview is uploaded.", files: "From the Tacviews", add: "Add another Tacview", addD: "Merged by time: the same event is never counted twice.", reading: "Reading the Tacview…", bad: "Can't read this Tacview.",
    pilot: "Pilot", ac: "Aircraft", sorties: "Sorties", hours: "Hours", aa: "A/A kills", ag: "A/G tgts", ships: "Ships", lost: "Deaths", aar: "Refuellings", traps: "Traps", notMatched: "not matched",
    moments: "Key moments", all: "All", fAA: "A/A", fAG: "A/G", fTo: "Take-offs", fLand: "Landings", fLoss: "Losses and ejections", fFF: "Friendly fire", fAar: "Refuelling", fTrap: "Traps", fDel: "Deleted", fEd: "Modified",
    kinds: { takeoff: "TAKE-OFF", landing: "LANDING", aa: "A/A", ag: "A/G", ship: "SHIP", loss: "LOST", eject: "EJECTION", refuel: "AAR", trap: "TRAP", manual: "BY HAND" } as Record<string, string>,
    from: "from", shared: "shared", sharedW: "shared with", each: "each", sharedT: "In blue: there are shared kills, counted in part (½ each when two).", sharedLeg: "Shared kills in blue: everyone gets their part (½ each when two, ⅓ when three).", at: "at", del: "Delete", restore: "Restore", edit: "Edit", addM: "Add a moment", fromTac: "Link a Tacview event", byHand: "By hand", pick: "— pick a launch from the Tacview —",
    time: "Time (Z)", kind: "Kind", target: "Target", weapon: "Weapon", share: "Share (0–1)", note: "Note", save: "Save", cancel: "Cancel", by: "Shot down by",
    launches: "Air-to-air launches", launchesG: "Air-to-surface launches", ltg: { tgt: "Target", dist: "Range", alt: "Release altitude", spd: "Speed", miss: "{m} m from the target" }, lt: { time: "Time", pilot: "Pilot", ac: "Aircraft", wpn: "Weapon", tgt: "Target", dist: "Range", asp: "Aspect", talt: "Tgt alt", tspd: "Tgt speed", spd: "Own speed", alt: "Own alt", res: "Result", hit: "hit", miss: "missed" },
    passes: "Carrier passes", lands: "Landings", openL: "Open the landing detail", scope: "Pilots", scAll: "All", sc527: "527th", sc527D: "Only the 527th aggressors and cadets (with the fights they are part of)", open: "Open the landing debrief", pilots: "Pilots", end: "End of flight", ff: "Friendly fire", ffD: "Kept apart: never a kill or a target.", ffNone: "No friendly fire in this mission.", ffShot: "hit by", ffKill: "hit",
    per: "Per page", prev: "‹ Prev", next: "Next ›", page: "p.",
    ends: { landed: "Back home", lost: "Shot down", crash: "Crash", ejected: "Ejected", disconnected: "Disconnected", open: "Recording ended" } as Record<string, string>,
    clear: "Work out again", clearSure: "Delete this mission's statistics? Upload the Tacview again to rebuild them.", edited: "edited by {by}", manual: "added by hand", sortHidden: "Sortie deleted",
    dcsFile: "DCS stats", tagDcs: "DCS", tagEst: "DCS · estimated", tagTac: "Tacview", tagLso: "DCS LSO grade", estT: "Weapon worked out by the script (the last one the pilot fired before the kill)", stat: "static", bld: "building",
    rv: { title: "To check", todo: "To decide", all: "All", n: "#", kind: "Kind", pilot: "Pilot", what: "What doesn't match", state: "State", open: "Open", again: "Review", pending: "to decide", def: "default", sim: "{n}% alike",
      kinds: { kill: "Kill", tackill: "Kill", sortie: "Sortie" } as Record<string, string>, q: { kill: "Is it the same kill?", tackill: "Did this kill really happen?", sortie: "Whose sortie is this?" } as Record<string, string>,
      of: "case {i} of {n} to decide", decided: "decided by {b}", rows: { time: "Time", pilot: "Pilot", ac: "Aircraft", weapon: "Weapon", target: "Target", dist: "Range", end: "End of flight", from: "Take-off" } as Record<string, string>,
      intro: "Events that don't surely match between the Tacview and the DCS stats. Until somebody answers, the «default» choice holds.", ok: "Confirm", none: "No doubts: everything matched on its own." } },
};

export function MissionStats({ event, lang, tm, names, ours, readAcmi, onText }: { event: string; lang: string; tm: TacMap | null; names: (id: string) => string; /** 527th members (aggressors and cadets) */ ours?: (id: string) => boolean; readAcmi: (f: File) => Promise<string>; onText?: (text: string) => Promise<TacMap | null | void> }) {
  const L = T[lang === "en" ? "en" : "it"];
  const [d, setD] = useState<Data | null>(null);
  const [flt, setFlt] = useState("all");
  // Piloti: Tutti | 527th (Tommy 11/12/2026): one choice for every section of the page.
  const [only, setOnly] = useState(false);
  const [land, setLand] = useState<{ s: MS["sorties"][number] } | null>(null);
  const [per, setPer] = useState(15);
  const [pg, setPg] = useState(0);
  const [msg, setMsg] = useState("");
  const dup = useTacDup(lang);
  const [form, setForm] = useState<Partial<Moment> | null>(null);
  const [pass, setPass] = useState<Pass | null>(null);
  const [rvAll, setRvAll] = useState(false);
  const [rvOpen, setRvOpen] = useState<Review | null>(null);
  const load = () => fetch(`/api/zone/stats?event=${encodeURIComponent(event)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then(setD).catch(() => {});
  useEffect(() => { load(); }, [event]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = d?.stats;
  const member = (tac?: string) => { const id = tac ? tm?.map[tac] : undefined; return id && id !== "__ai" ? names(id) : null; };
  const who = (tac?: string) => member(tac) ?? tac ?? "—";
  // Stats DCS (Tommy 14/12): where each record comes from, once a DCS file is merged.
  const tag = (src?: string, est?: boolean) => (!st?.dcs ? null : est ? <span className="src est" title={L.estT}>{L.tagEst}</span> : src ? <span className="src dcs">{L.tagDcs}</span> : <span className="src tac">{L.tagTac}</span>);
  // Multicrew (Tommy 11/12): the other seats, under the pilot.
  const crewLine = (tac: string, ac: string) => { const seat = seatOf(ac), ids = tm?.crew?.[tac] ?? []; return seat && ids.length ? <small className="meta crewl"> · {lang === "en" ? seat.en : seat.it} {ids.map(names).join(", ")}</small> : null; };
  const isOurs = (tac?: string) => { const id = tac ? tm?.map[tac] : undefined; return !!id && id !== "__ai" && (ours ? ours(id) : true); };
  const keep = (...tacs: (string | undefined)[]) => !only || tacs.some(isOurs);
  const rows = useMemo(() => {
    if (!st) return [];
    const ms = live(st.moments);
    return Object.entries(st.pilots).map(([tac, p]) => {
      const ss = live(st.sorties).filter((s) => s.pilot === tac);
      const sum = (k: string) => ms.filter((m) => m.pilot === tac && m.kind === k && !m.tk).reduce((a, m) => a + (m.share ?? 1), 0);
      const shd = (k: string) => ms.some((m) => m.pilot === tac && m.kind === k && !m.tk && !!m.with);
      // Every aircraft the pilot flew, one per sortie in order (Tommy 17/12): not just the first slot.
      const acs = [...new Set(ss.map((s) => s.ac))];
      return { tac, ac: acs[0] ?? p.ac, acs: acs.length ? acs : [p.ac], sorties: ss.length, hours: ss.reduce((a, s) => a + s.dur, 0) / 3600, aa: sum("aa"), ag: sum("ag"), ship: sum("ship"), shAa: shd("aa"), shAg: shd("ag"), shShip: shd("ship"), lost: ss.filter((s) => s.end === "lost" || s.end === "ejected" || s.end === "crash").length,
        ends: ss.map((s) => s.end),
        aar: ss.reduce((a, s) => a + s.refuels.length, 0), traps: live(st.passes).filter((x) => x.pilot === tac && x.result === "trap").length };
    }).filter((r) => (r.sorties || r.aa || r.ag) && keep(r.tac)).sort((a, b) => who(a.tac).localeCompare(who(b.tac)));
  }, [st, tm, only]); // eslint-disable-line react-hooks/exhaustive-deps
  const num = (v: number, sh: boolean) => sh ? <span className="mshare" title={L.sharedT}>{r2(v)}</span> : r2(v);
  const frac = (x: number) => ({ 0.5: "½", 0.333: "⅓", 0.25: "¼", 0.2: "⅕" } as Record<number, string>)[x] ?? r2(x);
  if (!d) return null;
  const post = async (body: Record<string, unknown>) => { const r = await fetch("/api/zone/stats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, ...body }) }); if (r.ok) await load(); return r.ok; };
  const addTac = async (f?: File) => {
    if (!f) return;
    setMsg(L.reading);
    try {
      const text = await readAcmi(f);
      const a = await dup.check(f, event);
      if (!a.go) { setMsg(""); return; }
      // Names first: who is matched to a member counts as a player in the statistics.
      const t2 = (await onText?.(text)) || tm;
      const ok = await tacviewStats(event, text, f.name, true, knownNames(t2));
      if (ok) await recordTac(event, { sha: a.sha, name: f.name, size: f.size, ...tacFacts(text), origin: "extra" });
      setMsg(ok ? "" : L.bad); load();
    } catch { setMsg(L.bad); }
  };
  const FILTERS: [string, string, (m: Moment) => boolean][] = [
    ["all", L.all, (m) => !m.hidden], ["aa", L.fAA, (m) => !m.hidden && m.kind === "aa" && !m.tk], ["ag", L.fAG, (m) => !m.hidden && (m.kind === "ag" || m.kind === "ship") && !m.tk],
    ["to", L.fTo, (m) => !m.hidden && m.kind === "takeoff"], ["land", L.fLand, (m) => !m.hidden && m.kind === "landing"], ["loss", L.fLoss, (m) => !m.hidden && (m.kind === "loss" || m.kind === "eject")], ["ff", L.fFF, (m) => !m.hidden && !!m.tk],
    ["aar", L.fAar, (m) => !m.hidden && m.kind === "refuel"], ["trap", L.fTrap, (m) => !m.hidden && m.kind === "trap"], ["del", L.fDel, (m) => !!m.hidden], ["ed", L.fEd, (m) => !!m.edited || !!m.manual],
  ];
  const inScope = (m: Moment) => keep(m.pilot, m.targetPilot, m.byPilot);
  const fn0 = FILTERS.find((x) => x[0] === flt)![2];
  const fn = (m: Moment) => inScope(m) && fn0(m);
  const text = (m: Moment) => {
    const p = <b>{who(m.pilot)}</b>;
    switch (m.kind) {
      case "aa": case "ag": case "ship": return <>{p} · {m.target}{m.cls ? ` (${m.cls === "static" ? L.stat : L.bld})` : ""}{m.targetPilot ? ` (${who(m.targetPilot)})` : ""} · {m.weapon ? weaponName(m.weapon) : ""}{m.dist ? ` · ${nm(m.dist)} nm` : ""}{m.with ? <span className="mshare"> · {L.sharedW} {m.with.filter((x) => x !== m.pilot).map(who).join(", ")} · {frac(m.share ?? 1)} {L.each}</span> : null}{m.tk ? <b className="ffw"> · ⚠ {L.ff.toLowerCase()}</b> : ""}</>;
      case "loss": return <>{p} ({m.ac}){m.text === "crash" ? ` · ${L.ends.crash.toLowerCase()}` : ""}{m.by ? <> · {L.by} {m.byPilot ? who(m.byPilot) : m.by}{m.weapon ? ` · ${m.weapon}` : ""}</> : null}{m.tk ? <b className="ffw"> · ⚠ {L.ff.toLowerCase()}</b> : ""}</>;
      case "refuel": return <>{p} · {m.target} · {m.text}</>;
      case "trap": return <>{p} · {m.target} · {m.text}</>;
      default: return <>{p}{m.ac ? ` · ${acName(m.ac)}` : ""}{m.place ? ` · ${m.place}` : ""}{m.target ? ` · ${m.target}` : ""}{m.text ? ` · ${m.text}` : ""}</>;
    }
  };
  const unlinked = st ? st.launches.filter((l) => !l.hit) : [];
  const aaL = st ? st.launches.filter((l) => l.aa && keep(l.pilot)) : [];
  const agL = st ? st.launches.filter((l) => !l.aa && keep(l.pilot)) : [];
  const passes = st ? st.passes.filter((p) => keep(p.pilot)).map((p) => regrade(mslPass(p), withDefaults(d.params))) : [];
  // Runway landings (Landing Board) of this mission: the round with the grade, then the detail.
  const P = withDefaults(d.params);
  const lands = st ? markFormations(live(st.sorties), P).filter((x) => x.land && !x.land.carrier && x.land.path && keep(x.pilot)).sort((a, b) => a.land!.at - b.land!.at) : [];
  // Key moments a page at a time (Tommy 8/12: 15, 30, 60 or all).
  const list = st ? st.moments.filter(fn) : [];
  const pages = per ? Math.max(1, Math.ceil(list.length / per)) : 1;
  const page = Math.min(pg, pages - 1);
  const shown = per ? list.slice(page * per, page * per + per) : list;
  const endsText = (es: string[]) => { const c = new Map<string, number>(); for (const e of es) c.set(e, (c.get(e) ?? 0) + 1); return [...c.entries()].map(([e, n]) => `${L.ends[e] ?? e}${n > 1 ? ` ×${n}` : ""}`).join(" · "); };
  return (
    <div className="stx" id="statistiche" data-guide="after/stats">
      {dup.dialog}
      <h3>{L.title}</h3>
      <StatsNote lang={lang} />
      {!st && <p className="meta">{L.none}</p>}
      {st && <p className="sub">{st.files.length > 0 && <>{L.files}: {st.files.map((f) => f.name).join(" · ")}</>}{st.dcs && <>{st.files.length > 0 ? " · " : ""}{L.dcsFile}: {st.dcs.file} ({st.dcs.seq})</>}</p>}
      {st && <div className="sfilt sscope"><span className="lab">{L.scope}</span><div className="schips">
        <button type="button" className={only ? "" : "on"} aria-pressed={!only} onClick={() => { setOnly(false); setPg(0); }}>{L.scAll}</button>
        <button type="button" className={only ? "on" : ""} aria-pressed={only} title={L.sc527D} onClick={() => { setOnly(true); setPg(0); }}>{L.sc527}</button>
      </div></div>}
      {d.editor && (
        <div className="sfilt">
          <TacDrop lang={lang} onPick={(f) => addTac(f)} />
          <span className="meta">{L.addD}</span>
          {st && <button type="button" className="btn s o" onClick={() => confirm(L.clearSure) && post({ act: "clear" })}>{L.clear}</button>}
          {msg && <span className="meta">{msg}</span>}
        </div>
      )}
      {st && <>
        <Sec title={L.pilots} n={rows.length}>
        <div className="swrap"><table className="stbl pstbl">
          <thead><tr><th>{L.pilot}</th><th>{L.ac}</th><th className="r">{L.sorties}</th><th className="r">{L.hours}</th><th className="r">{L.aa}</th><th className="r">{L.ag}</th><th className="r">{L.ships}</th><th className="r">{L.lost}</th><th className="r">{L.aar}</th><th className="r">{L.traps}</th><th>{L.end}</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.tac}><td>{member(r.tac) ?? <>{r.tac} <span className="meta">({L.notMatched})</span></>}{crewLine(r.tac, r.ac)}<small className="pac">{r.acs.map(acName).join(" · ")}</small></td><td>{r.acs.map((a) => <div key={a}>{acName(a)}</div>)}</td><td className="r">{r.sorties}</td><td className="r">{r.hours.toFixed(1).replace(".", ",")}</td><td className="r">{num(r.aa, r.shAa)}</td><td className="r">{num(r.ag, r.shAg)}</td><td className="r">{num(r.ship, r.shShip)}</td><td className="r">{r.lost}</td><td className="r">{r.aar}</td><td className="r">{r.traps}</td><td className="meta">{endsText(r.ends)}</td></tr>)}</tbody>
        </table></div>
        {rows.some((r) => r.shAa || r.shAg || r.shShip) && <p className="meta mshleg"><span className="mshare">■</span> {L.sharedLeg}</p>}
        </Sec>

        <Sec title={L.moments} n={st.moments.filter((m) => !m.hidden && inScope(m)).length}>
        <div className="schips">{FILTERS.map(([k, n, f]) => <button type="button" key={k} className={flt === k ? "on" : ""} onClick={() => { setFlt(k); setPg(0); }}>{n} <span className="meta">{st.moments.filter((m) => inScope(m) && f(m)).length}</span></button>)}</div>
        {d.editor && !form && <div className="sfilt"><button type="button" className="btn s o" onClick={() => setForm({ kind: "aa", at: st.start })}>{L.addM}</button></div>}
        {form && <MomentForm L={L} form={form} setForm={setForm} pilots={Object.keys(st.pilots)} who={who} launches={unlinked} onSave={async (m) => { if (await post({ act: "moment", moment: m })) setForm(null); }} />}
        <div className="swrap"><table className="stbl mtbl">
          <tbody>{shown.map((m) => (
            <tr key={m.id} className={`${m.hidden ? "hid" : ""}${m.edited || m.manual ? " ed" : ""}`}>
              <td className="meta" style={{ whiteSpace: "nowrap" }}>{hms(m.at)}</td>
              <td><span className={`mk-kind mk-${m.kind}`}>{L.kinds[m.kind]}</span></td>
              <td>{text(m)}{!m.manual && <> {tag(m.src, m.est)}</>}{(m.edited || m.manual) && <span className="meta"> · {m.manual ? L.manual : L.edited.replace("{by}", m.edited!.by)}</span>}</td>
              {d.editor && <td><div className="sacts">
                {!m.hidden && <button type="button" onClick={() => setForm(m)}>{L.edit}</button>}
                <button type="button" onClick={() => post({ act: "hide", what: "moment", id: m.id, hidden: !m.hidden })}>{m.hidden ? L.restore : L.del}</button>
              </div></td>}
            </tr>))}</tbody>
        </table></div>
        <div className="spager">
          <span className="meta">{L.per}</span> <Dropdown small label={L.per} value={String(per)} onChange={(v) => { setPer(Number(v)); setPg(0); }} items={[15, 30, 60, 0].map((n) => ({ v: String(n), t: n ? String(n) : L.all }))} />
          {pages > 1 && <>
            <button type="button" className="btn s o" disabled={page === 0} onClick={() => setPg(page - 1)}>{L.prev}</button>
            <span className="meta">{L.page} {page + 1}/{pages}</span>
            <button type="button" className="btn s o" disabled={page >= pages - 1} onClick={() => setPg(page + 1)}>{L.next}</button>
          </>}
        </div>
        </Sec>

        {aaL.length > 0 && <Sec title={L.launches} n={aaL.length}>
          <div className="swrap"><table className="stbl">
            <thead><tr><th>{L.lt.time}</th><th>{L.lt.pilot}</th><th>{L.lt.ac}</th><th>{L.lt.wpn}</th><th>{L.lt.tgt}</th><th className="r">{L.lt.dist}</th><th className="r">{L.lt.asp}</th><th className="r">{L.lt.talt}</th><th className="r">{L.lt.tspd}</th><th className="r">{L.lt.spd}</th><th className="r">{L.lt.alt}</th><th>{L.lt.res}</th></tr></thead>
            <tbody>{aaL.map((l) => (
              <tr key={l.id}><td className="meta">{hms(l.at)}</td><td>{who(l.pilot)}</td><td>{acName(l.ac)}</td><td>{weaponName(l.weapon)}</td><td>{l.target ?? "—"}</td>
                <td className="r">{l.dist ? `${nm(l.dist)} nm` : "—"}</td><td className="r">{l.aspect !== undefined ? `${l.aspect}°` : "—"}</td>
                <td className="r">{l.tAlt !== undefined ? `${Math.round(l.tAlt * FT).toLocaleString("it")} ft` : "—"}</td><td className="r">{l.tSpd !== undefined ? `${l.tSpd} kt` : "—"}</td>
                <td className="r">{l.spd !== undefined ? `${l.spd} kt` : "—"}</td><td className="r">{l.alt !== undefined ? `${Math.round(l.alt * FT).toLocaleString("it")} ft` : "—"}</td>
                <td className={l.hit ? "ev-ok" : "meta"}>{l.hit ? L.lt.hit : L.lt.miss} {tag(l.src)}</td></tr>))}</tbody>
          </table></div>
        </Sec>}

        {agL.length > 0 && <Sec title={L.launchesG} n={agL.length}>
          <div className="swrap"><table className="stbl">
            <thead><tr><th>{L.lt.time}</th><th>{L.lt.pilot}</th><th>{L.lt.ac}</th><th>{L.lt.wpn}</th><th>{L.ltg.tgt}</th><th className="r">{L.ltg.dist}</th><th className="r">{L.ltg.alt}</th><th className="r">{L.ltg.spd}</th><th>{L.lt.res}</th></tr></thead>
            <tbody>{agL.map((l) => (
              <tr key={l.id}><td className="meta">{hms(l.at)}</td><td>{who(l.pilot)}</td><td>{acName(l.ac)}</td><td>{weaponName(l.weapon)}</td><td>{l.target ?? "—"}</td>
                <td className="r">{l.dist ? `${nm(l.dist)} nm` : "—"}</td>
                <td className="r">{l.alt !== undefined ? `${Math.round(l.alt * FT).toLocaleString("it")} ft` : "—"}</td><td className="r">{l.spd !== undefined ? `${l.spd} kt` : "—"}</td>
                <td className={l.hit ? "ev-ok" : "meta"}>{l.hit ? L.lt.hit : l.miss !== undefined ? `${L.lt.miss} · ${L.ltg.miss.replace("{m}", String(l.miss))}` : L.lt.miss} {tag(l.src)}</td></tr>))}</tbody>
          </table></div>
        </Sec>}

        {passes.length > 0 && <Sec title={L.passes} n={live(passes).length}>
          <div className="swrap"><table className="stbl"><tbody>{passes.map((p) => (
            <tr key={p.id} className={p.hidden ? "hid" : ""}>
              <td style={{ width: 44 }}><GSquare p={p} onClick={() => setPass(p)} title={L.open} /></td>
              <td><b>{who(p.pilot)}</b> · {acName(p.ac)} · {p.ship} · <span className="lso">{p.comment || p.grade}</span>{p.src && p.auto !== false ? <> <span className="src dcs">{L.tagLso}</span></> : st.dcs ? <> {tag()}</> : null}</td>
              <td className="meta">{hms(p.at)}</td>
              {d.editor && <td><div className="sacts"><button type="button" onClick={() => post({ act: "hide", what: "pass", id: p.id, hidden: !p.hidden })}>{p.hidden ? L.restore : L.del}</button></div></td>}
            </tr>))}</tbody></table></div>
        </Sec>}

        {d.editor && st.dcs && (() => {
          const R = L.rv, all = st.review ?? [], todo = all.filter((r) => !r.pick), list = rvAll || !todo.length ? all : todo;
          return <Sec title={R.title} n={todo.length} open={false}>
            <div data-guide="after/review">
            <p className="meta">{all.length ? R.intro : R.none}</p>
            {all.length > 0 && <>
              <div className="sfilt"><div className="schips"><button type="button" className={rvAll || !todo.length ? "" : "on"} onClick={() => setRvAll(false)}>{R.todo} <span className="meta">{todo.length}</span></button><button type="button" className={rvAll || !todo.length ? "on" : ""} onClick={() => setRvAll(true)}>{R.all} <span className="meta">{all.length}</span></button></div></div>
              <div className="swrap"><table className="stbl vlist"><thead><tr><th>{R.n}</th><th>{R.kind}</th><th>{R.pilot}</th><th>{R.what}</th><th>{R.state}</th><th></th></tr></thead>
                <tbody>{list.map((r) => { const o = r.opts.find((x) => x.v === r.pick); return (
                  <tr key={r.id} className={r.pick ? "vdone" : ""}><td className="meta">{all.indexOf(r) + 1}</td><td>{R.kinds[r.kind]}</td><td><b>{r.kind === "sortie" ? r.pilot : who(r.pilot)}</b> · {acName(r.ac)}</td><td className="meta">{lang === "en" ? r.what.en : r.what.it}</td>
                    <td>{o ? <span className="vst ok" title={r.by ? R.decided.replace("{b}", r.by) : undefined}>✓ {lang === "en" ? o.en : o.it}</span> : <span className="vst todo">{R.pending}</span>}</td>
                    <td><button type="button" className="btn s o" onClick={() => setRvOpen(r)}>{r.pick ? R.again : R.open}</button></td></tr>); })}</tbody></table></div>
            </>}
          </div>
          </Sec>;
        })()}

        {lands.length > 0 && <Sec title={L.lands} n={lands.length}>
          <div className="swrap"><table className="stbl"><tbody>{lands.map((x) => { const l = x.land!, g = gradeLanding(l, acName(x.ac), P, x.end); return (
            <tr key={x.id}>
              <td style={{ width: 44 }}><LMark l={{ pts: g.pts, fm: l.form, night: l.night, star: g.star, long: g.long, big: g.big, crash: g.crash, heli: !!l.hl, sl: l.hl && slideLevel(l.hl, P) > 0 ? slideDir(l.hl.sl) : undefined, site: l.hl?.site }} onClick={() => setLand({ s: x })} title={L.openL} /></td>
              <td><b>{who(x.pilot)}</b> · {acName(x.ac)}{l.rw ? ` · ${l.rw.ab} ${l.rw.name}` : l.place ? ` · ${l.place}` : ""} · {Math.abs(Math.round(l.fpm))} ft/min</td>
              <td className="meta">{hms(l.at)}</td>
            </tr>); })}</tbody></table></div>
        </Sec>}
      </>}
      {land && <LandingDetail o={{ land: land.s.land!, ac: acName(land.s.ac), pilot: who(land.s.pilot), event, sortie: land.s.id, end: land.s.end, params: d.params, editor: d.editor }} lang={lang === "en" ? "en" : "it"} onClose={() => { setLand(null); load(); }} />}
      {rvOpen && st && <ReviewBox r={rvOpen} L={L} lang={lang} who={who} todo={(st.review ?? []).filter((x) => !x.pick)} onClose={() => setRvOpen(null)} onPick={async (v) => { if (await post({ act: "dcs-decide", id: rvOpen.id, v })) setRvOpen(null); }} />}
      {pass && <PassDebrief pass={{ ...pass, pilot: who(pass.pilot) }} params={d.params} lang={lang} canEdit={d.editor} onClose={() => setPass(null)} onSave={async (u) => { await post({ act: "pass", id: pass.id, ...u }); setPass(null); }} />}
    </div>
  );
}

function MomentForm({ L, form, setForm, pilots, who, launches, onSave }: { L: (typeof T)["it"]; form: Partial<Moment>; setForm: (m: Partial<Moment> | null) => void; pilots: string[]; who: (t?: string) => string; launches: MS["launches"]; onSave: (m: Partial<Moment>) => void }) {
  const set = (k: keyof Moment, v: unknown) => setForm({ ...form, [k]: v });
  const time = form.at ? new Date(form.at).toISOString().slice(11, 19) : "";
  const setTime = (v: string) => { const base = new Date(form.at ?? Date.now()); const [h, m, s] = v.split(":").map(Number); base.setUTCHours(h || 0, m || 0, s || 0); set("at", base.getTime()); };
  return (
    <div className="sform">
      {!form.id && launches.length > 0 && <label style={{ gridColumn: "1/-1" }}>{L.fromTac}
        <select value={form.ref ?? ""} onChange={(e) => { const l = launches.find((x) => x.id === e.target.value); if (l) setForm({ ...form, ref: l.id, kind: "aa", at: l.at, pilot: l.pilot, ac: l.ac, weapon: l.weapon, target: l.target, dist: l.dist }); else setForm({ ...form, ref: undefined }); }}>
          <option value="">{L.pick}</option>{launches.map((l) => <option key={l.id} value={l.id}>{new Date(l.at).toISOString().slice(11, 19)} · {who(l.pilot)} · {l.weapon} → {l.target ?? "?"}</option>)}
        </select></label>}
      <label>{L.time}<input value={time} onChange={(e) => setTime(e.target.value)} placeholder="hh:mm:ss" /></label>
      <label>{L.kind}<select value={form.kind} onChange={(e) => set("kind", e.target.value)}>{Object.entries(L.kinds).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      <label>{L.pilot}<select value={form.pilot ?? ""} onChange={(e) => set("pilot", e.target.value)}><option value="">—</option>{pilots.map((p) => <option key={p} value={p}>{who(p)}</option>)}</select></label>
      <label>{L.target}<input value={form.target ?? ""} onChange={(e) => set("target", e.target.value)} /></label>
      <label>{L.weapon}<input value={form.weapon ?? ""} onChange={(e) => set("weapon", e.target.value)} /></label>
      <label>{L.share}<input value={form.share ?? ""} onChange={(e) => set("share", e.target.value)} placeholder="1" /></label>
      <label style={{ gridColumn: "1/-1" }}>{L.note}<input value={form.text ?? ""} onChange={(e) => set("text", e.target.value)} /></label>
      <div style={{ gridColumn: "1/-1", display: "flex", gap: 8 }}>
        <button type="button" className="btn s" onClick={() => onSave(form)}>{L.save}</button>
        <button type="button" className="btn s o" onClick={() => setForm(null)}>{L.cancel}</button>
      </div>
    </div>
  );
}

/** One doubt of «Da verificare» (Tommy 14/12): the question, the two events side by side (green = the same,
 *  yellow = different), the answers saying exactly what will count; «Conferma» closes it. */
function ReviewBox({ r, L, lang, who, todo, onClose, onPick }: { r: Review; L: (typeof T)["it"]; lang: string; who: (t?: string) => string; todo: Review[]; onClose: () => void; onPick: (v: string) => Promise<void> }) {
  const R = L.rv, en = lang === "en";
  const [v, setV] = useState(r.pick ?? r.def);
  const [busy, setBusy] = useState(false);
  const i = todo.findIndex((x) => x.id === r.id);
  const two = r.kind === "kill";
  // The texts name the pilot as the files do: show the member's callsign instead.
  const named = (t: string) => (r.kind === "sortie" || !r.pilot ? t : t.split(r.pilot).join(who(r.pilot)));
  const show = (x: string, k: string) => (k === "pilot" ? x.replace(/^([^·]+?)\s*·/, (_, n: string) => `${who(n.trim())} ·`) : x);
  const cell = (x: string | undefined, eq: boolean, k: string) => (x ? <td className={two ? (eq ? "eq" : "dif") : ""}>{show(x, k)}</td> : <td className="meta">—</td>);
  return (
    <div className="opmodal" role="dialog" aria-modal onClick={onClose}>
      <div className="opmodal-box wide rvbox" onClick={(e) => e.stopPropagation()}>
        <div className="rvhead"><h3>{R.q[r.kind]}</h3>{i >= 0 && <span className="meta">{R.of.replace("{i}", String(i + 1)).replace("{n}", String(todo.length))}</span>}</div>
        <table className="stbl vcmp"><thead><tr><th></th>{r.kind !== "sortie" && <th>Tacview <span className="src tac">{L.tagTac}</span></th>}{r.kind !== "tackill" && <th>Stats DCS <span className="src dcs">{L.tagDcs}</span></th>}</tr></thead>
          <tbody>{r.rows.map((x) => <tr key={x.k}><td>{R.rows[x.k] ?? x.k}</td>{r.kind !== "sortie" && cell(x.tac, x.eq, x.k)}{r.kind !== "tackill" && cell(x.dcs, x.eq, x.k)}</tr>)}</tbody></table>
        <div className="vopts">{r.opts.map((o) => (
          <label key={o.v} className={`vopt${v === o.v ? " on" : ""}`}><input type="radio" name={`rv-${r.id}`} checked={v === o.v} onChange={() => setV(o.v)} />
            <span><b>{named(en ? o.en : o.it)}</b><small>{named(en ? o.enD : o.itD)}</small></span>
            {o.v === r.def ? <em>{R.def}</em> : o.sim !== undefined ? <em className="sim">{R.sim.replace("{n}", String(o.sim))}</em> : <em />}</label>))}</div>
        <div className="wrow"><button type="button" className="btn s o" onClick={onClose}>{L.cancel}</button><button type="button" className="btn s" disabled={busy} onClick={async () => { setBusy(true); await onPick(v); setBusy(false); }}>{R.ok}</button></div>
      </div>
    </div>
  );
}

/** A section that folds and unfolds (Tommy 8/12: every section of the mission's statistics). */
function Sec({ title, n, children, open = true }: { title: string; n?: number; children: ReactNode; open?: boolean }) {
  return (
    <details className="ssec foldh" open={open}>
      <summary><span>{title}</span>{n !== undefined && <span className="fold-n">{n}</span>}</summary>
      {children}
    </details>
  );
}
