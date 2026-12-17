"use client";
// Pannello admin › Presenze e medaglie (Tommy, 7/12/2026): the site's database is the
// reference, the old Google sheet an archive. A yellow box with the new ribbons and
// thresholds (3 at a time), then the pilots like in the sheet, missions still to
// confirm, the Tacview names the site remembers and the register of every change.
import { useEffect, useMemo, useState } from "react";
import { CATALOG, medalDef, medalName } from "@/lib/awards";
import { isAuto } from "@/lib/attendance";

type Col = "squadron" | "jatf" | "food";
type Pilot = { key: string; name: string; modex: string; since: string; att: Record<Col, number>; manual: string[]; overlays: string[]; awards: string[]; grounded: boolean; discordId: string | null };
type News = { key: string; name: string; id: string; why: string; log: string; at: string };
type Log = { id: string; at: string; who: string; kind: string; event: string | null; text: string; det: string[] };
type Name = { name: string; id: string | null; ignored: boolean; uses: number; last: string | null; by: string | null };
type Check = { key: string; name: string; since: string; first: string; moves: { at: string; on: boolean }[] };
type Data = { checks?: Check[]; master: { at: string; by: string } | null; pilots: Pilot[]; news: News[]; log: Log[]; names: Name[]; pending: { id: string; title: string; date: string; pilots: number }[]; ignored: { id: string; title: string; date: string; by: string; at: string }[]; canImport: boolean; backup: { ready: boolean; url: string | null; last: { at: string; pilots: number } | null } };
type Hist = { col: string; delta: number; event: string | null; note: string | null; by: string | null; at: string }[];

