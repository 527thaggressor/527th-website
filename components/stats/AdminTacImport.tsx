"use client";
// Crea evento › Evento da Tacview (Tommy 21/12/2026; it was Pannello admin › Importa Tacview, 8/12/2026),
// with the Registro dei Tacview in Pannello admin › Gestione dati: an old Tacview becomes a mission
// of the site with every function of a normal one. Here the details of the mission (read
// from the file, all changeable); then the event page opens and the usual after-mission
// flow matches the names, confirms attendance and works out the statistics.
import { TacDrop } from "@/components/TacDrop";
import { tacviewPilots } from "@/lib/debrief";
import { useEffect, useState } from "react";
import { useTacDup } from "./TacDup";
import { Dropdown } from "./Dropdown";
import { tacZone, zoneLabel, type TacRow, type TacOrigin } from "@/lib/tacfile";
import { useRouter } from "next/navigation";
import { MAPS, mapName } from "@/lib/dcs";
import { EMPTY, toEventV2, type Draft } from "@/lib/op-draft";
import { readAcmi } from "@/components/ops/AfterMission";
import { setPendingTacview } from "./pending";
import type { Kind } from "@/lib/ops";
import { zonedIso } from "@/lib/time";

const TX = {
  it: { lead: "Carica un Tacview di una missione passata: diventa una missione del sito, con debrief, abbinamento dei nomi, presenze e statistiche come tutte le altre. Non viene annunciata su Discord e nessuno riceve promemoria.", file: "Tacview (.acmi o .zip.acmi)", reading: "Leggo il file…", bad: "Non riesco a leggere questo file: dev'essere un Tacview.", title: "Titolo", date: "Data (ora italiana)", time: "Ora", kind: "Tipo", camp: "Campagna", campNew: "Nuova campagna…", campName: "Nome della campagna", campHas: "Già sul sito: Day {d}", day: "Day", theatre: "Mappa", hours: "Durata (ore)", test: "Evento di test (escluso da statistiche, presenze e medagliere)", go: "Crea la missione e continua", busy: "Creo la missione…", err: "Non riuscito: riprova.", next: "Dopo: nella pagina della missione abbini i nomi del Tacview ai membri, confermi le presenze e controlli le statistiche.", found: "Nel file", pilots: "piloti", dur: "durata", kinds: { training: "Training", operation: "Operazione", campaign: "Campagna", impromptu: "Volo improvvisato", free: "Volo libero (server pubblico)", jatf: "Operazione JATF" }, jatfUrl: "Link all'evento sul sito JATF (facoltativo)", sameT: "C'è già un evento a quell'ora", sameP: "«{t}» del {d} è già sul sito. Carica il Tacview nella sua pagina: il Post missione lo legge lì, con abbinamento dei nomi, presenze e statistiche.", sameGo: "Carica nella pagina dell'evento", sameNew: "Crea comunque una missione nuova", cancel: "Annulla",
    reg: "Registro dei Tacview", regD: "Tutti i Tacview caricati sul sito. Lo stesso identico file (anche rinominato) non entra due volte senza conferma.", all: "Tutti", none: "Ancora nessun Tacview.", rFile: "File", rMission: "Missione", rPilots: "Piloti", rRec: "Registrato da", rLoaded: "Caricato", rBy: "Caricato da", get: "Scarica",
    origins: { panel: "Crea evento", post: "Post missione", dks: "DKS", extra: "Tacview aggiunto" } as Record<TacOrigin, string>, originsF: { panel: "Eventi da Tacview", post: "Post missione", dks: "Da DKS", extra: "Tacview aggiunti" } as Record<TacOrigin, string>, testTag: "Test", old: "prima del registro", more: "Mostra altri {n}", sortL: "Ordina per", sorts: { at: "Data di caricamento", date: "Data della missione", title: "Nome della missione", by: "Caricato da" } as Record<TacSort, string>, search: "Cerca per nome della missione…", clear: "Cancella la ricerca", recL: "Registrato da", recAll: "Tutti", recNone: "Non noto", hits: "{n} Tacview trovati su {t}.", hits1: "1 Tacview trovato su {t}.", noHit: "Nessun Tacview corrisponde alla ricerca.",
    del: "Elimina", delT: "Eliminare questo Tacview?", delMis: "Missione: {t} ({d})", delImp: ", creata da un Tacview in Crea evento", onlyT: "Solo il Tacview", onlyD: "Tolgo il file, le statistiche che venivano da lui e l'abbinamento dei nomi. La missione resta, con debrief e foto: potrai caricare un altro Tacview dal Post missione.", wholeT: "Tutta la missione", wholeD: "Cancello la missione dal sito: Tacview, statistiche, debrief, foto, Intel e presenze. Non si può annullare.", normD: "Tolgo il file, le statistiche che venivano da lui e l'abbinamento dei nomi. La missione resta com'è, con iscritti, debrief e foto.", extraD: "È un Tacview aggiunto: tolgo solo la sua riga dal registro. Le statistiche della missione restano come sono (correggile in Statistiche missione se serve).", attX: "Togli anche le presenze confermate da questo Tacview ({n} piloti)", delGo: "Elimina il Tacview", delWhole: "Elimina la missione", deleting: "Elimino…", delErr: "Non è andato: riprova." },
  en: { lead: "Upload the Tacview of a past mission: it becomes a mission of the site, with debriefs, name matching, attendance and statistics like any other. It isn't announced on Discord and nobody gets reminders.", file: "Tacview (.acmi or .zip.acmi)", reading: "Reading the file…", bad: "Can't read this file: it must be a Tacview.", title: "Title", date: "Date (Italian time)", time: "Time", kind: "Type", camp: "Campaign", campNew: "New campaign…", campName: "Campaign name", campHas: "Already on the site: Day {d}", day: "Day", theatre: "Map", hours: "Length (hours)", test: "Test event (left out of statistics, attendance and medals)", go: "Create the mission and go on", busy: "Creating the mission…", err: "Failed: try again.", next: "Next: on the mission page you match the Tacview names to members, confirm attendance and check the statistics.", found: "In the file", pilots: "pilots", dur: "length", kinds: { training: "Training", operation: "Operation", campaign: "Campaign", impromptu: "Impromptu flight", free: "Free flight (public server)", jatf: "JATF operation" }, jatfUrl: "Link to the event on the JATF site (optional)", sameT: "There's already an event at that time", sameP: "«{t}» of {d} is already on the site. Load the Tacview on its page: the After-mission reads it there, with name matching, attendance and statistics.", sameGo: "Load on the event's page", sameNew: "Create a new mission anyway", cancel: "Cancel",
    reg: "Tacview register", regD: "Every Tacview loaded on the site. The very same file (even renamed) never goes in twice without asking.", all: "All", none: "No Tacview yet.", rFile: "File", rMission: "Mission", rPilots: "Pilots", rRec: "Recorded by", rLoaded: "Loaded", rBy: "Loaded by", get: "Download",
    origins: { panel: "Create event", post: "After the mission", dks: "DKS", extra: "Added Tacview" } as Record<TacOrigin, string>, originsF: { panel: "Events from a Tacview", post: "After the mission", dks: "From DKS", extra: "Added Tacviews" } as Record<TacOrigin, string>, testTag: "Test", old: "before the register", more: "Show {n} more", sortL: "Sort by", sorts: { at: "Upload date", date: "Mission date", title: "Mission name", by: "Uploaded by" } as Record<TacSort, string>, search: "Search by mission name…", clear: "Clear the search", recL: "Recorded by", recAll: "All", recNone: "Unknown", hits: "{n} of {t} Tacviews found.", hits1: "1 of {t} Tacviews found.", noHit: "No Tacview matches the search.",
    del: "Delete", delT: "Delete this Tacview?", delMis: "Mission: {t} ({d})", delImp: ", made from a Tacview in Create event", onlyT: "Only the Tacview", onlyD: "I remove the file, the statistics that came from it and the name matching. The mission stays, with debriefs and photos: you can load another Tacview from After the mission.", wholeT: "The whole mission", wholeD: "I delete the mission from the site: Tacview, statistics, debriefs, photos, Intel and attendance. This can't be undone.", normD: "I remove the file, the statistics that came from it and the name matching. The mission stays as it is, with signups, debriefs and photos.", extraD: "It's an added Tacview: I only remove its row from the register. The mission statistics stay as they are (fix them in Mission statistics if needed).", attX: "Also take back the attendance confirmed from this Tacview ({n} pilots)", delGo: "Delete the Tacview", delWhole: "Delete the mission", deleting: "Deleting…", delErr: "It didn't work: try again." },
};

