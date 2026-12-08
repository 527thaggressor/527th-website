"use client";
// Flight statistics from the Tacviews (Tommy 8/12/2026; previews statistiche-tacview v1–v3,
// record-personali v1–v3): filters, the pilot's page section, the squadron's "Il nostro anno
// in volo" with rankings, and the record tiles with their popup ("I tuoi migliori 3" +
// "Classifica 527th": the 1st on top, then who's ahead of you, you, who's behind).
import { useMemo, useState } from "react";
import { ord, filterLog, totals, byKey, weapons, RECORDS, recordTable, personalTop, rankWindow, nemesis, friendlyBy, type FlightLog, type Filter, type RecEntry, type RecordDef } from "@/lib/flight-log";
import { taskText } from "@/lib/ops";

type L = "it" | "en";
const T = {
  it: { year: "Anno", all: "Tutto", period: "Periodo", any: "Sempre", d30: "Ultimi 30 giorni", d90: "Ultimi 90 giorni", d365: "Ultimi 12 mesi", what: "Missioni", allM: "Tutte", training: "Solo training", ops: "Solo operazioni e campagne", camp: "Campagna", ac: "Velivolo", allAc: "Tutti i velivoli",
    sorties: "Sortite", hours: "Ore di volo", aa: "Velivoli abbattuti", ag: "Bersagli a terra", ship: "Navi affondate", helo: "Elicotteri abbattuti", surv: "Survivability", survD: "sortite rientrate alla base", aar: "Rifornimenti in volo", missions: "Missioni",
    byTask: "Per tipo di missione", byTaskD: "Le statistiche per ruolo: cosa fai di più e dove rendi di più.", most: "Ruolo più svolto", byAc: "Sortite per velivolo", task: "Tipo", ac1: "Velivolo", acTop: "Velivolo più usato",
    weapons: "Armi e precisione", weaponsD: "Lanci e colpi a segno, senza il cannone.", weapon: "Arma", shots: "Lanci", hits: "A segno", pct: "Precisione",
    records: "Record personali", recordsD: "Clicca su un record per i dettagli: i tuoi migliori 3 e la classifica del 527th.", click: "clicca per i dettagli", none: "ancora nessuno", inSq: "in squadriglia",
    mine: "I tuoi migliori 3", rank: "Classifica 527th", pilots: "piloti", close: "Chiudi", you: "tu",
    last: "Ultime sortite", date: "Data", mission: "Missione", dur: "Durata", end: "Esito", ends: { landed: "Rientrato", lost: "Abbattuto", crash: "Schianto", ejected: "Eiettato", disconnected: "Disconnesso", open: "Fine registrazione" },
    nemesis: "Chi ti ha abbattuto", nemesisD: "Chi ti ha mandato giù più spesso (nemici).", nobody: "Nessuno, finora.",
    ff: "Fuoco amico", ffD: "A parte: non conta come abbattimento.", ffBy: "Chi ti ha colpito della tua parte", ffMine: "Colpiti da te della tua parte", ffK: "Fuoco amico", ffKd: "uccisioni della tua parte", noFF: "Nessuno: bene così.", neg: "record negativo",
    empty: "Nessuna sortita nei Tacview con questi filtri. Le statistiche arrivano dai Tacview caricati nel dopo missione.", src: "Dai Tacview delle missioni.",
    groups: { aa: "Aria-aria", ag: "Aria-suolo", volo: "Volo", surv: "Sopravvivenza", app: "Carrier Ops" }, shared: "condiviso" },
  en: { year: "Year", all: "All", period: "Period", any: "Always", d30: "Last 30 days", d90: "Last 90 days", d365: "Last 12 months", what: "Missions", allM: "All", training: "Training only", ops: "Operations and campaigns only", camp: "Campaign", ac: "Aircraft", allAc: "All aircraft",
    sorties: "Sorties", hours: "Flight hours", aa: "Aircraft shot down", ag: "Ground targets", ship: "Ships sunk", helo: "Helicopters shot down", surv: "Survivability", survD: "sorties back to base", aar: "Air-to-air refuelling", missions: "Missions",
    byTask: "By mission type", byTaskD: "Statistics by role: what you do most and where you do best.", most: "Most flown role", byAc: "Sorties by aircraft", task: "Type", ac1: "Aircraft", acTop: "Most used aircraft",
    weapons: "Weapons and accuracy", weaponsD: "Launches and hits, without the gun.", weapon: "Weapon", shots: "Launches", hits: "Hits", pct: "Accuracy",
    records: "Personal records", recordsD: "Click a record for the details: your best 3 and the 527th ranking.", click: "click for details", none: "none yet", inSq: "in the squadron",
    mine: "Your best 3", rank: "527th ranking", pilots: "pilots", close: "Close", you: "you",
    last: "Last sorties", date: "Date", mission: "Mission", dur: "Length", end: "Outcome", ends: { landed: "Back home", lost: "Shot down", crash: "Crash", ejected: "Ejected", disconnected: "Disconnected", open: "Recording ended" },
    nemesis: "Who shot you down", nemesisD: "Who brought you down most often (enemies).", nobody: "Nobody, so far.",
    ff: "Friendly fire", ffD: "Kept apart: never a kill.", ffBy: "Who hit you from your own side", ffMine: "Your own side hit by you", ffK: "Friendly fire", ffKd: "own-side kills", noFF: "None: keep it that way.", neg: "negative record",
    empty: "No sorties in the Tacviews with these filters. Statistics come from the Tacviews uploaded after the mission.", src: "From the missions' Tacviews.",
    groups: { aa: "Air-to-air", ag: "Air-to-ground", volo: "Flying", surv: "Survival", app: "Carrier Ops" }, shared: "shared" },
};
export const GROUP_COLOR: Record<RecordDef["group"], string> = { aa: "#ec1b30", ag: "#f28a1c", volo: "#3a8fd8", surv: "#3fbf6a", app: "#2bb3b1" };
export const nf = (n: number, lang: L, d = 1) => n.toLocaleString(lang === "en" ? "en-GB" : "it-IT", { maximumFractionDigits: d });
const fmtDate = (iso: string, lang: L) => new Date(iso).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Rome" });