const TX = {
  it: {
    lead: "Presenze, nastrini e nomi Tacview. Il riferimento è il database del sito: il vecchio foglio Google resta come archivio e un foglio nuovo riceve una copia ogni notte.",
    master: "Riferimento: database del sito, dal {at} (import di {by}).", notMaster: "Il riferimento è ancora il foglio Google (letto ogni 10 minuti). Importalo una volta per passare al database del sito: da lì in poi il foglio non viene più letto né toccato.",
    import: "Importa dal foglio", importSure: "Copiare nel database le presenze e i nastrini del foglio Google? Da quel momento il riferimento è il sito e il foglio diventa archivio.", reimportSure: "Il database è già il riferimento. Reimportare dal foglio sovrascrive presenze e nastrini con quelli del foglio. Continuare?", imported: "Importati {n} piloti.", importedNoDays: "Importati {n} piloti (solo mese e anno: il sito non ha accesso al foglio con le API, controlla le date «Membro da»).",
    xlsx: "Scarica .xlsx", backup: "Foglio di backup", backupLast: "ultima copia {at} ({n} piloti)", backupNever: "ancora nessuna copia", backupOff: "Foglio di backup non collegato: manca BACKUP_SHEET_ID su Vercel.", backupNow: "Copia ora", backupOpen: "Apri il foglio", backupDone: "Copiati {n} piloti nel foglio di backup.",
    checksT: "Date «Membro da» da controllare", checksD: "A questi piloti il ruolo Aggressor è stato tolto e poi ridato. Il sito tiene la prima data: correggila se il primo ruolo è stato dato per errore.", rOn: "ruolo Aggressor dato il {d}", rOff: "tolto il {d}", now: "«Membro da» attuale: {d}", ok: "La data è giusta", fix: "Correggi la data",
    news: "Nuove soglie e nastrini", more: "Mostra gli altri {n}", less: "Riduci", seen: "Visto", gave: "ha preso",
    tabs: { piloti: "Piloti", confermare: "Da confermare", nomi: "Nomi Tacview", registro: "Registro" },
    search: "Cerca un pilota…", pilot: "Pilota", modex: "Modex", sq: "527th", jatf: "JATF", food: "Food", since: "Membro da", ribbons: "Nastrini", grounded: "GROUNDED", edit: "Modifica",
    pendD: "Missioni finite con il Tacview caricato e le presenze non ancora confermate.", pendNone: "Niente da confermare.", open: "Apri la missione", pilotsN: "{n} nomi nel Tacview", ignore: "Ignora", ignored: "Ignorate", ignoredD: "Non vengono più proposte qui. «Riprendi» le rimette tra quelle da confermare.", unignore: "Riprendi", ignoredBy: "ignorata da {by} il {at}",
    namesD: "I nomi usati nel Tacview e chi è: la volta dopo il sito propone lo stesso membro. «Dimentica» toglie l'abbinamento.", tac: "Nome Tacview", member: "Membro", uses: "Volte", ai: "IA", forget: "Dimentica", forgetSure: "Dimenticare questo nome?", namesNone: "Nessun nome ancora: arrivano con la prima conferma presenze.",
    logNone: "Il registro è vuoto.", when: "Quando", who: "Chi", what: "Cosa",
    name: "Nome", counters: "Presenze", note: "Nota (obbligatoria se cambi le presenze)", noteNeed: "Scrivi una nota: perché cambi le presenze a mano?", isGrounded: "GROUNDED (sospeso)",
    auto: "Automatici", autoD: "Dalle regole del foglio: anni da «Membro da», livelli da presenze, JATF e Food. Non si spuntano.", manual: "Assegnati a mano", hist: "Storico presenze", histNone: "Nessuna presenza registrata dal sito.", names: "Nomi Tacview usati", save: "Salva", cancel: "Chiudi", err: "Non riesco a salvare: riprova.", saved: "Salvato.", byHand: "a mano", byEvent: "missione",
    off: "Serve il database del sito.", medalsAsked: "Salvato. Le medaglie aspettano la conferma di un officer: trovi la richiesta nel Registro.", ignoreAsked: "Richiesta inviata: ignorare la missione lo conferma un officer. La trovi nel Registro.",
  },
  en: {
    lead: "Attendance, ribbons and Tacview names. The site's database is the reference: the old Google sheet stays as an archive and a new sheet gets a copy every night.",
    master: "Reference: the site's database, since {at} (imported by {by}).", notMaster: "The Google sheet is still the reference (read every 10 minutes). Import it once to move to the site's database: from then on the sheet is no longer read or touched.",
    import: "Import from the sheet", importSure: "Copy attendance and ribbons from the Google sheet into the database? From then on the site is the reference and the sheet becomes an archive.", reimportSure: "The database is already the reference. Importing again overwrites attendance and ribbons with the sheet's. Continue?", imported: "{n} pilots imported.", importedNoDays: "{n} pilots imported (month and year only: the site can't read the sheet through the API, check the «Member since» dates).",
    xlsx: "Download .xlsx", backup: "Backup sheet", backupLast: "last copy {at} ({n} pilots)", backupNever: "no copy yet", backupOff: "Backup sheet not connected: BACKUP_SHEET_ID is missing on Vercel.", backupNow: "Copy now", backupOpen: "Open the sheet", backupDone: "{n} pilots copied to the backup sheet.",
    checksT: "“Member since” dates to check", checksD: "These pilots had the Aggressor role taken away and then given back. The site keeps the first date: correct it if the first role was given by mistake.", rOn: "Aggressor role given on {d}", rOff: "taken away on {d}", now: "Current “Member since”: {d}", ok: "The date is right", fix: "Correct the date",
    news: "New thresholds and ribbons", more: "Show {n} more", less: "Show less", seen: "Seen", gave: "got",
    tabs: { piloti: "Pilots", confermare: "To confirm", nomi: "Tacview names", registro: "Register" },
    search: "Search for a pilot…", pilot: "Pilot", modex: "Modex", sq: "527th", jatf: "JATF", food: "Food", since: "Member since", ribbons: "Ribbons", grounded: "GROUNDED", edit: "Edit",
    pendD: "Missions over with the Tacview uploaded and attendance not confirmed yet.", pendNone: "Nothing to confirm.", open: "Open the mission", pilotsN: "{n} names in the Tacview", ignore: "Ignore", ignored: "Ignored", ignoredD: "Not suggested here any more. «Restore» puts them back among those to confirm.", unignore: "Restore", ignoredBy: "ignored by {by} on {at}",
    namesD: "Names used in the Tacview and who they are: next time the site suggests the same member. «Forget» removes the match.", tac: "Tacview name", member: "Member", uses: "Times", ai: "AI", forget: "Forget", forgetSure: "Forget this name?", namesNone: "No names yet: they come with the first attendance confirmation.",
    logNone: "The register is empty.", when: "When", who: "Who", what: "What",
    name: "Name", counters: "Attendance", note: "Note (required if you change attendance)", noteNeed: "Write a note: why are you changing attendance by hand?", isGrounded: "GROUNDED (suspended)",
    auto: "Automatic", autoD: "From the sheet's rules: years from «Member since», levels from attendance, JATF and Food. Not ticked by hand.", manual: "Given by hand", hist: "Attendance history", histNone: "No attendance recorded by the site.", names: "Tacview names used", save: "Save", cancel: "Close", err: "Couldn't save: try again.", saved: "Saved.", byHand: "by hand", byEvent: "mission",
    off: "This needs the site's database.", medalsAsked: "Saved. The medals wait for an officer's confirmation: you'll find the request in the Log.", ignoreAsked: "Request sent: an officer confirms ignoring the mission. You'll find it in the Registro.",
  },
};