// Rough centre of each DCS map, to guess it from the file's reference point.
const CENTRES: Record<string, [number, number]> = { "Caucaso": [41, 43.5], "Golfo Persico": [55.5, 26], "Siria": [36.5, 34.5], "Marianne": [145, 15], "Nevada": [-115.5, 36.8], "Sinai": [32.5, 30.5], "Kola": [30, 68], "Afghanistan": [66, 33], "Iraq": [44, 33], "Germania (Guerra fredda)": [10, 51], "Normandia": [-0.5, 49.3], "Canale della Manica": [1.5, 50.8], "South Atlantic": [-62, -52] };

function header(text: string) {
  const head = text.slice(0, 200_000);
  const get = (k: string) => new RegExp(`(?:^|\\n)0,${k}=([^\\n]*)`).exec(head)?.[1]?.trim() ?? "";
  const rlon = Number(get("ReferenceLongitude")) || 0, rlat = Number(get("ReferenceLatitude")) || 0;
  // The reference point is only a rounded corner of the map (Caucasus came out as Syria, Tommy
  // 11/12/2026): where the objects really are says the map. Median of the first positions.
  const xs: number[] = [], ys: number[] = [];
  for (const m of head.matchAll(/\n[0-9a-f]+,T=(-?[\d.]+)\|(-?[\d.]+)\|/g)) { xs.push(rlon + Number(m[1])); ys.push(rlat + Number(m[2])); if (xs.length >= 400) break; }
  const med = (v: number[]) => [...v].sort((p, q) => p - q)[Math.floor(v.length / 2)];
  const lon = xs.length ? med(xs) : rlon, lat = ys.length ? med(ys) : rlat;
  let best = "", bd = Infinity;
  for (const [n, [x, y]] of Object.entries(CENTRES)) { const d = (x - lon) ** 2 + (y - lat) ** 2; if (d < bd) { bd = d; best = n; } }
  const times = [...text.slice(-300_000).matchAll(/\n#([\d.]+)/g)];
  const dur = times.length ? Number(times[times.length - 1][1]) : 0;
  const pilots = tacviewPilots(text).length;   // players only, AI left out
  return { title: get("Title").replace(/_S\d+$/, "").replace(/_/g, " "), rec: get("RecordingTime"), theatre: lon || lat ? best : "", dur, pilots };
}

/** Registro: who recorded the file (header Author) and the time zone of that PC. */
function RecBy({ r }: { r: TacRow }) {
  const z = tacZone(r.name, r.rec);
  if (!r.author && z == null) return <>–</>;
  return <>{r.recBy ?? r.author ?? ""}{z != null && <small className="meta">{zoneLabel(z)}</small>}</>;
}

const romeParts = (iso: string) => {
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  const [date, time] = f.split(" ");
  return { date, time: time.slice(0, 5) };
};

export function AdminTacImport({ lang }: { lang: string }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<{ pilots: number; dur: number } | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const dup = useTacDup(lang);
  const BLANK = { title: "", date: "", time: "21:00", kind: "operation" as Exclude<Kind, "meeting">, camp: "", day: 1, theatre: "Caucaso", hours: 2, test: false, jatfUrl: "" };
  const [f, setF] = useState(BLANK);
  // Tommy 11/12: a campaign suggests the existing ones (and the day after the last one on the site).
  const [camps, setCamps] = useState<Record<string, number[]>>({});
  // Tommy 12/12: an event already on the site at that time → load the Tacview on its page instead.
  const [evs, setEvs] = useState<{ id: string; title: string; date: string; published: boolean; cancelled: boolean }[]>([]);
  const [same, setSame] = useState<{ id: string; title: string; date: string } | null>(null);
  useEffect(() => {
    fetch("/api/zone/events", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).then((l: { campaign?: { name: string; day: number } }[]) => {
      const m: Record<string, number[]> = {};
      for (const e of Array.isArray(l) ? l : []) if (e.campaign?.name) (m[e.campaign.name] ??= []).push(e.campaign.day);
      setCamps(m);
      setEvs((Array.isArray(l) ? l : []) as typeof evs);
    }).catch(() => {});
  }, []);
  const campDays = camps[f.camp] ?? [];
  const campNames = Object.keys(camps).sort();
  const [newCamp, setNewCamp] = useState(false);
  const pickCamp = (v: string) => setF((x) => ({ ...x, camp: v, day: camps[v]?.length ? (camps[x.camp] && x.camp !== v ? Math.max(...camps[v]) + 1 : !camps[x.camp] ? Math.max(...camps[v]) + 1 : x.day) : camps[x.camp] ? 1 : x.day }));
  const discard = () => { setFile(null); setInfo(null); setMsg(""); setF(BLANK); setNewCamp(false); };
  const pick = async (fl?: File) => {
    if (!fl) return;
    setMsg(L.reading); setInfo(null);
    try {
      const text = await readAcmi(fl);
      if (!/FileType=text\/acmi/.test(text.slice(0, 200))) throw new Error();
      setMsg(dup.checking);
      const a = await dup.check(fl);
      if (!a.go) { setMsg(""); return; }
      // Overwrite: the same mission reads the file again (names, attendance and debriefs stay).
      if (a.target) { setPendingTacview(a.target, fl); router.push(`/${lang}/operazioni/${encodeURIComponent(a.target)}#dopo`); return; }
      const h = header(text);
      const when = h.rec && Date.parse(h.rec) ? romeParts(h.rec) : { date: "", time: "21:00" };
      const camp = /^(Op(?:eration)?\.?\s*)?(.+?)\s*(?:Day\s*(\d+))?$/i.exec(h.title);
      setF((x) => ({ ...x, title: h.title, date: when.date, time: when.time, theatre: h.theatre || x.theatre, hours: Math.max(0.5, Math.round((h.dur / 3600) * 2) / 2) || 2, camp: camp?.[2] && /silent strait/i.test(h.title) ? "Operation Silent Strait 2026" : x.camp }));
      setInfo({ pilots: h.pilots, dur: h.dur });
      setFile(fl); setMsg("");
    } catch { setFile(null); setMsg(L.bad); }
  };
  const create = async (force = false) => {
    if (!file || !f.date) return;
    if (!force) {
      const at = Date.parse(zonedIso(f.date, f.time || "21:00", "Europe/Rome"));
      const hit = evs.find((e) => e.published && !e.cancelled && Math.abs(Date.parse(e.date) - at) <= 3 * 3600_000);
      if (hit) { setSame(hit); return; }
    }
    setSame(null);
    setBusy(true); setMsg(L.busy);
    const d: Draft = { ...EMPTY, kind: f.kind, title: f.kind === "campaign" ? "" : f.title, campaign: { name: f.camp, day: f.day }, date: f.date, time: f.time, tz: "Europe/Rome", hours: f.hours, theatre: f.theatre,
      jatfUrl: f.kind === "jatf" ? f.jatfUrl.trim() : undefined,
      missionKind: f.kind === "training" ? "Training" : "PvE", fixed: [], dynOn: { blue: true, red: false }, dyn: [{ coal: "blue", max: null, perFlight: 4, aircraft: [] }], debrief: true, publish: "now", imported: "tacview" };
    const event = toEventV2(d);
    const r = await fetch("/api/zone/stats", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ act: "import", event, draft: d, test: f.test }) }).catch(() => null);
    const j = r?.ok ? await r.json().catch(() => null) : null;
    if (!j?.id) { setBusy(false); setMsg(L.err); return; }
    setPendingTacview(j.id, file);
    router.push(`/${lang}/operazioni/${encodeURIComponent(j.id)}#dopo`);
  };
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  return (
    <div className="stx">
      <p className="meta">{L.lead}</p>
      <div className="sform timp">
        <TacDrop lang={lang} name={file?.name} onPick={pick} onDiscard={busy ? undefined : discard} info={info && <>{L.found}: {info.pilots} {L.pilots} · {L.dur} {Math.floor(info.dur / 3600)} h {String(Math.round((info.dur % 3600) / 60)).padStart(2, "0")} min</>} />
        {file && <>
          {/* Tommy 11/12/2026: fields on tidy rows, time next to the date, the test box with its text, the action button red. */}
          <label className="c1 tkind">{L.kind}<select value={f.kind} onChange={(e) => set("kind", e.target.value as typeof f.kind)}>{(["operation", "campaign", "training", "jatf", "impromptu", "free"] as const).map((k) => <option key={k} value={k}>{L.kinds[k]}</option>)}</select></label>
          {f.kind === "campaign" ? <><label className="c2">{L.camp}{campNames.length > 0 && <select value={newCamp || !campNames.includes(f.camp) ? "" : f.camp} onChange={(e) => { const v = e.target.value; setNewCamp(!v); pickCamp(v); }}><option value="">{L.campNew}</option>{campNames.map((c) => <option key={c} value={c}>{c}</option>)}</select>}{(newCamp || !campNames.length || !campNames.includes(f.camp)) && <input value={f.camp} placeholder={L.campName} onChange={(e) => pickCamp(e.target.value)} style={campNames.length ? { marginTop: 6 } : undefined} />}{campDays.length > 0 && <small className="meta">{L.campHas.replace("{d}", [...campDays].sort((a, b) => a - b).join(", "))}</small>}</label><label className="c1">{L.day}<input type="number" min={1} value={f.day} onChange={(e) => set("day", Math.max(1, Number(e.target.value) || 1))} /></label></>
            : <label className="c3">{L.title}<input value={f.title} onChange={(e) => set("title", e.target.value)} /></label>}
          {f.kind === "jatf" && <label className="c4" style={{ gridColumn: "1 / -1" }}>{L.jatfUrl}<input type="url" placeholder="https://" value={f.jatfUrl} onChange={(e) => set("jatfUrl", e.target.value)} /></label>}
          <label className="c2">{L.theatre}<select value={f.theatre} onChange={(e) => set("theatre", e.target.value)}>{MAPS.map((m) => <option key={m.name} value={m.name}>{mapName(m.name, lang === "en" ? "en" : "it")}</option>)}</select></label>
          <label className="c2">{L.date}<input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} /></label>
          <label className="c1">{L.time}<input type="time" value={f.time} onChange={(e) => set("time", e.target.value)} /></label>
          <label className="c1">{L.hours}<input type="number" min={0.5} step={0.5} value={f.hours} onChange={(e) => set("hours", Number(e.target.value) || 2)} /></label>
          <label className="c2 tchk"><input type="checkbox" checked={f.test} onChange={(e) => set("test", e.target.checked)} /><span>{L.test}</span></label>
          <p className="meta c4 tnext">{L.next}</p>
          <p className="c2 tgo"><button type="button" className="btn" disabled={busy || !f.date || (f.kind === "campaign" ? !f.camp : !f.title)} onClick={() => create()}>{busy ? L.busy : L.go}</button></p>
        </>}
        {msg && <p className="meta">{msg}</p>}
      </div>
      {dup.dialog}
      {same && file && (
        <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && setSame(null)}>
          <div className="opmodal-box">
            <h3>{L.sameT}</h3>
            <p className="meta">{L.sameP.replace("{t}", same.title).replace("{d}", fmtWhen(same.date, lang))}</p>
            <div className="wrow" style={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
              <button type="button" className="btn s o" onClick={() => setSame(null)}>{L.cancel}</button>
              <button type="button" className="btn s o" onClick={() => create(true)}>{L.sameNew}</button>
              <button type="button" className="btn s" onClick={() => { setPendingTacview(same.id, file); router.push(`/${lang}/operazioni/${encodeURIComponent(same.id)}#dopo`); }}>{L.sameGo}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const fmtDur = (s?: number) => (s ? `${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, "0")} min` : "");
const fmtWhen = (iso: string, lang: string, time = true) => new Date(iso).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "numeric", ...(time ? { hour: "2-digit", minute: "2-digit" } : { year: "numeric" }), timeZone: "Europe/Rome" });

