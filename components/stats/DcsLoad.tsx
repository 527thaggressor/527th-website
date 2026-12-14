"use client";
// «Stats DCS» in Post missione (Tommy 14/12/2026, preview stats-dcs v1–v4): drop the
// <Mission>_Stats.json of the 527th MissionStats script, pick the sequence of the event (the
// campaign one of that day is proposed), match the UCIDs to members (once: remembered for every
// mission), then «Unisci alle statistiche». The file is read here: only that sequence goes to the site.
import { useEffect, useMemo, useState } from "react";
import { TacDrop } from "@/components/TacDrop";
import { Dropdown } from "./Dropdown";
import { MemberPick, type MPGroup } from "../ops/MemberPick";
import { readDcsFile, readPlays, pickPlay, subsetOf, dcsPeople, type DcsDoc, type DcsPlay } from "@/lib/dcsstats";
import { suggest } from "@/lib/attendance";
import { norm } from "@/lib/dcs-merge";
import { acName } from "@/lib/flight-log";
import type { TacMap } from "@/lib/debrief";
import type { DcsMeta } from "@/lib/dcs-merge";

const TX = {
  it: { title: "Stats DCS", drop: "Trascina qui le stats DCS", hint: "<Missione>_Stats.json, dalla cartella della campagna", seq: "Sequenza", camp: "campagna", replay: "rigiocata", notCamp: "non campagna", def: "definitiva",
    day: "Data dell'evento", other: "Altre sequenze", pilots: "piloti", sorties: "sortite", kills: "abbattimenti", shots: "lanci", traps: "appontaggi", refuels: "rifornimenti",
    sent: "Al sito vanno {a} su {b} (solo {s}).", match: "Abbinamento piloti DCS", matchD: "Nome in DCS a sinistra, membro a destra. Una volta sola: l'UCID resta legato a quel membro per tutte le missioni.",
    known: "{k} riconosciuti, {n} da assegnare.", guest: "— ospite / non membro —", search: "Cerca…", go: "Unisci alle statistiche", busy: "Unisco…", bad: "Questo file non è un _Stats.json dello script 527th.",
    noPlay: "Nel file non c'è nessuna sequenza.", err: "Non riesco a salvare: riprova.", done: "Stats DCS unite alle statistiche.", loaded: "Caricate: {f} · {s}", by: "da {b} il {d}", remove: "Togli le stats DCS", removeSure: "Togliere le stats DCS da questa missione? Le statistiche tornano quelle del solo Tacview.",
    why: { saved: "salvato", tac: "dal Tacview", name: "dal nome", modex: "dal modex", db: "dal database", none: "da assegnare" }, conn: "solo connesso", change: "Cambia", read: "Lettura del file…" },
  en: { title: "DCS stats", drop: "Drop the DCS stats here", hint: "<Mission>_Stats.json, from the campaign folder", seq: "Sequence", camp: "campaign", replay: "replay", notCamp: "not campaign", def: "definitive",
    day: "Event date", other: "Other sequences", pilots: "pilots", sorties: "sorties", kills: "kills", shots: "launches", traps: "carrier landings", refuels: "refuellings",
    sent: "{a} of {b} go to the site (only {s}).", match: "DCS pilot matching", matchD: "DCS name on the left, member on the right. Once only: the UCID stays tied to that member for every mission.",
    known: "{k} recognised, {n} to assign.", guest: "— guest / not a member —", search: "Search…", go: "Merge into the statistics", busy: "Merging…", bad: "This file is not a _Stats.json of the 527th script.",
    noPlay: "No sequence in the file.", err: "Couldn't save: try again.", done: "DCS stats merged into the statistics.", loaded: "Loaded: {f} · {s}", by: "by {b} on {d}", remove: "Remove the DCS stats", removeSure: "Remove the DCS stats from this mission? The statistics go back to the Tacview alone.",
    why: { saved: "saved", tac: "from the Tacview", name: "from the name", modex: "from the modex", db: "from the database", none: "to assign" }, conn: "connected only", change: "Change", read: "Reading the file…" },
};
type Why = keyof (typeof TX)["it"]["why"];
const kb = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);