const post = (body: object) => fetch("/api/zone/presenze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(async (r) => ({ ok: r.ok, j: await r.json().catch(() => ({})) }));
const rib = (id: string) => `/medals/ribbons/${id}.webp`;
/** Medal name in the panel's language. */
const mname = (id: string, lang: string) => { const m = medalDef(id); return m ? medalName(m, lang === "en" ? "en" : "it") : id; };

export function AdminPresenze({ lang }: { lang: string }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const loc = lang === "en" ? "en-GB" : "it-IT";
  const fmt = (s: string, time = true) => new Date(s).toLocaleString(loc, time ? { dateStyle: "short", timeStyle: "short" } : { dateStyle: "short" });
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<keyof typeof L.tabs>("piloti");
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<Pilot | null>(null);
  const load = () => fetch("/api/zone/presenze", { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(setD).catch((s) => setErr(s === 503 ? L.off : L.err));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const byId = useMemo(() => new Map((d?.pilots ?? []).filter((p) => p.discordId).map((p) => [p.discordId!, p])), [d]);
  if (err) return <p className="warn">{err}</p>;
  if (!d) return <p className="meta">…</p>;

  const act = async (body: object, ok: (j: Record<string, any>) => string) => {
    setBusy(true); setMsg("");
    const r = await post(body);
    setBusy(false);
    setMsg(r.ok ? ok(r.j) : `${L.err}${r.j?.error ? ` (${r.j.error})` : ""}`);
    if (r.ok) load();
  };
  const doImport = () => { if (confirm(d.master ? L.reimportSure : L.importSure)) act({ act: "import" }, (j) => (j.days ? L.imported : L.importedNoDays).replace("{n}", String(j.pilots))); };
  const shown = all ? d.news : d.news.slice(0, 3);
  const pilots = d.pilots.filter((p) => !q || `${p.name} ${p.modex}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="pm">
      <p className="meta">{L.lead}</p>
      <div className="pmsrc">
        <p>{d.master ? L.master.replace("{at}", fmt(d.master.at)).replace("{by}", d.master.by) : <b>{L.notMaster}</b>}</p>
        <div className="wrow">
          {d.canImport && <button type="button" className={`btn s${d.master ? " o" : ""}`} disabled={busy} onClick={doImport}>{L.import}</button>}
          <a className="btn s o" href="/api/zone/presenze?xlsx=1">{L.xlsx}</a>
          {d.backup.ready && d.master && <button type="button" className="btn s o" disabled={busy} onClick={() => act({ act: "backup" }, (j) => L.backupDone.replace("{n}", String(j.pilots)))}>{L.backupNow}</button>}
          {d.backup.url && <a className="btn s o" href={d.backup.url} target="_blank" rel="noopener noreferrer">{L.backupOpen} ↗</a>}
        </div>
        <p className="meta">{L.backup}: {d.backup.ready ? (d.backup.last ? L.backupLast.replace("{at}", fmt(d.backup.last.at)).replace("{n}", String(d.backup.last.pilots)) : L.backupNever) : L.backupOff}</p>
        {msg && <p className="meta">{msg}</p>}
      </div>

      {d.news.length > 0 && <div className="pmnews">
        <p className="wlab">★ {L.news} ({d.news.length})</p>
        <ul>{shown.map((n, i) => { return <li key={`${n.log}${i}`}><img src={rib(n.id)} alt="" /><span><b>{n.name}</b> {L.gave} <b>{mname(n.id, lang)}</b> <small className="meta">· {n.why} · {fmt(n.at)}</small></span></li>; })}</ul>
        <div className="wrow">
          {d.news.length > 3 && <button type="button" className="linkish" onClick={() => setAll(!all)}>{all ? L.less : L.more.replace("{n}", String(d.news.length - 3))}</button>}
          <button type="button" className="btn s o" onClick={() => act({ act: "seen" }, () => "")}>{L.seen}</button>
        </div>
      </div>}

      {!!d.checks?.length && <div className="pmnews">
        <p className="wlab">⚠ {L.checksT} ({d.checks.length})</p>
        <p className="meta">{L.checksD}</p>
        <ul>{d.checks.map((c) => <li key={c.key}><span><b>{c.name}</b> <small className="meta">· {c.moves.map((m) => (m.on ? L.rOn : L.rOff).replace("{d}", fmt(m.at, false))).join(" · ")}</small><br /><small>{L.now.replace("{d}", c.since ? fmt(c.since, false) : "—")}</small></span>
          <span className="wrow">
            <button type="button" className="btn s o" disabled={busy} onClick={() => act({ act: "rank-ok", key: c.key }, () => "")}>{L.ok}</button>
            <button type="button" className="btn s o" onClick={() => { const p = d.pilots.find((x) => x.key === c.key); if (p) setEdit(p); }}>{L.fix}</button>
          </span></li>)}</ul>
      </div>}

      <div className="htabs" role="tablist">{(Object.keys(L.tabs) as (keyof typeof L.tabs)[]).map((k) => (
        <button type="button" role="tab" key={k} className={tab === k ? "on" : ""} aria-selected={tab === k} onClick={() => setTab(k)}>{L.tabs[k]}{k === "confermare" && d.pending.length > 0 && <small>({d.pending.length})</small>}</button>
      ))}</div>

      {tab === "piloti" && <>
        <input className="pmsearch" value={q} placeholder={L.search} onChange={(e) => setQ(e.target.value)} />
        <div className="pmwrap"><table className="rlog pmtable">
          <thead><tr><th>{L.pilot}</th><th>{L.modex}</th><th className="n">{L.sq}</th><th className="n">{L.jatf}</th><th className="n">{L.food}</th><th>{L.since}</th><th>{L.ribbons}</th><th /></tr></thead>
          <tbody>{pilots.map((p) => <tr key={p.key}>
            <td><b>{p.name}</b></td><td data-l={L.modex}>{p.modex}</td>
            <td className="n" data-l={L.sq}>{p.att.squadron}</td><td className="n" data-l={L.jatf}>{p.att.jatf}</td><td className="n" data-l={L.food}>{p.att.food}</td>
            <td data-l={L.since}>{p.since ? fmt(p.since, false) : "—"}</td>
            <td><div className="pmrack">{p.awards.map((id) => <img key={id} src={rib(id)} alt={mname(id, lang)} title={mname(id, lang)} />)}</div></td>
            <td><button type="button" className="btn s o" disabled={!d.master} onClick={() => setEdit(p)}>{L.edit}</button></td>
          </tr>)}</tbody>
        </table></div>
      </>}

      {tab === "confermare" && <>
        <p className="meta">{L.pendD}</p>
        {!d.pending.length ? <p className="meta">{L.pendNone}</p> : <ul className="pmlist">{d.pending.map((e) => <li key={e.id}>
          <span><b>{e.title}</b> <small className="meta">· {fmt(e.date)} · {L.pilotsN.replace("{n}", String(e.pilots))}</small></span>
          <span className="wrow"><button type="button" className="btn s o" disabled={busy} onClick={() => act({ act: "ignore", event: e.id }, (j) => (j.pending ? L.ignoreAsked : ""))}>{L.ignore}</button>
          <a className="btn s" href={`/${lang}/operazioni/${encodeURIComponent(e.id)}#debrief`}>{L.open} →</a></span></li>)}</ul>}
        {d.ignored.length > 0 && <>
          <p className="wlab">{L.ignored} ({d.ignored.length})</p><p className="meta">{L.ignoredD}</p>
          <ul className="pmlist ign">{d.ignored.map((e) => <li key={e.id}>
            <span><b>{e.title}</b> <small className="meta">· {fmt(e.date)} · {L.ignoredBy.replace("{by}", e.by).replace("{at}", fmt(e.at))}</small></span>
            <span className="wrow"><button type="button" className="btn s o" disabled={busy} onClick={() => act({ act: "unignore", event: e.id }, () => "")}>{L.unignore}</button>
            <a className="btn s o" href={`/${lang}/operazioni/${encodeURIComponent(e.id)}#debrief`}>{L.open} →</a></span></li>)}</ul>
        </>}
      </>}

      {tab === "nomi" && <>
        <p className="meta">{L.namesD}</p>
        {!d.names.length ? <p className="meta">{L.namesNone}</p> : <table className="rlog">
          <thead><tr><th>{L.tac}</th><th>{L.member}</th><th className="n">{L.uses}</th><th /></tr></thead>
          <tbody>{d.names.map((n) => <tr key={n.name}><td><b>{n.name}</b></td><td>{n.ignored ? <span className="tag o">🤖 {L.ai}</span> : (n.id && byId.get(n.id)?.name) ?? n.id ?? "—"}</td><td className="n" data-l={L.uses}>{n.uses}</td>
            <td><button type="button" className="btn s o" onClick={() => { if (confirm(L.forgetSure)) act({ act: "forget", name: n.name }, () => ""); }}>{L.forget}</button></td></tr>)}</tbody>
        </table>}
      </>}

      {tab === "registro" && (!d.log.length ? <p className="meta">{L.logNone}</p> : <div className="pmlog">{d.log.map((l) => (
        <details key={l.id}><summary><span className="meta">{fmt(l.at)}</span> <b>{l.who}</b> {l.text}{l.det.length > 0 && <small className="meta"> ({l.det.length})</small>}</summary>
          {l.det.length > 0 && <ul>{l.det.map((x, i) => <li key={i}>{x}</li>)}</ul>}
          {l.event && <p><a className="linkish" href={`/${lang}/operazioni/${encodeURIComponent(l.event)}#debrief`}>{L.open} →</a></p>}
        </details>))}</div>)}

      {edit && <PilotEditor lang={lang} L={L} p={edit} names={d.names.filter((n) => n.id && n.id === edit.discordId)} fmt={fmt} onClose={() => setEdit(null)} onSaved={(pending) => { setEdit(null); setMsg(pending ? L.medalsAsked : L.saved); load(); }} onForget={(name) => act({ act: "forget", name }, () => "")} />}
    </div>
  );
}

function PilotEditor({ lang, L, p, names, fmt, onClose, onSaved, onForget }: { lang: string; L: (typeof TX)["it"]; p: Pilot; names: Name[]; fmt: (s: string, t?: boolean) => string; onClose: () => void; onSaved: (pending?: boolean) => void; onForget: (n: string) => void }) {
  const [name, setName] = useState(p.name);
  const [modex, setModex] = useState(p.modex);
  const [since, setSince] = useState(p.since.length === 7 ? `${p.since}-01` : p.since);
  const [att, setAtt] = useState(p.att);
  const [note, setNote] = useState("");
  const [manual, setManual] = useState<string[]>([...p.manual, ...p.overlays]);
  const [hist, setHist] = useState<Hist | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetch(`/api/zone/presenze?pilot=${encodeURIComponent(p.key)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).then(setHist).catch(() => setHist([])); }, [p.key]);
  const changed = (["squadron", "jatf", "food"] as Col[]).some((c) => att[c] !== p.att[c]);
  const autos = p.awards.filter(isAuto);
  const choices = CATALOG.filter((m) => !isAuto(m.id));
  const colName: Record<string, string> = { squadron: L.sq, jatf: L.jatf, food: L.food };
  const save = async () => {
    if (changed && !note.trim()) return setErr(L.noteNeed);
    setBusy(true); setErr("");
    const r = await post({ act: "edit", key: p.key, name, modex, since, att, note, manual });
    setBusy(false);
    if (r.ok) return onSaved(r.j?.pending === "medals");
    setErr(r.j?.error === "note" ? L.noteNeed : L.err);
  };
  return (
    <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="opmodal-box wide pmedit">
        <h3>{p.name}</h3>
        <div className="opgrid c3">
          <label>{L.name}<input value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label>{L.modex}<input value={modex} onChange={(e) => setModex(e.target.value)} /></label>
          <label>{L.since}<input type="date" value={since} onChange={(e) => setSince(e.target.value)} /></label>
        </div>
        <p className="wlab">{L.counters}</p>
        <div className="pmcount">{(["squadron", "jatf", "food"] as Col[]).map((c) => <div key={c}>
          <span>{colName[c]}</span>
          <button type="button" onClick={() => setAtt({ ...att, [c]: Math.max(0, att[c] - 1) })}>−</button>
          <b className={att[c] !== p.att[c] ? "ch" : ""}>{att[c]}</b>
          <button type="button" onClick={() => setAtt({ ...att, [c]: att[c] + 1 })}>+</button>
        </div>)}</div>
        {changed && <label>{L.note}<input value={note} onChange={(e) => setNote(e.target.value)} /></label>}
        <p className="wlab">{L.auto}</p><p className="meta">{L.autoD}</p>
        <div className="pmrack">{autos.map((id) => <img key={id} src={rib(id)} alt={mname(id, lang)} title={mname(id, lang)} />)}</div>
        <p className="wlab">{L.manual}</p>
        <div className="pmman">{choices.map((m) => <label key={m.id} className="chk" title={m.description}>
          <input type="checkbox" checked={manual.includes(m.id)} onChange={(e) => setManual(e.target.checked ? [...manual, m.id] : manual.filter((x) => x !== m.id))} />
          <img src={rib(m.id)} alt="" /> {medalName(m, lang === "en" ? "en" : "it")}</label>)}</div>
        <p className="wlab">{L.hist}</p>
        {!hist ? <p className="meta">…</p> : !hist.length ? <p className="meta">{L.histNone}</p> : <ul className="pmhist">{hist.map((h, i) => <li key={i}>
          <b className={h.delta > 0 ? "up" : "down"}>{h.delta > 0 ? `+${h.delta}` : h.delta}</b> {colName[h.col] ?? h.col} <small className="meta">· {fmt(h.at)} · {h.event ? L.byEvent : L.byHand}{h.note ? ` · ${h.note}` : ""}{h.by ? ` · ${h.by}` : ""}</small></li>)}</ul>}
        {names.length > 0 && <><p className="wlab">{L.names}</p>
          <ul className="pmhist">{names.map((n) => <li key={n.name}><b>{n.name}</b> <small className="meta">· {n.uses}×</small> <button type="button" className="linkish" onClick={() => { if (confirm(L.forgetSure)) onForget(n.name); }}>{L.forget}</button></li>)}</ul></>}
        {err && <p className="warn">{err}</p>}
        <div className="wrow"><button type="button" className="btn s o" onClick={onClose}>{L.cancel}</button><button type="button" className="btn s" disabled={busy} onClick={save}>{L.save}</button></div>
      </div>
    </div>
  );
}
