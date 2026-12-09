"use client";
// Pannello admin › Importa Tacview (Tommy 8/12/2026): an old Tacview becomes a mission
// of the site with every function of a normal one. Here the details of the mission (read
// from the file, all changeable); then the event page opens and the usual after-mission
// flow matches the names, confirms attendance and works out the statistics.
import { FilePick } from "@/components/FilePick";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { MAPS, mapName } from "@/lib/dcs";
import { EMPTY, toEventV2, type Draft } from "@/lib/op-draft";
import { readAcmi } from "@/components/ops/AfterMission";
import { setPendingTacview } from "./pending";
import type { Kind } from "@/lib/ops";

const TX = {
  it: { lead: "Carica un Tacview di una missione passata: diventa una missione del sito, con debrief, abbinamento dei nomi, presenze e statistiche come tutte le altre. Non viene annunciata su Discord e nessuno riceve promemoria.", file: "Tacview (.acmi o .zip.acmi)", reading: "Leggo il file…", bad: "Non riesco a leggere questo file: dev'essere un Tacview.", title: "Titolo", date: "Data e ora (ora italiana)", kind: "Tipo", camp: "Campagna", day: "Day", theatre: "Mappa", hours: "Durata (ore)", test: "Evento di test (escluso da statistiche, presenze e medagliere)", go: "Crea la missione e continua", busy: "Creo la missione…", err: "Non riuscito: riprova.", next: "Dopo: nella pagina della missione abbini i nomi del Tacview ai membri, confermi le presenze e controlli le statistiche.", found: "Nel file", pilots: "piloti", dur: "durata", kinds: { training: "Training", operation: "Operazione", campaign: "Campagna" } },
  en: { lead: "Upload the Tacview of a past mission: it becomes a mission of the site, with debriefs, name matching, attendance and statistics like any other. It isn't announced on Discord and nobody gets reminders.", file: "Tacview (.acmi or .zip.acmi)", reading: "Reading the file…", bad: "Can't read this file: it must be a Tacview.", title: "Title", date: "Date and time (Italian time)", kind: "Type", camp: "Campaign", day: "Day", theatre: "Map", hours: "Length (hours)", test: "Test event (left out of statistics, attendance and medals)", go: "Create the mission and go on", busy: "Creating the mission…", err: "Failed: try again.", next: "Next: on the mission page you match the Tacview names to members, confirm attendance and check the statistics.", found: "In the file", pilots: "pilots", dur: "length", kinds: { training: "Training", operation: "Operation", campaign: "Campaign" } },
};

// Rough centre of each DCS map, to guess it from the file's reference point.
const CENTRES: Record<string, [number, number]> = { "Caucaso": [41, 43.5], "Golfo Persico": [55.5, 26], "Siria": [36.5, 34.5], "Marianne": [145, 15], "Nevada": [-115.5, 36.8], "Sinai": [32.5, 30.5], "Kola": [30, 68], "Afghanistan": [66, 33], "Iraq": [44, 33], "Germania (Guerra fredda)": [10, 51], "Normandia": [-0.5, 49.3], "Canale della Manica": [1.5, 50.8], "South Atlantic": [-62, -52] };