type TacSort = "at" | "date" | "title" | "by";
// Sort order of the register (Tommy 16/12/2026): dates newest first, names A–Z, ties by upload date.
const tacSort = (rows: TacRow[], by: TacSort, lang: string) => {
  const cmp = (a: string, b: string) => a.localeCompare(b, lang === "en" ? "en" : "it", { sensitivity: "base", numeric: true });
  return [...rows].sort((a, b) => {
    const d = by === "date" ? b.date.localeCompare(a.date) : by === "title" ? cmp(a.title, b.title) : by === "by" ? cmp(a.byName ?? "~", b.byName ?? "~") : 0;
    return d || b.at.localeCompare(a.at);
  });
};

// Registro dei Tacview (Tommy 10/12/2026): every file loaded, where it went, who loaded it.
export function TacRegister({ lang }: { lang: string }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const [rows, setRows] = useState<TacRow[] | null>(null);
  const [flt, setFlt] = useState<TacOrigin | "all">("all");
  const [n, setN] = useState(20);
  const [sort, setSort] = useState<TacSort>("at");
  const [q, setQ] = useState("");
  const [rec, setRec] = useState("");
  const [staff, setStaff] = useState(false);
  const [del, setDel] = useState<TacRow | null>(null);
  const [whole, setWhole] = useState(false);
  const [att, setAtt] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const load = () => fetch("/api/zone/stats?tacreg=1", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { setRows(j?.rows ?? []); setStaff(!!j?.staff); }).catch(() => setRows([]));
  useEffect(() => { void load(); }, []);
  const ask = (r: TacRow) => { setDel(r); setWhole(false); setAtt(true); setErr(""); };
  const go = async () => {
    if (!del) return;
    setBusy(true); setErr("");
    const r = await fetch("/api/zone/stats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ act: "tac-delete", event: del.event, sha: del.sha, name: del.name, size: del.size, whole: whole && del.imported, att: att && !!del.att }) }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setErr(L.delErr);
    setDel(null); void load();
  };
  if (!rows) return null;
  const count = (o: TacOrigin) => rows.filter((r) => r.origin === o).length;
  // Search (mission name, not the file name) and "Registrato da" (Tommy 17/12/2026).
  const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const words = norm(q).split(/\s+/).filter(Boolean);
  const who = (r: TacRow) => r.recBy ?? r.author ?? "";
  const recs = [...rows.reduce((m, r) => m.set(who(r), (m.get(who(r)) ?? 0) + 1), new Map<string, number>())].sort(([a], [b]) => (!a ? 1 : !b ? -1 : a.localeCompare(b, lang === "en" ? "en" : "it", { sensitivity: "base" })));
  const list = tacSort(rows.filter((r) => (flt === "all" || r.origin === flt) && (!rec || who(r) === rec.slice(1)) && words.every((w) => norm(r.title).includes(w))), sort, lang);
  const narrowed = !!(words.length || rec);
  const href = (r: TacRow) => `/${lang}/operazioni/${encodeURIComponent(r.event)}`;
  return (
    <section className="tacreg">
      <h3>{L.reg}</h3>
      <p className="meta">{L.regD}</p>
      {rows.length === 0 ? <p className="meta">{L.none}</p> : <>
        <div className="tsrch"><svg className="ico" width="14" height="14" viewBox="0 0 14 14" aria-hidden><circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M9.5 9.5l3.5 3.5" stroke="currentColor" strokeWidth="1.6" /></svg><input className="hsearch" type="search" value={q} onChange={(e) => { setQ(e.target.value); setN(20); }} placeholder={L.search} aria-label={L.search} />{q && <button type="button" className="x" onClick={() => setQ("")} aria-label={L.clear}>✕</button>}</div>
        <div className="tacregbar">
        <div className="schips">
          <button type="button" className={`chip${flt === "all" ? " on" : ""}`} onClick={() => setFlt("all")}>{L.all} ({rows.length})</button>
          {(["panel", "post", "dks", "extra"] as TacOrigin[]).filter((o) => count(o)).map((o) => <button type="button" key={o} className={`chip${flt === o ? " on" : ""}`} onClick={() => setFlt(o)}>{L.originsF[o]} ({count(o)})</button>)}
        </div>
        <span className="sfilt"><span className="sf"><span className="lab">{L.recL}</span><Dropdown small label={L.recL} value={rec} onChange={(v) => { setRec(v); setN(20); }} items={[{ v: "", t: L.recAll }, ...recs.map(([k, c]) => ({ v: `=${k}`, t: `${k || L.recNone} (${c})` }))]} /></span><span className="sf"><span className="lab">{L.sortL}</span><Dropdown small label={L.sortL} value={sort} onChange={(v) => setSort(v as TacSort)} items={(Object.keys(L.sorts) as TacSort[]).map((v) => ({ v, t: L.sorts[v] }))} /></span></span>
        </div>
        {narrowed && <p className="meta tfound">{list.length ? (list.length === 1 ? L.hits1 : L.hits).replace("{n}", String(list.length)).replace("{t}", String(rows.length)) : L.noHit}</p>}
        {list.length > 0 && <div className="tacregw"><table className="tacregt">
          <thead><tr><th>{L.rFile}</th><th>{L.rMission}</th><th>{L.rPilots}</th><th>{L.rRec}</th><th>{L.rLoaded}</th><th /></tr></thead>
          <tbody>{list.slice(0, n).map((r) => (
            <tr key={r.event + r.name + r.at}>
              <td><b className="fn" title={r.name}>{r.name}</b><small className="meta">{[r.size ? (r.size < 1e5 ? `${Math.max(1, Math.round(r.size / 1e3))} KB` : `${(r.size / 1e6).toFixed(1).replace(".", lang === "en" ? "." : ",")} MB`) : "", fmtDur(r.dur)].filter(Boolean).join(" · ")}</small></td>
              <td><a href={href(r)}>{r.title}</a><small className="meta">{fmtWhen(r.date, lang, false)}</small></td>
              <td>{r.pilots || "–"}</td>
              <td data-l={L.rRec}><RecBy r={r} /></td>
              <td data-l={L.rBy}>{r.byName ?? ""}<small className="meta">{fmtWhen(r.at, lang)} · <span className="ttag">{L.origins[r.origin]}</span>{r.test && <> <span className="ttag t">{L.testTag}</span></>}{r.legacy && <> · {L.old}</>}</small></td>
              <td className="tracts">{r.fileId && <a href={`/api/events/${encodeURIComponent(r.event)}/file?f=${encodeURIComponent(r.fileId)}`}>{L.get}</a>}{staff && <button type="button" className="btn s o tdel" onClick={() => ask(r)}>{L.del}</button>}</td>
            </tr>))}</tbody>
        </table></div>}
        {list.length > n && <p><button type="button" className="btn s o" onClick={() => setN(n + 20)}>{L.more.replace("{n}", String(Math.min(20, list.length - n)))}</button></p>}
      </>}
      {del && (() => {
        const extra = !del.official && del.origin === "extra";
        const imp = !!del.imported && !extra;
        return <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && !busy && setDel(null)}>
          <div className="opmodal-box tacdel">
            <h3>{L.delT}</h3>
            <p className="meta"><b className="fn">{del.name}</b><br />{L.delMis.replace("{t}", del.title).replace("{d}", fmtWhen(del.date, lang, false))}{imp ? L.delImp : ""}.</p>
            {imp ? <div className="dopts">
              <label className={`dopt${!whole ? " on" : ""}`}><input type="radio" name="tdel" checked={!whole} onChange={() => setWhole(false)} /><span><b>{L.onlyT}</b><small>{L.onlyD}</small></span></label>
              <label className={`dopt${whole ? " on" : ""}`}><input type="radio" name="tdel" checked={whole} onChange={() => setWhole(true)} /><span><b>{L.wholeT}</b><small>{L.wholeD}</small></span></label>
            </div> : <p>{extra ? L.extraD : L.normD}</p>}
            {!!del.att && <label className="tdatt"><input type="checkbox" checked={att} onChange={(e) => setAtt(e.target.checked)} /> {L.attX.replace("{n}", String(del.att))}</label>}
            {err && <p className="warn">{err}</p>}
            <div className="wrow" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn s o" disabled={busy} onClick={() => setDel(null)}>{L.cancel}</button>
              <button type="button" className="btn s" disabled={busy} onClick={() => void go()}>{busy ? L.deleting : whole && imp ? L.delWhole : L.delGo}</button>
            </div>
          </div>
        </div>;
      })()}
    </section>
  );
}
