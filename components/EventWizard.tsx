"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { EventType, SquadEvent } from "@/lib/data";
import { flightNumber } from "@/lib/data";
import { listsFor } from "@/lib/callsigns";
import { eventEmbed } from "@/lib/embed";
import { ZONES, localTime, offsetLabel, zonedIso, zulu } from "@/lib/time";
import { DiscordEmbed } from "./DiscordEmbed";
import { useMe } from "./Zone";
import { When } from "./When";
import { AircraftOptions } from "./AircraftOptions";
import { MAPS, airfieldsFor, MISSION_TYPES, ERAS, CONTROL_ROLES, POSITIONS, TIMES_OF_DAY, SIDES, PARTICIPANT_ROLES, SQUAD_ONLY, type Controller } from "@/lib/dcs";

type T = ReturnType<typeof import("@/lib/zone").zt>;
const TASKS = ["CAP", "Sweep", "Escort", "SEAD", "DEAD", "Strike", "CAS", "Anti-ship", "Recce", "CSAR", "Tanker", "AWACS", "Training"];
const HELO = /AH-64|UH-1|UH-60|AH-6|MH-6|Ka-50|Mi-24|Mi-8|Gazelle|OH-58|CH-47/;
const DRAFT = "527th-event-draft";
export const STAFF = ["officer", "warrant"];
type Fl = { name: string; aircraft: string; task: string; size: number; number?: number; pilots?: string[] };   // number and pilots come from a DKS import
type Draft = { type: EventType; title: string; image: string; date: string; time: string; tz: string; minutes: number; theatre: string; server: string; mode: "fixed" | "dynamic"; mixed: boolean; flights: Fl[]; brief: string; dks: string; dksId: string; mission: string; era: string; side: string; tod: string; weather: string; access: string[]; srs: string; muster: number; controllers: Controller[]; notes: string; files: string[] };
const EMPTY: Draft = { type: "training", title: "", image: "", date: "", time: "21:00", tz: "Europe/Rome", minutes: 120, theatre: "Caucaso", server: "527th Training Server", mode: "fixed", mixed: false, flights: [{ name: "", aircraft: "F/A-18C", task: "CAP", size: 4 }], brief: "", dks: "", dksId: "", mission: "PvE", era: "modern", side: "blue", tod: "day", weather: "", access: SQUAD_ONLY, srs: "", muster: 15, controllers: [], notes: "", files: [] };
const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "evento";

/** Draft as a squadron event: flight numbers by the squadron rules, empty callsigns drawn in order from the aircraft's list. */
export function toEvent(d: Draft): SquadEvent {
  const used: { name: string; number: number }[] = [];
  const flights = d.mode === "dynamic" ? [] : d.flights.map((f) => {
    const name = f.name || listsFor(f.aircraft)[0].names.find((n) => !used.some((u) => u.name === n)) || "Flight";
    const number = f.number ?? flightNumber({ training: d.type === "training", helo: HELO.test(f.aircraft) || f.task === "CSAR", used: used.filter((u) => u.name === name).map((u) => u.number) }, () => 0);
    used.push({ name, number });
    return { name, number, aircraft: f.aircraft, task: f.task, size: f.size, pilots: (f.pilots ?? []).slice(0, f.size) };
  });
  const date = d.date ? zonedIso(d.date, d.time || "21:00", d.tz) : new Date().toISOString();
  return { id: slug(d.title), title: d.title || "—", type: d.type, date, theatre: d.theatre, mode: d.mode, mixed: d.mixed, flights, image: d.image || undefined, brief: d.brief || undefined, server: d.server, minutes: d.minutes, dks: d.dks || undefined, dksId: d.dksId || undefined, mission: d.mission, era: d.era, side: d.side, tod: d.tod, weather: d.weather || undefined, access: d.access, srs: d.srs || undefined, muster: d.muster || undefined, controllers: d.controllers.length ? d.controllers : undefined, notes: d.notes || undefined, files: d.files.length ? d.files : undefined };
}

/** Button to the wizard, shown only to officers and warrants (Operazioni and Zona Aggressors). */
export function NewEventButton({ lang, label }: { lang: string; label: string }) {
  const me = useMe();
  return <Link className="btn s newev" href={`/${lang}/zona/nuovo-evento`} hidden={!me || !STAFF.includes(me.level)}>+ {label}</Link>;
}