/** Filter bar shared by the pilot page, the squadron and the Greenie Board. */
export function FilterBar({ log, f, setF, lang, ac = true }: { log: FlightLog; f: Filter; setF: (f: Filter) => void; lang: L; ac?: boolean }) {
  const L = T[lang];
  const years = [...new Set(log.events.map((e) => new Date(e.date).getFullYear()))].sort((a, b) => b - a);
  const camps = [...new Set(log.events.map((e) => e.campaign).filter((x): x is string => !!x))];
  const acs = [...new Set(log.sorties.map((s) => s.ac))].sort();
  const what = f.campaign ? `c:${f.campaign}` : f.kind ?? "";
  return (
    <div className="sfilt">
      <span className="lab">{L.year}</span>
      <select value={f.year ?? ""} onChange={(e) => setF({ ...f, year: e.target.value ? Number(e.target.value) : undefined, days: undefined })}><option value="">{L.all}</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
      <span className="lab">{L.period}</span>
      <select value={f.days ?? ""} onChange={(e) => setF({ ...f, days: e.target.value ? Number(e.target.value) : undefined, year: undefined })}><option value="">{L.any}</option><option value="30">{L.d30}</option><option value="90">{L.d90}</option><option value="365">{L.d365}</option></select>
      <span className="lab">{L.what}</span>
      <select value={what} onChange={(e) => { const v = e.target.value; setF({ ...f, kind: v === "training" || v === "ops" ? v : undefined, campaign: v.startsWith("c:") ? v.slice(2) : undefined }); }}>
        <option value="">{L.allM}</option><option value="training">{L.training}</option><option value="ops">{L.ops}</option>
        {camps.length > 0 && <optgroup label={L.camp}>{camps.map((c) => <option key={c} value={`c:${c}`}>{c}</option>)}</optgroup>}
      </select>
      {ac && <><span className="lab">{L.ac}</span><select value={f.ac ?? ""} onChange={(e) => setF({ ...f, ac: e.target.value || undefined })}><option value="">{L.allAc}</option>{acs.map((a) => <option key={a} value={a}>{a}</option>)}</select></>}
    </div>
  );
}