function header(text: string) {
  const head = text.slice(0, 200_000);
  const get = (k: string) => new RegExp(`(?:^|\\n)0,${k}=([^\\n]*)`).exec(head)?.[1]?.trim() ?? "";
  const lon = Number(get("ReferenceLongitude")) || 0, lat = Number(get("ReferenceLatitude")) || 0;
  let best = "", bd = Infinity;
  for (const [n, [x, y]] of Object.entries(CENTRES)) { const d = (x - lon) ** 2 + (y - lat) ** 2; if (d < bd) { bd = d; best = n; } }
  const times = [...text.slice(-300_000).matchAll(/\n#([\d.]+)/g)];
  const dur = times.length ? Number(times[times.length - 1][1]) : 0;
  const pilots = new Set([...text.matchAll(/Type=[^,\n]*Air[^\n]*?Pilot=([^,\n]+)/g)].map((m) => m[1].trim())).size;
  return { title: get("Title").replace(/_S\d+$/, "").replace(/_/g, " "), rec: get("RecordingTime"), theatre: lon || lat ? best : "", dur, pilots };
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
  const [f, setF] = useState({ title: "", date: "", time: "21:00", kind: "operation" as Exclude<Kind, "meeting">, camp: "", day: 1, theatre: "Caucaso", hours: 2, test: false });
  const pick = async (fl?: File) => {
    if (!fl) return;
    setMsg(L.reading); setInfo(null);
    try {
      const text = await readAcmi(fl);
      if (!/FileType=text\/acmi/.test(text.slice(0, 200))) throw new Error();
      const h = header(text);
      const when = h.rec && Date.parse(h.rec) ? romeParts(h.rec) : { date: "", time: "21:00" };
      const camp = /^(Op(?:eration)?\.?\s*)?(.+?)\s*(?:Day\s*(\d+))?$/i.exec(h.title);
      setF((x) => ({ ...x, title: h.title, date: when.date, time: when.time, theatre: h.theatre || x.theatre, hours: Math.max(0.5, Math.round((h.dur / 3600) * 2) / 2) || 2, camp: camp?.[2] && /silent strait/i.test(h.title) ? "Operation Silent Strait 2026" : x.camp }));
      setInfo({ pilots: h.pilots, dur: h.dur });
      setFile(fl); setMsg("");
    } catch { setFile(null); setMsg(L.bad); }
  };
  const create = async () => {
    if (!file || !f.date) return;
    setBusy(true); setMsg(L.busy);
    const d: Draft = { ...EMPTY, kind: f.kind, title: f.kind === "campaign" ? "" : f.title, campaign: { name: f.camp, day: f.day }, date: f.date, time: f.time, tz: "Europe/Rome", hours: f.hours, theatre: f.theatre,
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
      <div className="sform">
        <div className="flab">{L.file}<FilePick lang={lang} accept=".acmi,.zip" onPick={(fs) => fs?.[0] && pick(fs[0])} /></div>
        {info && <p className="meta">{L.found}: {info.pilots} {L.pilots} · {L.dur} {Math.floor(info.dur / 3600)} h {String(Math.round((info.dur % 3600) / 60)).padStart(2, "0")} min</p>}
        {file && <>
          <label>{L.kind}<select value={f.kind} onChange={(e) => set("kind", e.target.value as typeof f.kind)}>{(["operation", "campaign", "training"] as const).map((k) => <option key={k} value={k}>{L.kinds[k]}</option>)}</select></label>
          {f.kind === "campaign" ? <div className="wrow"><label>{L.camp}<input value={f.camp} onChange={(e) => set("camp", e.target.value)} /></label><label>{L.day}<input type="number" min={1} value={f.day} onChange={(e) => set("day", Math.max(1, Number(e.target.value) || 1))} style={{ width: 80 }} /></label></div>
            : <label>{L.title}<input value={f.title} onChange={(e) => set("title", e.target.value)} /></label>}
          <div className="wrow"><label>{L.date}<input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} /></label><label>&nbsp;<input type="time" value={f.time} onChange={(e) => set("time", e.target.value)} /></label>
            <label>{L.hours}<input type="number" min={0.5} step={0.5} value={f.hours} onChange={(e) => set("hours", Number(e.target.value) || 2)} style={{ width: 80 }} /></label></div>
          <label>{L.theatre}<select value={f.theatre} onChange={(e) => set("theatre", e.target.value)}>{MAPS.map((m) => <option key={m.name} value={m.name}>{mapName(m.name, lang === "en" ? "en" : "it")}</option>)}</select></label>
          <label className="meta"><input type="checkbox" checked={f.test} onChange={(e) => set("test", e.target.checked)} /> {L.test}</label>
          <p className="meta">{L.next}</p>
          <p className="sacts"><button type="button" className="btn s" disabled={busy || !f.date || (f.kind === "campaign" ? !f.camp : !f.title)} onClick={create}>{busy ? L.busy : L.go}</button></p>
        </>}
        {msg && <p className="meta">{msg}</p>}
      </div>
    </div>
  );
}