export function DcsLoad({ event, date, lang, editor, tm, users, tacnames, groups, onDone }: { event: string; date: string; lang: string; editor: boolean; tm: TacMap | null;
  users: { id: string; name: string; modex?: string | null }[]; tacnames: { name: string; id: string | null; ignored: boolean }[]; groups: () => MPGroup[];
  onDone: (r: { people: { name: string; ucid: string; ac: string; coal: string }[]; crew: Record<string, string[]>; ucids: Record<string, string> }) => Promise<void> | void }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const [meta, setMeta] = useState<DcsMeta | null>(null);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [file, setFile] = useState<File | null>(null);
  const [doc, setDoc] = useState<DcsDoc | null>(null);
  const [plays, setPlays] = useState<DcsPlay[]>([]);
  const [seq, setSeq] = useState("");
  const [pick, setPick] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch(`/api/zone/stats?event=${encodeURIComponent(event)}`).then((r) => r.json()).then((j) => setMeta(j?.stats?.dcs ?? null)).catch(() => {});
    fetch("/api/zone/stats?ucids=1").then((r) => r.json()).then((j) => setSaved(j?.map ?? {})).catch(() => {});
  }, [event]);
  const sub = useMemo(() => (doc && seq ? subsetOf(doc, seq, { name: file?.name ?? "", size: file?.size ?? 0 }) : null), [doc, seq, file]);
  const people = useMemo(() => (sub ? dcsPeople(sub) : []), [sub]);
  // Who each UCID is: remembered, the same name in this Tacview, the name/modex like the Tacview matching.
  const guess = (p: (typeof people)[number]): { id: string; why: Why } => {
    if (saved[p.ucid]) return { id: saved[p.ucid], why: "saved" };
    for (const n of p.names) { const hit = Object.entries(tm?.map ?? {}).find(([k, v]) => v && v !== "__ai" && norm(k) === norm(n)); if (hit) return { id: hit[1], why: "tac" }; }
    for (const n of p.names) { const g = suggest(n, users, tacnames); if (g.id && g.why !== "ai") return { id: g.id, why: g.why as Why }; }
    return { id: "", why: "none" };
  };
  const auto = Object.fromEntries(people.map((p) => [p.ucid, guess(p)]));
  const idOf = (u: string) => (u in pick ? pick[u] : auto[u]?.id ?? "");
  const read = async (f: File) => {
    setMsg(L.read); setFile(f); setDoc(null); setPick({});
    try {
      const d = await readDcsFile(f), ps = readPlays(d);
      if (!ps.length) { setMsg(L.noPlay); return; }
      setDoc(d); setPlays(ps); setSeq((pickPlay(ps, date) ?? ps[0]).seq); setMsg("");
    } catch { setMsg(L.bad); setFile(null); }
  };
  const go = async () => {
    if (!sub) return;
    setBusy(true); setMsg("");
    const ucids = Object.fromEntries(people.map((p) => [p.ucid, idOf(p.ucid)]).filter(([u, id]) => id && id !== saved[u]));
    const r = await fetch("/api/zone/stats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ act: "dcs-save", event, dcs: sub, ucids }) }).catch(() => null);
    const j = await r?.json().catch(() => null);
    setBusy(false);
    if (!r?.ok) { setMsg(L.err); return; }
    const all = Object.fromEntries(people.map((p) => [p.ucid, idOf(p.ucid)]));
    setSaved({ ...saved, ...ucids }); setDoc(null); setFile(null); setMsg(L.done);
    setMeta({ file: sub.file, size: sub.size, seq: sub.seq, statsName: sub.statsName, hook: sub.hook, campaign: sub.campaign, at: new Date().toISOString(), by: "", offset: 0, tac: !!tm });
    await onDone({ people: j?.people ?? [], crew: j?.crew ?? {}, ucids: all });
  };
  const remove = async () => {
    if (!confirm(L.removeSure)) return;
    const r = await fetch("/api/zone/stats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ act: "dcs-remove", event }) }).catch(() => null);
    if (r?.ok) { setMeta(null); await onDone({ people: [], crew: {}, ucids: {} }); }
  };
  if (!editor && meta) return (
    <div className="aftbox dcsbox" data-guide="after/dcs"><p className="wlab">{L.title}</p><p className="meta">{L.loaded.replace("{f}", meta.file).replace("{s}", meta.seq)}</p></div>
  );
  const day = date.slice(0, 10);
  const label = (p: DcsPlay) => `${p.seq} · ${p.date.split("-").reverse().slice(0, 2).join("/")}${p.start ? ` ${new Date(p.start).toISOString().slice(11, 16)}Z` : ""} · ${/R\d/i.test(p.seq) ? L.replay : p.campaign ? L.camp : L.notCamp}${p.definitive ? ` · ${L.def}` : ""} · ${p.pilots} ${L.pilots}`;
  const cur = plays.find((p) => p.seq === seq);
  const known = people.filter((p) => idOf(p.ucid)).length;
  return (
    <div className="aftbox dcsbox" data-guide="after/dcs">
      <p className="wlab">{L.title}</p>
      {meta && !doc && <p className="meta">✓ {L.loaded.replace("{f}", meta.file).replace("{s}", meta.seq)}{meta.by ? ` · ${L.by.replace("{b}", meta.by).replace("{d}", new Date(meta.at).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT"))}` : ""}
        {editor && <> · <button type="button" className="btn s o" onClick={() => void remove()}>{L.remove}</button></>}</p>}
      <TacDrop lang={lang} accept=".json" texts={{ drop: L.drop, hint: L.hint }} name={file && doc ? file.name : null}
        info={file && doc ? `${kb(file.size)} · ${doc.meta?.hookVersion ? `Hook ${doc.meta.hookVersion} · ` : ""}${doc.meta?.statsName ?? ""}${doc.meta?.theatre ? ` · ${doc.meta.theatre}` : ""}` : undefined}
        disabled={busy} onPick={(f) => void read(f)} onDiscard={() => { setDoc(null); setFile(null); }} />
      {doc && cur && sub && <>
        <div className="dcsseq"><span className="meta">{L.seq}</span>
          <Dropdown label={L.seq} value={seq} onChange={(v) => { setSeq(v); setPick({}); }} items={[
            ...(plays.some((p) => p.date === day) ? [{ g: L.day, items: plays.filter((p) => p.date === day).map((p) => ({ v: p.seq, t: label(p) })) }] : []),
            { g: L.other, items: plays.filter((p) => p.date !== day).map((p) => ({ v: p.seq, t: label(p) })) }].filter((g) => g.items.length)} /></div>
        <div className="dcscnt"><span><b>{cur.pilots}</b> {L.pilots}</span><span><b>{cur.sorties}</b> {L.sorties}</span><span><b>{cur.kills}</b> {L.kills}</span><span><b>{cur.shots}</b> {L.shots}</span><span><b>{cur.traps}</b> {L.traps}</span><span><b>{cur.refuels}</b> {L.refuels}</span></div>
        <p className="meta sm">{L.sent.replace("{a}", kb(JSON.stringify(sub).length)).replace("{b}", kb(file?.size ?? 0)).replace("{s}", seq)}</p>
        {people.length > 0 && <details className="tacmatch foldh dcsmatch" open={people.some((p) => !idOf(p.ucid))}>
          <summary><span>{L.match}</span><span className="fold-n">{people.length}</span></summary>
          <p className="meta">{L.matchD} {L.known.replace("{k}", String(known)).replace("{n}", String(people.length - known))}</p>
          <div className="tmrows">{people.map((p) => { const w: Why = p.ucid in pick ? "none" : auto[p.ucid].why; const v = idOf(p.ucid); return (
            <label key={p.ucid}><span><b>{p.name}</b> <small className="ucid">{p.ucid.slice(0, 4)}…{p.ucid.slice(-4)}</small>{p.ac ? <small className="meta">{acName(p.ac)}</small> : <small className="meta">{L.conn}</small>}
              {!(p.ucid in pick) && <small className={`tmtag ${w === "saved" ? "db" : w === "none" ? "none" : "name"}`}>{L.why[w]}</small>}</span>
              <MemberPick value={v} onChange={(x) => setPick({ ...pick, [p.ucid]: x })} none={L.guest} search={L.search} label={p.name} groups={groups()} /></label>); })}</div>
        </details>}
        <div className="wrow"><button type="button" className="btn s" disabled={busy} onClick={() => void go()}>{busy ? L.busy : L.go}</button></div>
      </>}
      {msg && <p className="meta">{msg}</p>}
    </div>
  );
}