const recValue = (def: RecordDef, v: number, lang: L) => `${nf(v, lang, def.unit === "h" || def.unit === "nm" || def.unit === "min" ? 1 : 2)}${def.unit ? ` ${def.unit}` : ""}`;
const where = (log: FlightLog, x: RecEntry, lang: L) => (x.e !== undefined ? `${log.events[x.e]?.title ?? ""} · ${fmtDate(log.events[x.e]?.date ?? "", lang)}` : "");

/** Record tiles grouped by colour; a click opens the two blocks. */
export function RecordTiles({ log, p, lang }: { log: FlightLog; p: number; lang: L }) {
  const L = T[lang];
  const [open, setOpen] = useState<string | null>(null);
  const tables = useMemo(() => Object.fromEntries(RECORDS.map((d) => [d.id, recordTable(log, d.id)])), [log]);
  const groups = [...new Set(RECORDS.map((d) => d.group))];
  const def = RECORDS.find((d) => d.id === open);
  return (
    <>
      {groups.map((g) => (
        <div key={g}>
          <div className="rgrp"><i style={{ background: GROUP_COLOR[g] }} /><h4>{L.groups[g]}</h4></div>
          <div className="rgrid">{RECORDS.filter((d) => d.group === g).map((d) => {
            const tb = tables[d.id], i = tb.findIndex((x) => x.p === p), me = tb[i];
            return (
              <button type="button" key={d.id} className={`rtile${me ? "" : " none"}`} style={{ ["--c" as string]: GROUP_COLOR[g] }} onClick={() => setOpen(d.id)}>
                <div className="t">{lang === "en" ? d.en : d.it}</div>
                <div className="v">{me ? recValue(d, me.v, lang) : L.none}{me && (lang === "en" ? d.uen : d.uit) && <small>{lang === "en" ? d.uen : d.uit}</small>}</div>
                {me?.detail && <div className="d">{me.detail}</div>}
                {me && me.e !== undefined && <div className="m">{where(log, me, lang)}</div>}
                <div className="f">{me ? (d.negative ? <span className="rpos neg">{i + 1}° {L.inSq}</span> : <span className={`rpos p${i + 1}`}>{i < 3 && <b>★</b>}{i + 1}° {L.inSq}</span>) : <span />}<span>{L.click}</span></div>
              </button>
            );
          })}</div>
        </div>
      ))}
      {def && <RecordPopup log={log} def={def} table={tables[def.id]} p={p} lang={lang} onClose={() => setOpen(null)} />}
    </>
  );
}

function RecordPopup({ log, def, table, p, lang, onClose }: { log: FlightLog; def: RecordDef; table: RecEntry[]; p: number; lang: L; onClose: () => void }) {
  const L = T[lang];
  const top = personalTop(log, def.id, p);
  const win = rankWindow(table, p);
  return (
    <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="opmodal-box rpop" style={{ ["--c" as string]: GROUP_COLOR[def.group] }}>
        <h3 className="disp">{lang === "en" ? def.en : def.it}</h3>
        <div className="blk mine"><div className="bh">{L.mine}</div>
          {top.length ? top.map((x, k) => <div key={k} className="my"><b>{recValue(def, x.v, lang)}</b><span>{x.detail}{x.detail && x.e !== undefined ? " · " : ""}{where(log, x, lang)}</span></div>) : <p className="meta">{L.none}</p>}
        </div>
        <div className="blk rank"><div className="bh">{L.rank} · {table.length} {L.pilots}</div>
          <ol>{win.map(({ pos, row }, k) => (
            <li key={row.p} className={row.p === p ? "me" : ""} style={k > 0 && pos - win[k - 1].pos > 1 ? { borderTop: "1px dashed #4a4c52" } : undefined}>
              <span className="n">{pos}°{pos <= 3 && !def.negative ? <span className={`rpos p${pos}`}> <b>★</b></span> : null}</span>
              <span>{log.pilots[row.p]?.name ?? "?"}{row.p === p ? ` (${L.you})` : ""}</span>
              <span className="v">{recValue(def, row.v, lang)}</span>
            </li>
          ))}</ol>
        </div>
        <p className="sacts"><button type="button" className="btn s o" onClick={onClose}>{L.close}</button></p>
      </div>
    </div>
  );
}