/** A picture made smaller in the browser (longest side 1600 px, WebP) before it goes to the database. */
function shrink(f: File): Promise<string> {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL("image/webp", 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error("image")); };
    img.src = url;
  });
}

type SiteEv = { id: string; published: boolean; cancelled?: boolean; title: string; date: string; by: string | null };
type DbT = T["db"];
/** Events made on the site, drafts too (officers and warrants, in Iscrizioni agli eventi). */
export function SiteEvents({ t, lang }: { t: DbT; lang: string }) {
  const me = useMe();
  const [list, setList] = useState<SiteEv[] | null>(null);
  const staff = !!me && STAFF.includes(me.level);
  const load = () => fetch("/api/zone/events", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).then(setList).catch(() => setList([]));
  useEffect(() => { if (staff) load(); }, [staff]);
  if (!staff || !list) return null;
  const cancel = async (id: string, cancelled: boolean) => {
    await fetch("/api/zone/events", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, cancelled }) });
    load();
  };
  const del = async (id: string) => {
    if (!confirm(t.evDelSure)) return;
    await fetch(`/api/zone/events?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    load();
  };
  return (
    <div className="siteev">
      <h2 className="disp">{t.evList}</h2>
      {!list.length && <p className="meta">{t.evNone}</p>}
      <ul>{list.map((e) => (
        <li key={e.id}>
          <span className={e.cancelled ? "tag no" : e.published ? "tag yes" : "tag"}>{e.cancelled ? t.evCancelled : e.published ? t.evPub : t.evDraft}</span>
          <b>{e.title}</b> <When iso={e.date} lang={lang} />{e.by && <small className="meta"> · {e.by}</small>}
          <Link className="btn s o" href={`/${lang}/zona/nuovo-evento?id=${encodeURIComponent(e.id)}`}>{t.evEdit}</Link>
          {e.published && <button type="button" className="btn s o" onClick={() => cancel(e.id, !e.cancelled)}>{e.cancelled ? t.evRestore : t.evCancel}</button>}
          <button type="button" className="btn s o" onClick={() => del(e.id)}>{t.evDel}</button>
        </li>
      ))}</ul>
    </div>
  );
}

// Step-by-step event creation for officers and warrants. All steps are in the
// page; only the current one shows. Saved in the database as a draft, then published.
export function EventWizard({ t, lang, types, site }: { t: T; lang: "it" | "en"; types: Record<EventType, string>; site: string }) {
  const me = useMe();
  const w = t.wiz;
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Draft>(EMPTY);
  const [saved, setSaved] = useState<"" | "busy" | "draft" | "pub" | "err" | "big">("");
  const [id, setId] = useState("");
  const [pub, setPub] = useState(false);
  const [dks, setDks] = useState({ link: "", state: "" as "" | "busy" | "ok" | "bad" | "err" });
  const [rep, setRep] = useState({ every: 0, count: 4 });   // repeat on publish: every N weeks, N times in all
  const [ops, setOps] = useState<{ dksId: string; title: string; date: string }[]>([]);
  useEffect(() => { fetch("/api/zone/planner?ops=1").then((r) => (r.ok ? r.json() : [])).then(setOps).catch(() => {}); }, []);
  useEffect(() => {
    // ?id=… opens an event saved on the site; otherwise the draft left on this device, if any.
    const q = new URLSearchParams(location.search).get("id");
    if (q) {
      fetch(`/api/zone/events?id=${encodeURIComponent(q)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((e: { id: string; published: boolean; draft: Partial<Draft> }) => { setD({ ...EMPTY, ...e.draft }); setId(e.id); setPub(e.published); }).catch(() => {});
      return;
    }
    try { const s = localStorage.getItem(DRAFT); if (s) setD({ ...EMPTY, ...JSON.parse(s) }); } catch {}
  }, []);
  const set = (p: Partial<Draft>) => { setD((x) => ({ ...x, ...p })); setSaved(""); };
  const L = (r: [string, string, string]) => (lang === "en" ? r[2] : r[1]);
  const radios = (name: keyof Draft, rows: [string, string, string][]) => <div className="wrow">{rows.map((r) => <label key={r[0]} className={d[name] === r[0] ? "chip on" : "chip"}><input type="radio" name={name} value={r[0]} checked={d[name] === r[0]} onChange={() => set({ [name]: r[0] } as Partial<Draft>)} /> {L(r)}</label>)}</div>;
  const setCt = (i: number, p: Partial<Controller>) => set({ controllers: d.controllers.map((c, j) => (j === i ? { ...c, ...p } : c)) });
  const setFl = (i: number, p: Partial<Fl>) => set({ flights: d.flights.map((f, j) => (j === i ? { ...f, ...p } : f)) });
  const ev = toEvent(d);
  const ok = !!(d.title && d.date && d.time);
  const image = (f?: File) => { if (f) shrink(f).then((image) => set({ image })).catch(() => setSaved("big")); };
  const importDks = async () => {
    setDks((x) => ({ ...x, state: "busy" }));
    try {
      const r = await fetch(`/api/zone/planner?lang=${lang}&link=${encodeURIComponent(dks.link)}`);
      if (!r.ok) return setDks((x) => ({ ...x, state: r.status === 400 ? "bad" : "err" }));
      const k = await r.json();
      set({ title: d.title || k.title, theatre: k.theatre, tod: k.tod, weather: k.weather || d.weather, srs: k.srs || d.srs, dks: k.link,
        controllers: k.controllers.length ? k.controllers : d.controllers, ...(k.flights.length ? { mode: "fixed" as const, flights: k.flights } : {}) });
      setDks((x) => ({ ...x, state: "ok" }));
    } catch { setDks((x) => ({ ...x, state: "err" })); }
  };
  const save = async (published: boolean) => {
    setSaved("busy");
    try {
      const r = await fetch("/api/zone/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: id || undefined, published, draft: d, event: toEvent(d) }) });
      if (!r.ok) return setSaved(r.status === 413 ? "big" : "err");
      const j = (await r.json()) as { id: string };
      // First publication with "Ripeti": the next ones are separate events, same time in the event's time zone.
      if (published && !id && rep.every && d.date) {
        for (let k = 1; k < rep.count; k++) {
          const day = new Date(`${d.date}T12:00Z`);
          day.setUTCDate(day.getUTCDate() + 7 * rep.every * k);
          const dk = { ...d, date: day.toISOString().slice(0, 10) };
          await fetch("/api/zone/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ published: true, draft: dk, event: toEvent(dk) }) });
        }
      }
      setId(j.id); setPub(published); setSaved(published ? "pub" : "draft");
      history.replaceState(null, "", `?id=${encodeURIComponent(j.id)}`);
      try { localStorage.removeItem(DRAFT); } catch {}
    } catch { setSaved("err"); }
  };
  if (me && !STAFF.includes(me.level)) return <p className="meta">{t.staffOnly}</p>;
  const nav = (i: number) => (
    <div className="wnav">
      {i > 0 && <button type="button" className="btn s o" data-go={i - 1} onClick={() => setStep(i - 1)}>← {w.back}</button>}
      {i < 4 && <button type="button" className="btn s" data-go={i + 1} onClick={() => setStep(i + 1)}>{w.next} →</button>}
    </div>
  );
  const pane = (i: number, body: React.ReactNode) => (
    <fieldset className={i === step ? "wstep on" : "wstep"} data-step={i} hidden={i !== step}>
      <legend>{i + 1}. {w.steps[i]}</legend>
      {body}
      {nav(i)}
    </fieldset>
  );
  return (
    <form className="wizard" onSubmit={(e) => e.preventDefault()}>
      <ol className="wsteps">{w.steps.map((s, i) => <li key={s} className={i === step ? "on" : i < step ? "done" : ""}><button type="button" data-go={i} onClick={() => setStep(i)}><b>{i + 1}</b> <span>{s}</span></button></li>)}</ol>
      {pane(0, <>
        <div className="wdks">
          <p className="wlab">{w.dksT}</p>
          <p className="meta">{w.dksD}</p>
          <div className="wrow">
            <input name="dksimport" type="url" value={dks.link} placeholder="https://www.digitalkneeboardsimulator.com/view/…" onChange={(e) => setDks({ link: e.target.value, state: "" })} />
            <button type="button" className="btn s" data-dks disabled={!dks.link || dks.state === "busy"} onClick={importDks}>{dks.state === "busy" ? w.dksBusy : w.dksBtn}</button>
          </div>
          {dks.state === "ok" && <p className="meta ok">{w.dksOk}</p>}
          {(dks.state === "bad" || dks.state === "err") && <p className="warn">{dks.state === "bad" ? w.dksBad : w.dksErr}</p>}
        </div>
        <div className="wrow">{(Object.keys(types) as EventType[]).map((k) => <label key={k} className="chip"><input type="radio" name="type" value={k} checked={d.type === k} onChange={() => set({ type: k })} /> {types[k]}</label>)}</div>
        <label>{w.title}<input name="title" value={d.title} placeholder={w.titleHint} onChange={(e) => set({ title: e.target.value })} /></label>
        <p className="wlab">{w.missionT}</p>
        {radios("mission", MISSION_TYPES.map((m) => [m, m, m] as [string, string, string]))}
        <p className="wlab">{w.era}</p>
        {radios("era", ERAS)}
        <p className="wlab">{w.side}</p>
        {radios("side", SIDES)}
        <p className="wlab">{w.access}</p>
        <div className="wrow">{PARTICIPANT_ROLES.map((r) => <label key={r[0]} className={d.access.includes(r[0]) ? "chip on" : "chip"}><input type="checkbox" name="access" value={r[0]} checked={d.access.includes(r[0])} onChange={(e) => set({ access: e.target.checked ? [...d.access, r[0]] : d.access.filter((x) => x !== r[0]) })} /> {L(r)}</label>)}</div>
        <label>{w.image}<input type="file" name="image" accept="image/*" onChange={(e) => image(e.target.files?.[0])} /><small>{w.imageHint}</small></label>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="evimg wimg" src={d.image || undefined} alt="" hidden={!d.image} />
      </>)}
      {pane(1, <div className="wgrid">
        <label>{w.date}<input type="date" name="date" value={d.date} onChange={(e) => set({ date: e.target.value })} /></label>
        <label>{w.time}<input type="time" name="time" value={d.time} onChange={(e) => set({ time: e.target.value })} /></label>
        <label>{w.tz}<select name="tz" value={d.tz} onChange={(e) => set({ tz: e.target.value })}>{ZONES.map(([z, it, en]) => <option key={z} value={z}>{lang === "en" ? en : it} ({offsetLabel(d.date ? ev.date : new Date(), z)})</option>)}<option value="UTC">Zulu (UTC)</option></select></label>
        <label>{w.minutes}<input type="number" name="minutes" min={30} step={15} value={d.minutes} onChange={(e) => set({ minutes: +e.target.value })} /></label>
        <label>{w.theatre}<select name="theatre" value={d.theatre} onChange={(e) => set({ theatre: e.target.value, controllers: d.controllers.map((c) => ({ ...c, base: "" })) })}>{MAPS.map((m) => <option key={m.name}>{m.name}</option>)}</select></label>
        <label>{w.tod}<select name="tod" value={d.tod} onChange={(e) => set({ tod: e.target.value })}>{TIMES_OF_DAY.map((r) => <option key={r[0]} value={r[0]}>{L(r)}</option>)}</select></label>
        <label>{w.weather}<input name="weather" value={d.weather} placeholder={w.weatherHint} onChange={(e) => set({ weather: e.target.value })} /></label>
        <label>{w.server}<input name="server" value={d.server} onChange={(e) => set({ server: e.target.value })} /></label>
        <p className="meta wwhen">{d.date ? `${localTime(ev.date, lang, d.tz)} · ${zulu(ev.date)}` : ""}</p>
      </div>)}
      {pane(2, <>
        <p className="wlab">{w.mode}</p>
        <label className="wopt"><input type="radio" name="mode" value="fixed" checked={d.mode === "fixed"} onChange={() => set({ mode: "fixed" })} /> <span><b>{t.fixed}</b> {w.fixedD}</span></label>
        <label className="wopt"><input type="radio" name="mode" value="dynamic" checked={d.mode === "dynamic"} onChange={() => set({ mode: "dynamic" })} /> <span><b>{t.dynamic}</b> {w.dynamicD}</span></label>
        <div className="wdyn" hidden={d.mode !== "dynamic"}>
          <label className="wopt"><input type="checkbox" name="mixed" checked={d.mixed} onChange={(e) => set({ mixed: e.target.checked })} /> <span>{w.mixed}</span></label>
        </div>
        <div className="wfix" hidden={d.mode !== "fixed"}>
          {d.flights.map((f, i) => (
            <div className="newfl wfl" key={i}>
              <label>{t.aircraft}<select name="fac" value={f.aircraft} onChange={(e) => setFl(i, { aircraft: e.target.value, name: "", number: undefined })}><AircraftOptions lang={lang} /></select></label>
              <label>{t.task}<select name="ftask" value={f.task} onChange={(e) => setFl(i, { task: e.target.value })}>{TASKS.map((x) => <option key={x}>{x}</option>)}</select></label>
              <label>{t.callsign}<select name="fcs" value={f.name} onChange={(e) => setFl(i, { name: e.target.value, number: undefined })}>
                <option value="">{t.random}</option>
                {f.name && !listsFor(f.aircraft).some((l) => l.names.includes(f.name)) && <option value={f.name}>{f.name}</option>}
                {listsFor(f.aircraft).map((l) => <optgroup key={l.key} label={l.label}>{l.names.map((n) => <option key={n} value={n}>{n}</option>)}</optgroup>)}
              </select></label>
              <label>{t.size}<select name="fsize" value={f.size} onChange={(e) => setFl(i, { size: +e.target.value })}>{[...new Set([1, 2, 3, 4, f.size])].map((x) => <option key={x}>{x}</option>)}</select></label>
              {d.flights.length > 1 && <button type="button" className="btn s o" data-rm onClick={() => set({ flights: d.flights.filter((_, j) => j !== i) })}>{w.rmFl}</button>}
            </div>
          ))}
          <button type="button" className="btn s o" data-add onClick={() => set({ flights: [...d.flights, { ...d.flights[d.flights.length - 1], name: "", number: undefined, pilots: undefined }] })}>+ {w.addFl}</button>
          <p className="meta">{t.note}</p>
        </div>
        <p className="wlab">{w.ctlT}</p>
        <p className="meta">{w.ctlD}</p>
        <div className="wctl">
          {d.controllers.map((c, i) => (
            <div className="newfl wct" key={i}>
              <label>{w.role}<select name="crole" value={c.role} onChange={(e) => setCt(i, { role: e.target.value as Controller["role"] })}>{CONTROL_ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
              <label>{t.callsign}<input name="ccs" value={c.callsign} placeholder={w.ctlCs} onChange={(e) => setCt(i, { callsign: e.target.value })} /></label>
              <label>{w.position}<select name="cpos" value={c.position ?? ""} onChange={(e) => setCt(i, { position: e.target.value })}><option value="">—</option>{POSITIONS.map((x) => <option key={x}>{x}</option>)}</select></label>
              <label>{w.base}<select name="cbase" value={c.base} onChange={(e) => setCt(i, { base: e.target.value })}><option value="">—</option>{airfieldsFor(d.theatre).map((a) => <option key={a}>{a}</option>)}</select></label>
              <button type="button" className="btn s o" data-rmc onClick={() => set({ controllers: d.controllers.filter((_, j) => j !== i) })}>{w.rmFl}</button>
            </div>
          ))}
          {/* model row for pages without React (static preview) */}
          <div className="newfl wct" data-tpl hidden>
            <label>{w.role}<select name="crole" defaultValue="AWACS">{CONTROL_ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
            <label>{t.callsign}<input name="ccs" placeholder={w.ctlCs} /></label>
            <label>{w.position}<select name="cpos"><option value="">—</option>{POSITIONS.map((x) => <option key={x}>{x}</option>)}</select></label>
            <label>{w.base}<select name="cbase"><option value="">—</option>{MAPS.map((m) => <optgroup key={m.name} label={m.name}>{airfieldsFor(m.name).map((x) => <option key={x}>{x}</option>)}</optgroup>)}</select></label>
            <button type="button" className="btn s o" data-rmc>{w.rmFl}</button>
          </div>
          <button type="button" className="btn s o" data-addc onClick={() => set({ controllers: [...d.controllers, { role: "AWACS", callsign: "", base: "", position: "" }] })}>+ {w.addCtl}</button>
        </div>
      </>)}
      {pane(3, <>
        <p className="meta">{w.briefD}</p>
        {(ops.length > 0 || d.dksId) && <label>{w.dksOp}<select name="dksop" value={d.dksId} onChange={(e) => set({ dksId: e.target.value })}>
          <option value="">{w.dksNone}</option>
          {d.dksId && !ops.some((o) => o.dksId === d.dksId) && <option value={d.dksId}>{d.dksId}</option>}
          {ops.map((o) => <option key={o.dksId} value={o.dksId}>{new Date(o.date).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short" })} · {o.title}</option>)}
        </select><small>{w.dksOpD}</small></label>}
        <label>{w.dks}<input name="dks" type="url" value={d.dks} placeholder="https://" onChange={(e) => set({ dks: e.target.value })} /></label>
        <label>{w.files}<input type="file" name="files" multiple accept=".pdf,.miz,.zip,.png,.jpg,.jpeg,.webp,.trk,.acmi,.txt,.docx,.pptx" onChange={(e) => set({ files: [...d.files, ...[...(e.target.files ?? [])].map((f) => f.name)] })} /><small>{w.filesHint}</small></label>
        {d.files.length > 0 && <ul className="wfiles">{d.files.map((f, i) => <li key={f + i}>{f} <button type="button" className="x" onClick={() => set({ files: d.files.filter((_, j) => j !== i) })} aria-label={w.rmFl}>×</button></li>)}</ul>}
        <label>{w.brief}<textarea name="brief" rows={2} maxLength={300} value={d.brief} placeholder={w.briefHint} onChange={(e) => set({ brief: e.target.value })} /></label>
        <div className="wgrid">
          <label>{w.srs}<input name="srs" value={d.srs} placeholder={w.srsHint} onChange={(e) => set({ srs: e.target.value })} /></label>
          <label>{w.muster}<input type="number" name="muster" min={0} step={5} value={d.muster} onChange={(e) => set({ muster: +e.target.value })} /></label>
        </div>
        <label>{w.notes}<textarea name="notes" rows={3} value={d.notes} placeholder={w.notesHint} onChange={(e) => set({ notes: e.target.value })} /></label>
      </>)}
      {pane(4, <>
        <p className="meta">{w.summary}</p>
        {!ok && <p className="warn">{w.missing}</p>}
        <DiscordEmbed embed={eventEmbed(ev, site, lang)} when={`${localTime(ev.date, lang, d.tz)} (${zulu(ev.date)})`} labels={{ copy: t.copy, copied: t.copied, post: t.post, note: t.embedNote }} />
        {!id && <div className="wrow wrep">
          <label>{w.repeat}<select name="repeat" value={rep.every} onChange={(e) => setRep({ ...rep, every: +e.target.value })}>
            <option value={0}>{w.repNo}</option><option value={1}>{w.rep1}</option><option value={2}>{w.rep2}</option>
          </select></label>
          {rep.every > 0 && <label>{w.repCount}<input type="number" name="repcount" min={2} max={12} value={rep.count} onChange={(e) => setRep({ ...rep, count: Math.min(12, Math.max(2, +e.target.value || 2)) })} /></label>}
        </div>}
        <div className="wrow">
          <button type="button" className="btn s o" data-draft disabled={saved === "busy"} onClick={() => save(false)}>{pub ? t.db.unpublish : w.draft}</button>
          <button type="button" className="btn s" disabled={!ok || saved === "busy"} onClick={() => save(true)}>{w.publish}</button>
        </div>
        {saved && saved !== "busy" && <p className={saved === "err" || saved === "big" ? "warn" : "meta ok"} aria-live="polite">{{ draft: t.db.drafted, pub: t.db.published, err: t.db.evErr, big: t.db.evBig }[saved]}</p>}
        <p className="meta">{t.db.publishNote}</p>
      </>)}
    </form>
  );
}