function Kpis({ log, p, lang }: { log: FlightLog; p: number; lang: L }) {
  const L = T[lang], t = totals(log, p);
  return (
    <div className="skp">
      <div><b>{t.sorties}</b><span>{L.sorties}</span><small>{t.missions} {L.missions.toLowerCase()}</small></div>
      <div><b>{nf(t.hours, lang)}</b><span>{L.hours}</span></div>
      <div><b>{nf(t.aa, lang, 2)}</b><span>{L.aa}</span>{t.helo > 0 && <small>{nf(t.helo, lang, 2)} {L.helo.toLowerCase()}</small>}</div>
      <div><b>{nf(t.ag, lang, 2)}</b><span>{L.ag}</span>{t.sead > 0 && <small>{nf(t.sead, lang, 2)} SEAD</small>}</div>
      {t.ship > 0 && <div><b>{nf(t.ship, lang, 2)}</b><span>{L.ship}</span></div>}
      <div><b>{t.survivability}%</b><span>{L.surv}</span><small>{t.landed}/{t.landed + t.lost + t.ejected + t.crash} {L.survD}</small></div>
      <div className={t.ff ? "neg" : ""}><b>{t.ff}</b><span>{L.ffK}</span><small>{L.ffKd}</small></div>
      {t.aar > 0 && <div><b>{t.aar}</b><span>{L.aar}</span></div>}
    </div>
  );
}

/** The section of the pilot's page. */
export function PilotFlightStats({ log, pilotId, lang }: { log: FlightLog; pilotId: string; lang: L }) {
  const L = T[lang];
  const [f, setF] = useState<Filter>({});
  const fl = useMemo(() => filterLog(log, f), [log, f]);
  const p = fl.pilots.findIndex((x) => x.id === pilotId);
  if (log.pilots.findIndex((x) => x.id === pilotId) < 0) return null;   // never in a Tacview yet
  const tasks = p >= 0 ? byKey(fl, p, "task") : [];
  const acs = p >= 0 ? byKey(fl, p, "ac") : [];
  const ws = p >= 0 ? weapons(fl, p) : [];
  const mySorties = p >= 0 ? fl.sorties.filter((s) => s.p === p).sort((a, b) => Date.parse(fl.events[b.e].date) - Date.parse(fl.events[a.e].date) || b.t0 - a.t0).slice(0, 12) : [];
  const nem = p >= 0 ? nemesis(fl, p) : [];
  const ffBy = p >= 0 ? friendlyBy(fl, p) : [];
  const ffMine = p >= 0 ? fl.ff.filter((x) => x.p === p).sort((a, b) => ord(b) - ord(a)) : [];
  const topTask = tasks.filter((x) => x.key !== "—")[0];
  return (
    <section className="band" id="statistiche-volo">
      <div className="in stx">
        <h2 className="disp">{lang === "en" ? "Flight statistics" : "Statistiche di volo"}</h2>
        <p className="sub">{L.src}</p>
        <FilterBar log={log} f={f} setF={setF} lang={lang} />
        {p < 0 || !fl.sorties.some((s) => s.p === p) ? <p className="meta">{L.empty}</p> : <>
          <Kpis log={fl} p={p} lang={lang} />
          <div className="grid2">
            <div>
              <h3>{L.byTask}</h3><p className="sub">{L.byTaskD}{topTask ? <> · {L.most}: <b>{taskText(topTask.key, lang) || topTask.key}</b> ({topTask.sorties})</> : null}</p>
              <div className="swrap"><table className="stbl"><thead><tr><th>{L.task}</th><th className="r">{L.sorties}</th><th className="r">{L.hours}</th><th className="r">A/A</th><th className="r">A/G</th><th className="r">{L.surv}</th></tr></thead>
                <tbody>{tasks.map((x) => <tr key={x.key}><td>{taskText(x.key, lang) || x.key}</td><td className="r">{x.sorties}</td><td className="r">{nf(x.hours, lang)}</td><td className="r">{nf(x.aa, lang, 2)}</td><td className="r">{nf(x.ag, lang, 2)}</td><td className="r">{x.survivability}%</td></tr>)}</tbody></table></div>
            </div>
            <div>
              <h3>{L.byAc}</h3><p className="sub">&nbsp;</p>
              <div className="swrap"><table className="stbl"><thead><tr><th>{L.ac1}</th><th className="r">{L.sorties}</th><th className="r">{L.hours}</th><th className="r">A/A</th><th className="r">A/G</th><th className="r">{L.surv}</th></tr></thead>
                <tbody>{acs.map((x) => <tr key={x.key}><td>{x.key}</td><td className="r">{x.sorties}</td><td className="r">{nf(x.hours, lang)}</td><td className="r">{nf(x.aa, lang, 2)}</td><td className="r">{nf(x.ag, lang, 2)}</td><td className="r">{x.survivability}%</td></tr>)}</tbody></table></div>
            </div>
          </div>
          {ws.length > 0 && <>
            <h3>{L.weapons}</h3><p className="sub">{L.weaponsD}</p>
            <div className="swrap"><table className="stbl"><thead><tr><th>{L.weapon}</th><th>{""}</th><th className="r">{L.shots}</th><th className="r">{L.hits}</th><th>{L.pct}</th></tr></thead>
              <tbody>{ws.map((w) => <tr key={w.weapon}><td>{w.weapon}</td><td><span className={`mk-kind mk-${w.aa ? "aa" : "ag"}`}>{w.aa ? "A/A" : "A/G"}</span></td><td className="r">{w.n}</td><td className="r">{w.hits}</td><td>{w.pct}%<span className="pct"><i style={{ width: `${w.pct}%` }} /></span></td></tr>)}</tbody></table></div>
          </>}
          <h3 style={{ marginTop: 24 }}>{L.records}</h3><p className="sub">{L.recordsD}</p>
          <RecordTiles log={fl} p={p} lang={lang} />
          {/* Tommy 8/12: last sorties across the whole width, "Chi ti ha abbattuto" underneath with its friendly-fire box. */}
          <h3 style={{ marginTop: 26 }}>{L.last}</h3>
          <div className="swrap"><table className="stbl"><thead><tr><th>{L.date}</th><th>{L.mission}</th><th>{L.ac1}</th><th className="r">{L.dur}</th><th className="r">A/A</th><th className="r">A/G</th><th>{L.end}</th></tr></thead>
            <tbody>{mySorties.map((s, k) => <tr key={k}><td>{fmtDate(fl.events[s.e].date, lang)}</td><td>{fl.events[s.e].title}{s.task ? <small className="meta"> · {taskText(s.task, lang) || s.task}</small> : null}</td><td>{s.ac}</td><td className="r">{Math.floor(s.dur / 3600)}:{String(Math.round((s.dur % 3600) / 60)).padStart(2, "0")}</td><td className="r">{nf(s.aa, lang, 2)}</td><td className="r">{nf(s.ag + s.ship, lang, 2)}</td><td>{L.ends[s.end]}{s.ff ? <span className="ffw"> · ⚠ {L.ff.toLowerCase()}</span> : null}</td></tr>)}</tbody></table></div>
          <div className="grid2" style={{ marginTop: 26 }}>
            <div>
              <h3>{L.nemesis}</h3><p className="sub">{L.nemesisD}</p>
              {nem.length ? <div className="swrap"><table className="stbl"><tbody>{nem.map((x) => <tr key={x.by}><td>{x.by}</td><td className="r">{x.n}×</td></tr>)}</tbody></table></div> : <p className="meta">{L.nobody}</p>}
            </div>
            <div className="ffbox">
              <h3>{L.ff}</h3><p className="sub">{L.ffD}</p>
              <h4>{L.ffBy}</h4>
              {ffBy.length ? <div className="swrap"><table className="stbl"><tbody>{ffBy.map((x) => <tr key={x.by}><td>{x.by}</td><td className="r">{x.n}×</td></tr>)}</tbody></table></div> : <p className="meta">{L.noFF}</p>}
              <h4>{L.ffMine}</h4>
              {ffMine.length ? <div className="swrap"><table className="stbl"><tbody>{ffMine.map((x, k) => <tr key={k}><td>{fmtDate(fl.events[x.e].date, lang)}</td><td>{x.victimId ? fl.pilots.find((q) => q.id === x.victimId)?.name ?? x.victim : x.victim ?? x.target}{x.victim ? <small className="meta"> · {x.target}</small> : null}</td><td className="meta">{x.weapon ?? ""}</td></tr>)}</tbody></table></div> : <p className="meta">{L.noFF}</p>}
            </div>
          </div>
        </>}
      </div>
    </section>
  );
}

export { T as FLIGHT_TEXT };
