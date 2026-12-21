"use client";
// Crea evento v2 (design decided with Tommy on 6/12/2026). Missions: Evento →
// Quando e dove → Voli e ruoli → Intel → Briefing e file → Pubblica. Meetings: Evento →
// Quando e dove → Chi partecipa → Ordine del giorno → Documenti → Pubblica.
// The whole width is the form; the preview is only in the last step.
import { DropPick } from "@/components/DropPick";
import { HANGAR_FOLDER_URL } from "@/lib/drive-links";
import { useEffect, useMemo, useState } from "react";
import type { SquadEvent } from "@/lib/data";
import { ALL_AIRCRAFT, MAPS, PARTICIPANT_ROLES, SQUAD_ONLY, TESTERS, AIRCRAFT_GROUPS, mapName } from "@/lib/dcs";
import { ZONES, localTime, offsetLabel, zonedIso, zulu } from "@/lib/time";
import { opEmbed } from "@/lib/embed";
import { dcsDefaults } from "@/lib/callsigns";
import { opsT } from "@/lib/ops-text";
import {
  TASKS, WX, KIND_COLORS, COAL_COLORS, SUPPORT_ROLES, roleName, SITUATION_ROOM, coalRule, missionRule, eventFolder, meetingFolder, SUBFOLDER, noticesFor, newId,
  type Coal, type Kind, type MissionKind, type Era, type Wx, type OpFlight, type DynRule, type Support, type Pack, type EvFile, type Mod, type OpData, type Slot, type Vis, type Meeting, type AgendaItem,
} from "@/lib/ops";
import { ALL, DRAFT, HELO, EMPTY, flight, toEventV2, fromEvent, draftFromPlanner, type Draft, type SupportRow } from "@/lib/op-draft";
import { SEAT_BY_DEFAULT, SEAT_BY_HOURS, type SeatBy } from "@/lib/seat-nudge";
import type { PlannerOp } from "@/lib/planners/types";
import { DKS_TX } from "./dks-text";
import { PK_TX, NATO, ATC_POS, one } from "./pack-text";
import { squawks, modes1, freeFlightCodes } from "@/lib/squawk";
export { toEventV2, fromEvent, EMPTY, type Draft };
import { useMe } from "../Zone";
import { AdminTacImport } from "../stats/AdminTacImport";
import { DiscordEmbed, previewEmoji } from "../DiscordEmbed";
import { SavedBox } from "./SavedBanner";
import { AircraftOptions } from "../AircraftOptions";
import { CallsignMenu } from "./CallsignMenu";
import { TaskPicker } from "./TaskPicker";
import { IntelEditor } from "./IntelEditor";
import { uploadFile } from "./upload";
import { eventServers, targetsOf, type DChannel } from "@/lib/discord-channels";
import { GuideButton, GuideHost, followGuide } from "../guide/Guide";

/** Mods only, not every aircraft; anything else is typed by hand. */
const MOD_LIST = AIRCRAFT_GROUPS.find((g) => g.id === "mod")?.list ?? [];

const STAFF = ["officer", "warrant"];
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
/** An ISO time as the value of a datetime-local input in the event's time zone. */
const localInput = (iso: string, tz: string) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(iso)).map((x) => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour === "24" ? "00" : p.hour}:${p.minute}`; };
const kb = (n?: number) => (n == null ? "" : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} kB`);
type Past = { id: string; title: string; date: string; kind?: Kind; campaign?: { name: string; day: number } };

export function OpWizard({ lang, site, labels }: { lang: "it" | "en"; site: string; labels: { copy: string; copied: string; post: string; note: string; staffOnly: string } }) {
  const me = useMe();
  const T = opsT(lang), w = T.wiz;
  const P = PK_TX[lang];
  const [d, setD] = useState<Draft>(EMPTY);
  const [step, setStep] = useState(0);
  const [id, setId] = useState("");
  const [pub, setPub] = useState(false);
  const [orig, setOrig] = useState<{ date: string; op: OpData } | null>(null);   // what the published event was, for the notices
  const [saved, setSaved] = useState<"" | "busy" | "draft" | "pub" | "later" | "err" | "big">("");
  const [why, setWhy] = useState<Partial<Record<"coals" | "mission", string>>>({});
  const [past, setPast] = useState<Past[]>([]);
  const [importId, setImportId] = useState("");
  const [up, setUp] = useState<Record<string, string>>({});   // uploads in progress: id → "35%" | error
  const [confirm, setConfirm] = useState<null | { text: string }>(null);
  const [modText, setModText] = useState("");
  const [point, setPoint] = useState("");
  const [restricted, setRestricted] = useState(false);   // PvP opened by an officer/warrant who doesn't see all
  const [imported, setImported] = useState(false);       // mission imported from a Tacview: its type can be corrected (Tommy 16/12)
  const [members, setMembers] = useState<{ id: string; name: string; modex: string }[]>([]);
  const [who, setWho] = useState("");
  useEffect(() => { fetch("/api/zone/modules", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).then((l) => Array.isArray(l) && setMembers(l)).catch(() => {}); }, []);
  const [servers, setServers] = useState<{ guild: string; guildName: string; channels: DChannel[] }[]>([]);
  // Allied groups (Pannello admin > Gruppi alleati, Tommy 8/12): the chips of "Chi partecipa", "per chi" of the seats, referents as collaborators.
  const [allies, setAllies] = useState<{ role: string; name: string; short: string; generic: boolean; referents: { id: string; name: string }[] }[]>([]);
  useEffect(() => { fetch("/api/zone/allies", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setAllies(j.list)).catch(() => {}); }, []);
  const [hasQ, setHasQ] = useState(false);
  useEffect(() => { setHasQ(!!new URLSearchParams(location.search).get("id")); }, []);
  // "Evento normale" / "Evento da DKS" (Tommy 8/12): asked first for a new event; an event made from DKS stays one.
  const [mode, setMode] = useState<null | "normal" | "dks" | "tac">(null);
  type AtoList = { linked: boolean; user?: string | null; stale?: string | null; error?: string; ops: (PlannerOp & { usedBy: { id: string; title: string } | null })[] };
  const [ato, setAto] = useState<AtoList | null>(null);
  const [atoLink, setAtoLink] = useState("");
  const [atoBad, setAtoBad] = useState(false);
  const loadAto = () => fetch("/api/zone/dks/ops", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { linked: false, ops: [], error: "http" })).then(setAto).catch(() => setAto({ linked: false, ops: [], error: "net" }));
  useEffect(() => { if (mode !== "normal" && mode !== "tac" && !ato) loadAto(); }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const [cWho, setCWho] = useState("");
  const [closed, setClosed] = useState<string[]>([]);       // packages folded in step 3
  const [renaming, setRenaming] = useState("");
  const [dynEdit, setDynEdit] = useState("");
  useEffect(() => { fetch("/api/zone/admin/discord-channels", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setServers(eventServers(j.servers))).catch(() => {}); }, []);
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("id");
    fetch("/api/zone/events", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).then((l: Past[]) => setPast(l.filter((e) => e.id !== q))).catch(() => {});
    if (q) {
      fetch(`/api/zone/events?id=${encodeURIComponent(q)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((e: { id: string; published: boolean; draft: Partial<Draft>; event: SquadEvent; restricted?: boolean; meta?: { imported?: boolean } }) => {
          const dd = { ...EMPTY, ...(e.draft.v === 2 ? e.draft : fromEvent(e.event)) } as Draft;
          setD(dd); setId(e.id); setPub(e.published); setRestricted(!!e.restricted); setImported(!!e.meta?.imported);
          setMode(dd.dks || e.event.op?.dks ? "dks" : "normal"); if (dd.dks || e.event.op?.dks) setStep(1);
          if (e.event.op) setOrig({ date: e.event.date, op: e.event.op });
        }).catch(() => {});
      return;
    }
    try { const s = localStorage.getItem(DRAFT); if (s) setD({ ...EMPTY, ...JSON.parse(s) }); } catch {}
  }, []);
  useEffect(() => { if (!id) try { const { image: _i, ...rest } = d; localStorage.setItem(DRAFT, JSON.stringify(rest)); } catch {} }, [d, id]);
  const set = (p: Partial<Draft>) => { setD((x) => ({ ...x, ...p })); setSaved(""); };
  const ev = useMemo(() => toEventV2(d), [d]);
  const meeting = d.kind === "meeting";
  const DX = DKS_TX[lang];
  const fromDks = mode === "dks";
  const steps = fromDks ? DX.steps : meeting ? w.stepsMeet : w.steps;
  // The guide follows the wizard: one topic per step (meetings share one topic, a section per step).
  const guideTopics: [string, string?][] = fromDks ? [["wiz-event"], ["wiz-event"], ["wiz-publish"]] : meeting
    ? [["wiz-event"], ["wiz-when"], ["wiz-meeting", "presence"], ["wiz-meeting", "agenda"], ["wiz-meeting", "docs"], ["wiz-publish"]]
    : [["wiz-event"], ["wiz-when"], ["wiz-flights"], ["wiz-intel"], ["wiz-files"], ["wiz-publish"]];
  useEffect(() => { followGuide(guideTopics[step]?.[0] ?? "wiz-event"); }, [step, meeting]); // eslint-disable-line react-hooks/exhaustive-deps
  const folder = meeting ? meetingFolder(d.title, d.date || ev.date) : eventFolder(d.title || ev.title, d.kind === "campaign" && d.campaign.name ? d.campaign : undefined);
  const ok = !!((d.title || (d.kind === "campaign" && d.campaign.name)) && d.date && d.time);
  const staffMe = !!me && STAFF.includes(me.level);
  // Uploads through the site: officers and warrants only (Tommy, 17/12/2026: Vercel's free traffic).
  // The others put the files in the Hangar on Google Drive.
  const driveNote = <p className="meta">{lang === "en" ? "Upload the files to the Hangar folder on Google Drive." : "Carica i file nella cartella dell'Hangar su Google Drive."} <a className="btn s o" href={HANGAR_FOLDER_URL} target="_blank" rel="noopener noreferrer">{lang === "en" ? "Open the folder on Google Drive" : "Apri la cartella su Google Drive"} ↗</a></p>;
  // Referents of an allied group start joint events as drafts; collaborators open the events they edit (the server checks).
  if (me && !staffMe && !me.ref && !hasQ) return <p className="meta">{labels.staffOnly}</p>;
  const draftOnly = !!me && !staffMe && !pub;

  // ——— rules that move other fields (each one shows the red ⚠ with the reason) ———
  const setKind = (kind: Kind) => {
    const r = coalRule(kind, d.coals, kind === "training" ? "Training" : d.missionKind === "Training" ? "PvE" : d.missionKind);
    set({ kind, missionKind: r.missionKind ?? d.missionKind });
    setWhy({});
  };
  const toggleCoal = (c: Coal) => {
    // either chip toggles; at least one coalition stays on (blue first when both)
    const coals: Coal[] = (["blue", "red"] as Coal[]).filter((x) => (x === c ? !d.coals.includes(x) : d.coals.includes(x)));
    if (!coals.length) return;
    const r = coalRule(d.kind, coals, d.missionKind);
    set({ coals, missionKind: r.missionKind ?? d.missionKind });
    setWhy({ coals: r.why === "pvp" ? w.whyPvp : r.why === "pve" ? w.whyPve : undefined });
  };
  const setMission = (mk: MissionKind) => {
    const r = missionRule(mk, d.coals);
    set({ missionKind: mk, coals: r.coals });
    setWhy({ mission: r.why === "dropRed" ? w.whyDrop : r.why === "addRed" ? w.whyAdd : undefined });
  };

  // ——— import from a past event / the day before ———
  const prevDay = past.find((e) => e.kind === "campaign" && d.campaign.name && e.campaign?.name === d.campaign.name && e.campaign.day === d.campaign.day - 1);
  const doImport = async (from: string) => {
    const r = await fetch(`/api/zone/events?id=${encodeURIComponent(from)}`, { cache: "no-store" }).catch(() => null);
    if (!r?.ok) return;
    const e = (await r.json()) as { draft: Partial<Draft>; event: SquadEvent };
    if (e.draft.v !== 2) { e.draft = fromEvent(e.event); if (e.draft.v !== 2) return; }
    const keep = { date: d.date, time: d.time, campaign: d.kind === "campaign" ? { ...d.campaign } : e.draft.campaign ?? d.campaign, publish: d.publish, publishAt: "", repeat: EMPTY.repeat };
    const ids = new Map<string, string>();
    const fixed = (e.draft.fixed ?? []).map((f) => { const id = newId("f"); ids.set(f.id, id); return { ...f, id }; });
    // The Intel map comes along too; its links to flights follow the flights' new ids.
    // base: the elements as copied, to tell later what the other Day's editor added or removed (Tommy 21/12).
    const map = e.draft.map && { ...e.draft.map, els: e.draft.map.els.map((x) => (x.flight ? { ...x, flight: ids.get(x.flight) } : x)), base: e.draft.map.els.map((x) => x.id), seen: undefined };
    set({ ...EMPTY, ...e.draft, ...keep, files: [], imported: from, fixed, map });
  };

  // ——— flights ———
  const setFl = (fid: string, p: Partial<OpFlight>) => set({ fixed: d.fixed.map((f) => (f.id === fid ? { ...f, ...p } : f)) });
  const setSup = (sid: string, p: Partial<SupportRow>) => set({ support: d.support.map((s) => (s.id === sid ? { ...s, ...p } : s)) });

  // ——— files: uploaded at once to Hangar > Operazioni/<event> (the other files in the "File" subfolder) ———
  const addFiles = async (list: FileList | null, slot?: Slot) => {
    if (!list?.length) return;
    if (!d.title && !(d.kind === "campaign" && d.campaign.name)) { setUp({ _: w.missing }); return; }
    for (const f of [...list]) {
      const fid = newId("x");
      const dir = slot || meeting ? folder : `${folder}/${SUBFOLDER.file}`;
      const vis: Vis = slot === "brief-blue" ? "blue" : slot === "brief-red" ? "red" : "all";
      setUp((u) => ({ ...u, [fid]: "0%" }));
      try {
        const path = await uploadFile(dir, f, (n) => setUp((u) => ({ ...u, [fid]: `${Math.round((100 * n) / f.size)}%` })));
        const file: EvFile = { id: fid, name: f.name, vis, slot, src: "drive", path, size: f.size, folder: "file", by: me?.name, at: new Date().toISOString() };
        setD((x) => ({ ...x, files: [...x.files.filter((o) => !(slot && o.slot === slot)), file] }));
        setUp((u) => { const { [fid]: _, ...rest } = u; return rest; });
      } catch (e) { setUp((u) => ({ ...u, [fid]: `${f.name}: ${(e as Error).message === "off" ? "Google Drive" : w.err}` })); }
    }
  };
  const setFile = (fid: string, p: Partial<EvFile>) => set({ files: d.files.map((f) => (f.id === fid ? { ...f, ...p } : f)) });

  // ——— save ———
  const body = (draft: Draft, published: boolean, change?: string, eid?: string, series?: boolean) => JSON.stringify({ id: eid || undefined, published, draft: { ...draft, image: draft.image }, event: toEventV2(draft), change, series: series || undefined });
  const save = async (published: boolean, change?: string) => {
    setSaved("busy"); setConfirm(null);
    try {
      const r = await fetch("/api/zone/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: body(d, published, change, id) });
      if (!r.ok) return setSaved(r.status === 413 ? "big" : "err");
      const j = (await r.json()) as { id: string };
      // First publication with "Ripeti": the next ones are separate events, same time in the event's time zone.
      if (published && !id && d.repeat.mode !== "no" && d.date) {
        const dates = d.repeat.mode === "dates" ? d.repeat.dates.filter(Boolean) : Array.from({ length: Math.max(0, d.repeat.count - 1) }, (_, k) => {
          const day = new Date(`${d.date}T12:00Z`);
          day.setUTCDate(day.getUTCDate() + (d.repeat.mode === "weeks" ? 7 : 1) * d.repeat.every * (k + 1));
          return day.toISOString().slice(0, 10);
        });
        for (const [k, date] of dates.entries()) {
          // The copies keep the map as it is now (base): after each Day is flown, the next one offers its changes (Tommy 21/12).
          const dk: Draft = { ...d, date, campaign: d.kind === "campaign" ? { ...d.campaign, day: d.campaign.day + k + 1 } : d.campaign, fixed: d.fixed.map((f) => ({ ...f, id: newId("f") })),
            map: d.map && { ...d.map, base: d.map.els.map((x) => x.id), seen: undefined } };
          await fetch("/api/zone/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: body(dk, true, undefined, undefined, true) });
        }
      }
      try { localStorage.removeItem(DRAFT); } catch {}
      // Published (new, changed or scheduled): to the event page, with a box on top saying it's saved (Tommy 8/12).
      if (published) {
        const kind = d.publish === "later" ? "later" : pub ? "edit" : "pub";
        location.assign(`/${lang}/operazioni/${encodeURIComponent(j.id)}?saved=${kind}${kind === "later" && d.publishAt ? `&at=${encodeURIComponent(d.publishAt)}` : ""}`);
        return;
      }
      setId(j.id); setPub(published); setOrig({ date: toEventV2(d).date, op: toEventV2(d).op! });
      setSaved("draft");
      history.replaceState(null, "", `?id=${encodeURIComponent(j.id)}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch { setSaved("err"); }
  };
  const notices = orig && ev.op ? noticesFor({ date: orig.date, data: orig.op }, { date: ev.date, data: ev.op }) : [];
  const trySave = (published: boolean) => (pub && published && id ? setConfirm({ text: "" }) : save(published));

  const warn = (k: "coals" | "mission") => why[k] && <p className="opwhy" role="status"><span aria-hidden>⚠</span> {why[k]}</p>;
  const chips = <K extends string>(list: readonly K[], on: (k: K) => boolean, click: (k: K) => void, label: (k: K) => string, color?: (k: K) => string) => (
    <div className="wrow">{list.map((k) => <button type="button" key={k} className={on(k) ? "chip on" : "chip"} style={color && on(k) ? { borderColor: color(k), background: `${color(k)}22` } : undefined} aria-pressed={on(k)} onClick={() => click(k)}>{label(k)}</button>)}</div>
  );
  const nav = (i: number) => (
    <div className="wnav">
      {i > 0 && <button type="button" className="btn s o" onClick={() => setStep(i - 1)}>← {w.back}</button>}
      {i < steps.length - 1 && <button type="button" className="btn s" disabled={fromDks && i === 0 && !d.dks} onClick={() => setStep(i + 1)}>{w.next} →</button>}
    </div>
  );
  const pane = (i: number, content: React.ReactNode) => (
    <fieldset className={i === step ? "wstep on" : "wstep"} data-step={i} hidden={i !== step}>
      <legend>{i + 1}. {steps[i]}<GuideButton topic={guideTopics[i][0]} section={guideTopics[i][1]} lang={lang} label={lang === "en" ? "Guide to this step" : "Guida a questo passo"} /></legend>
      {content}
      {nav(i)}
    </fieldset>
  );
  const roleChips: [string, string, string][] = allies.length
    ? [...PARTICIPANT_ROLES.slice(0, 2), ...allies.map((a): [string, string, string] => [a.role, a.name, a.generic ? "Allies" : a.name])]
    : [...PARTICIPANT_ROLES];
  // "Testers" (Tommy 11/12): a test event only testers see, never on Discord.
  roleChips.push([TESTERS, "Testers (prova, solo loro)", "Testers (test, only them)"]);
  const invited = allies.filter((a) => d.access.includes(ALL) || d.access.includes(a.role));
  const accessChips = (
    <div className="gsec" data-guide="wiz-event/access">
      <p className="wlab">{w.access}</p>
      <div className="wrow">
        <button type="button" className={d.access.includes(ALL) ? "chip on" : "chip"} title={w.allHint} onClick={() => set({ access: d.access.includes(ALL) ? SQUAD_ONLY : [ALL] })}>{w.all}</button>
        {roleChips.map((r) => {
          const on = d.access.includes(ALL) || d.access.includes(r[0]);
          return <button type="button" key={r[0]} className={on ? "chip on" : "chip"} disabled={d.access.includes(ALL)} onClick={() => set({ access: on ? d.access.filter((x) => x !== r[0]) : [...d.access, r[0]] })}>{lang === "en" ? r[2] : r[1]}</button>;
        })}
      </div>
      {d.access.includes(ALL) && <p className="meta">{w.allHint}</p>}
      {invited.some((a) => !a.generic) && <label className="wopt"><input type="checkbox" checked={!!d.joint} onChange={(e) => set({ joint: e.target.checked })} /> <span><b>{w.joint}</b> {w.jointD}</span></label>}
    </div>
  );
  // Collaborators: members, plus the referents of the invited groups (Tommy 8/12).
  const people = [...members.map((m) => ({ id: m.id, name: m.name })), ...invited.flatMap((a) => a.referents.map((r) => ({ id: r.id, name: `${r.name} (${a.name})` })))];
  const canCollab = !id || !orig?.op.editor || orig.op.editor === me?.id || staffMe;
  const addCollab = () => { const m = people.find((x) => x.name.toLowerCase() === cWho.trim().toLowerCase()); if (m && m.id !== (orig?.op.editor ?? me?.id)) { set({ collab: [...new Set([...(d.collab ?? []), m.id])] }); setCWho(""); } };
  const collabBox = <div className="gsec" data-guide="wiz-event/collab">
    <p className="wlab">{w.collab}</p>
    <p className="meta">{w.collabD}</p>
    {!!d.collab?.length && <ul className="opfiles">{d.collab.map((u) => <li key={u} className="opfile"><span className="nm">✎ {people.find((m) => m.id === u)?.name ?? u}</span>{canCollab && <button type="button" className="x" aria-label={w.remove} onClick={() => set({ collab: d.collab!.filter((x) => x !== u) })}>×</button>}</li>)}</ul>}
    {canCollab && <div className="opmod">
      <input list="op-people" value={cWho} placeholder={w.collabWho} onChange={(e) => setCWho(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCollab(); } }} />
      <button type="button" className="btn s" disabled={!cWho.trim()} onClick={addCollab}>+</button>
      <datalist id="op-people">{people.map((m) => <option key={m.id} value={m.name} />)}</datalist>
    </div>}
  </div>;
  // "Per chi" of a seat: shown when allied groups are invited.
  const forSel = (v: string | undefined, onChange: (v: string | undefined) => void) => invited.length > 0 && (
    <label className="opfor"><span className="sr">{w.seatFor}</span><select value={v ?? ""} title={w.seatFor} onChange={(e) => onChange(e.target.value || undefined)}>
      <option value="">{w.seatAll}</option><option value="527">527th</option>
      {invited.map((a) => <option key={a.role} value={a.role}>{a.name}</option>)}
    </select></label>
  );

  // ——— step bodies ———
  const coverBox = <>
    <div className="gsec" data-guide="wiz-event/cover">
    <p className="wlab">{w.cover}</p><DropPick lang={lang} label={w.pick} accept="image/*" hint={w.coverHint} onFiles={(fs) => { shrink(fs[0]).then((image) => set({ image })).catch(() => setSaved("big")); }} />
    {d.image && <div className="opcover sm"><img src={d.image} alt="" /><button type="button" className="x" onClick={() => set({ image: "" })} aria-label={w.remove}>×</button></div>}
    </div>
  </>;
  const stepEvent = <>
    <div className="gsec" data-guide="wiz-event/kind">
    <p className="wlab">{w.kind}</p>
    {chips((imported ? ["training", "operation", "campaign", "impromptu", "free", "jatf"] : ["training", "operation", "campaign", "meeting"]) as Kind[], (k) => d.kind === k, setKind, (k) => T.kinds[k], (k) => KIND_COLORS[k])}
    </div>
    <div className="gsec" data-guide="wiz-event/camp">
    {d.kind === "campaign" ? (
      <div className="opgrid c3">
        <label>{w.campName}<input value={d.campaign.name} list="op-camps" onChange={(e) => set({ campaign: { ...d.campaign, name: e.target.value } })} /></label>
        <datalist id="op-camps">{[...new Set(past.flatMap((e) => (e.campaign ? [e.campaign.name] : [])))].map((n) => <option key={n} value={n} />)}</datalist>
        <label>{w.day}<input type="number" min={1} max={99} value={d.campaign.day} onChange={(e) => set({ campaign: { ...d.campaign, day: Math.max(1, +e.target.value || 1) } })} /></label>
        <div className="opimp">
          <button type="button" className="btn s o" disabled={!prevDay} onClick={() => prevDay && doImport(prevDay.id)}>⤓ {w.importDay.replace("{n}", String(Math.max(1, d.campaign.day - 1)))}</button>
        </div>
      </div>
    ) : (
      <div className="opimp row">
        <select value={importId} onChange={(e) => setImportId(e.target.value)} aria-label={w.importEv}>
          <option value="">{w.importPick}</option>
          {past.map((e) => <option key={e.id} value={e.id}>{e.title} · {e.date.slice(0, 10)}</option>)}
        </select>
        <button type="button" className="btn s o" disabled={!importId} onClick={() => doImport(importId)}>⤓ {w.importEv}</button>
      </div>
    )}
    {d.imported && <p className="meta ok">{w.imported.replace("{t}", past.find((e) => e.id === d.imported)?.title ?? d.imported)}</p>}
    </div>
    <label>{w.title}{d.kind === "campaign" && <small className="meta"> ({lang === "en" ? "optional" : "facoltativo"})</small>}<input value={d.title} placeholder={w.titleHint} onChange={(e) => set({ title: e.target.value })} /></label>
    <label>{w.desc}<textarea rows={3} maxLength={500} value={d.desc} placeholder={w.descHint} onChange={(e) => set({ desc: e.target.value })} /></label>
    {coverBox}
    {!meeting && accessChips}
    {collabBox}
  </>;

  const stepWhen = <>
    <div className="gsec" data-guide="wiz-when/when">
    <div className="opgrid c4">
      <label>{w.date}<input type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} /></label>
      <label>{w.time}<input type="time" value={d.time} onChange={(e) => set({ time: e.target.value })} /></label>
      <label>{w.tz}<select value={d.tz} onChange={(e) => set({ tz: e.target.value })}>{ZONES.map(([z, it, en]) => <option key={z} value={z}>{lang === "en" ? en : it} ({offsetLabel(d.date ? ev.date : new Date(), z)})</option>)}<option value="UTC">Zulu (UTC)</option></select></label>
      <label>{w.hours}<select value={d.hours ?? ""} onChange={(e) => set({ hours: e.target.value ? +e.target.value : null })}>
        {[1, 1.5, 2, 2.5, 3, 4, 5, 6].map((h) => <option key={h} value={h}>{String(h).replace(".5", ",5")} h</option>)}<option value="">{w.hoursNone}</option>
      </select></label>
    </div>
    {d.date && <p className="meta">{localTime(ev.date, lang, d.tz)} · {zulu(ev.date)}</p>}
    {d.hours == null && <p className="meta">{w.hoursHint}</p>}
    </div>
    {meeting ? <div className="gsec" data-guide="wiz-meeting/place">
      <p className="wlab">{w.place}</p>
      {chips(["discord", "dinner", "link"] as const, (k) => d.meeting.place.kind === k, (k) => set({ meeting: { ...d.meeting, place: k === "discord" ? { kind: k, channel: SITUATION_ROOM } : { kind: k } } }), (k) => ({ discord: w.placeDiscord, dinner: w.placeDinner, link: w.placeLink })[k])}
      {d.meeting.place.kind === "discord" && <label>{w.channel}<select value={d.meeting.place.channel} onChange={(e) => set({ meeting: { ...d.meeting, place: { kind: "discord", channel: e.target.value } } })}><option value={SITUATION_ROOM}>🔊 {w.sitroom}</option></select></label>}
      {d.meeting.place.kind === "dinner" && <div className="opgrid c2">
        <label>{w.address}<input value={d.meeting.place.address ?? ""} onChange={(e) => set({ meeting: { ...d.meeting, place: { ...d.meeting.place, address: e.target.value } } })} /></label>
        <label>{w.maps}<input type="url" value={d.meeting.place.maps ?? ""} placeholder="https://maps.app.goo.gl/…" onChange={(e) => set({ meeting: { ...d.meeting, place: { ...d.meeting.place, maps: e.target.value } } })} /></label>
      </div>}
      {d.meeting.place.kind === "link" && <label>{w.url}<input type="url" value={d.meeting.place.url ?? ""} onChange={(e) => set({ meeting: { ...d.meeting, place: { ...d.meeting.place, url: e.target.value } } })} /></label>}
      <p className="meta">🔒 {w.placeNote}</p>
    </div> : <>
      <div className="opgrid c2" data-guide="wiz-when/extra">
        <label>{w.theatre}<select value={d.theatre} onChange={(e) => set({ theatre: e.target.value })}>{MAPS.map((m) => <option key={m.name} value={m.name}>{mapName(m.name, lang)}</option>)}</select></label>
        <label>{w.inTime}<input type="time" value={d.inTime} onChange={(e) => set({ inTime: e.target.value })} /></label>
      </div>
      <div className="wblk" data-guide="wiz-when/coals">
        <div className="wblkh"><b>{P.coalsH}</b><span className="meta">{d.coals.length > 1 ? P.coalsPvp : P.coalsPve}</span></div>
        <div className="grp">
          <div className="grpr"><b>{w.coals}</b><div><div className="wrow">{(["blue", "red"] as Coal[]).map((c) => <button type="button" key={c} className={`pill c-${c}${d.coals.includes(c) ? " on" : ""}`} aria-pressed={d.coals.includes(c)} onClick={() => toggleCoal(c)}>{T.coal[c]}</button>)}</div>{warn("coals")}</div></div>
          <div className="grpr"><b>{w.mission}</b><div>{chips((d.kind === "training" ? ["Training", "PvE", "PvP", "PvPvE"] : ["PvE", "PvP", "PvPvE"]) as MissionKind[], (k) => d.missionKind === k, setMission, (k) => k)}{warn("mission")}</div></div>
          {d.coals.length > 1 && (() => {
            const un = d.unlock ?? { when: d.kind === "campaign" ? "campaign" : "mission", scope: "mission" as const };
            const setUn = (p: Partial<NonNullable<Draft["unlock"]>>) => set({ unlock: { ...un, ...p } });
            const endTxt = d.date ? localTime(new Date(new Date(ev.date).getTime() + (d.hours ?? 6) * 3600e3).toISOString(), lang, d.tz) : "";
            const opt = (on: boolean, label: string, click: () => void, note?: React.ReactNode) => <div className="grpo"><button type="button" className={`chip${on ? " on" : ""}`} aria-pressed={on} onClick={click}>{label}</button>{note && <span className="meta">{note}</span>}</div>;
            return <>
              <div className="grpr"><b>{P.vis}</b><div>
                {opt(!d.ownSide, P.visAll, () => set({ ownSide: undefined }), P.visAllD)}
                {opt(!!d.ownSide, P.visOwn, () => set({ ownSide: true }), P.visOwnD)}
              </div></div>
              <div className="grpr"><b>{P.unlock}<small>{P.unlockS}</small></b><div>
                {d.kind === "campaign" && opt(un.when === "campaign", P.unCamp, () => setUn({ when: "campaign" }), P.unCampD)}
                {opt(un.when === "mission", P.unMis, () => setUn({ when: "mission" }), endTxt)}
                {opt(un.when === "date", P.unDate, () => setUn({ when: "date" }), un.when === "date" && <input type="datetime-local" value={un.at ? localInput(un.at, d.tz) : ""} onChange={(e) => { const v = e.target.value; setUn({ at: v ? zonedIso(v.slice(0, 10), v.slice(11, 16), d.tz) : undefined }); }} />)}
                {opt(un.when === "never", P.unNever, () => setUn({ when: "never" }), P.unNeverD)}
              </div></div>
              {d.kind === "campaign" && <div className="grpr"><b>{P.scope}</b><div>
                {opt((un.scope ?? "mission") === "mission", P.scMis, () => setUn({ scope: "mission" }))}
                {opt(un.scope === "campaign", P.scCamp, () => setUn({ scope: "campaign" }), P.scCampD)}
              </div></div>}
              {d.kind === "campaign" && <div className="grpr"><b>{P.lock}</b><div>
                {opt(d.coalLock !== false, P.lockOn, () => set({ coalLock: undefined }), P.lockOnD)}
                {opt(d.coalLock === false, P.lockOff, () => set({ coalLock: false }), P.lockOffD)}
              </div></div>}
            </>;
          })()}
        </div>
      </div>
      <div className="gsec" data-guide="wiz-when/extra">
      <p className="wlab">{w.era}</p>
      {chips(["ww2", "ecw", "lcw", "modern"] as Era[], (k) => d.era === k, (era) => set({ era }), (k) => T.era[k])}
      <p className="wlab">{w.wx}</p>
      {chips(WX, (k) => d.wx.includes(k), (k) => set({ wx: d.wx.includes(k) ? d.wx.filter((x) => x !== k) : [...d.wx, k] }), (k) => T.wx[k])}
      </div>
    </>}
  </>;

  // ——— Voli e ruoli (Tommy 16/12): flights grouped by package, Mode 1 and squawk, support roles as a table ———
  const sqm = squawks({ fixed: d.fixed, packs: d.packs, coals: d.coals });
  const m1 = modes1({ fixed: d.fixed }, [], (t) => TASKS.some((x) => x.id.toLowerCase() === t.trim().toLowerCase()));
  const packsOf = (coal: Coal) => (d.packs ?? []).filter((k) => k.coal === coal);
  const setPack = (pid: string, p: Partial<Pack>) => set({ packs: (d.packs ?? []).map((k) => (k.id === pid ? { ...k, ...p } : k)) });
  const addPack = (coal: Coal) => {
    const used = new Set((d.packs ?? []).map((k) => k.name));
    const name = NATO.find((n) => !used.has(n)) ?? `${(d.packs ?? []).length + 1}`;
    set({ packs: [...(d.packs ?? []), { id: newId("p"), coal, name }] });
  };
  const delPack = (pid: string) => set({
    packs: (d.packs ?? []).filter((k) => k.id !== pid),
    fixed: d.fixed.map((f) => (f.pack === pid ? { ...f, pack: undefined, sq: undefined } : f)),
    dyn: d.dyn.filter((r) => r.pack !== pid),
    support: d.support.map((x) => (x.pack === pid ? { ...x, pack: undefined } : x)),
  });
  const ruleP = (coal: Coal, pack?: string): DynRule | undefined => d.dyn.find((r) => r.coal === coal && (r.pack ?? "") === (pack ?? ""));
  const setRuleP = (coal: Coal, pack: string | undefined, p: Partial<DynRule> | null) => {
    const rest = d.dyn.filter((r) => !(r.coal === coal && (r.pack ?? "") === (pack ?? "")));
    const dyn = p ? [...rest, { ...(ruleP(coal, pack) ?? { coal, max: 2, perFlight: 4, aircraft: [] }), ...p, pack }] : rest;
    set({ dyn, dynOn: { ...d.dynOn, [coal]: dyn.some((r) => r.coal === coal) } });
  };
  const addFlIn = (coal: Coal, pack?: string) => {
    const last = [...d.fixed].reverse().find((f) => f.coal === coal && (f.pack ?? "") === (pack ?? ""));
    const base = flight(coal, last?.aircraft);
    const used = d.fixed.filter((f) => f.name === base.name).map((f) => f.number);
    const f: OpFlight = { ...base, number: [1, 2, 3, 4, 5, 6, 7, 8, 9].find((n) => !used.includes(n)) ?? 1, pack };
    const k = pack ? (d.packs ?? []).find((x) => x.id === pack) : undefined;
    set({ fixed: [...d.fixed, f], ...(k && !k.mc ? { packs: (d.packs ?? []).map((x) => (x.id === pack ? { ...x, mc: f.id } : x)) } : {}) });
  };
  const digits = (code: string, lockAt: (i: number) => boolean, tips: (i: number) => string | undefined) => (
    <span className="sqdg">{code.split("").map((c, i) => <span key={i} className={lockAt(i) ? "lk" : "ed"} title={tips(i)}>{c}</span>)}</span>
  );
  const flightRow = (f: OpFlight, pk?: Pack) => {
    const free = f.sq ? freeFlightCodes({ fixed: d.fixed, packs: d.packs, coals: d.coals }, f.id) : [];
    const pDigit = pk?.p != null ? String(pk.p) : "X";
    return (
      <tr key={f.id}>
        {pk && <td><button type="button" className={`mctag${pk.mc === f.id ? " on" : ""}`} aria-pressed={pk.mc === f.id} title={P.mcTip} onClick={() => setPack(pk.id, { mc: pk.mc === f.id ? undefined : f.id })}>MC</button></td>}
        <td><select aria-label={w.aircraft} value={f.aircraft} onChange={(e) => setFl(f.id, { aircraft: e.target.value, name: dcsDefaults(e.target.value)[0], number: HELO.test(e.target.value) ? 8 : f.number })}><AircraftOptions lang={lang} /></select></td>
        <td><CallsignMenu aircraft={f.aircraft} access={d.access} value={f.name} lang={lang} used={d.fixed.filter((o) => o.id !== f.id).map((o) => o.name)} onChange={(name) => setFl(f.id, { name })} /></td>
        <td><select aria-label={w.number} value={f.number} onChange={(e) => setFl(f.id, { number: +e.target.value })}>{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n}>{n}</option>)}</select></td>
        <td><select aria-label={P.seats} value={f.size} onChange={(e) => setFl(f.id, { size: +e.target.value })}>{[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n}>{n}</option>)}</select></td>
        <td><TaskPicker value={f.task} lang={lang} onChange={(task) => setFl(f.id, { task })} /></td>
        <td><select aria-label={P.task2} className={f.task2 ? "" : "opt"} value={f.task2 ?? ""} onChange={(e) => setFl(f.id, { task2: e.target.value || undefined })}><option value="">—</option>{TASKS.map((t) => <option key={t.id} value={t.id}>{t.id}</option>)}</select></td>
        <td><input aria-label={w.objective} value={f.objective ?? ""} placeholder={w.objHint} onChange={(e) => setFl(f.id, { objective: e.target.value || undefined })} /></td>
        {invited.length > 0 && <td>{forSel(f.for, (v) => setFl(f.id, { for: v }))}</td>}
        <td className="m1">{digits(m1[f.id] ?? "03", () => true, () => P.m1Tip)}</td>
        <td><span className="sqc">
          <label className="man"><input type="checkbox" checked={!!f.sq} onChange={(e) => setFl(f.id, { sq: e.target.checked ? (sqm.flight[f.id]?.slice(1) || "01") : undefined })} />MAN</label>
          {f.sq ? <span className="sqdg">
            <span className="lk" title={P.pTip}>{pDigit}</span>
            <select className="vv" aria-label={P.vv} value={f.sq} onChange={(e) => setFl(f.id, { sq: e.target.value })}>{[...new Set([f.sq, ...free])].sort().map((c) => <option key={c} value={c}>{c}</option>)}</select>
            <span className="lk" title={P.nTip}>X</span>
          </span> : <span className="sqauto">AUTO</span>}
        </span></td>
        <td><button type="button" className="x" aria-label={w.remove} onClick={() => set({ fixed: d.fixed.filter((o) => o.id !== f.id), ...(pk?.mc === f.id ? { packs: (d.packs ?? []).map((x) => (x.id === pk.id ? { ...x, mc: undefined } : x)) } : {}) })}>×</button></td>
      </tr>
    );
  };
  const dynRow = (coal: Coal, pack?: string) => {
    const r = ruleP(coal, pack); if (!r) return null;
    const k = `${coal}:${pack ?? ""}`, open = dynEdit === k;
    return <div className="pkdyn" data-guide="wiz-flights/dyn">
      <div className="pkdynh">
        <span className="kindtag dy">{P.dynamic}</span>
        <span>{r.max == null ? P.dynNoMax : P.dynMax.replace("{n}", String(r.max))}</span>
        <span>{P.perFlight}: <b>{r.perFlight}</b></span>
        <span>{P.planes}: <b>{r.aircraft.length ? r.aircraft.join(", ") : w.allowedAll}</b></span>
        <span className="sp" />
        <button type="button" className="btn s o" onClick={() => setDynEdit(open ? "" : k)}>{open ? P.done : P.edit}</button>
        <button type="button" className="x" aria-label={w.remove} onClick={() => setRuleP(coal, pack, null)}>×</button>
      </div>
      {open && <div className="opdyn">
        <div className="opgrid c3">
          <label>{w.dynMax}<select value={r.max ?? ""} onChange={(e) => setRuleP(coal, pack, { max: e.target.value ? +e.target.value : null })}>{[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => <option key={n}>{n}</option>)}<option value="">{w.dynNoLimit}</option></select></label>
          <label>{w.perFlight}<select value={r.perFlight} onChange={(e) => setRuleP(coal, pack, { perFlight: +e.target.value })}>{[1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></label>
          {invited.length > 0 && <div data-guide="wiz-flights/for">{w.seatFor}{forSel(r.for, (v) => setRuleP(coal, pack, { for: v }))}</div>}
        </div>
        <p className="wlab sm">{w.allowed}</p>
        <div className="wrow opac">
          {r.aircraft.length === 0 && <span className="meta">{w.allowedAll}</span>}
          {r.aircraft.map((a) => <span key={a} className="chip on">{a} <button type="button" className="x" aria-label={w.remove} onClick={() => setRuleP(coal, pack, { aircraft: r.aircraft.filter((x) => x !== a) })}>×</button></span>)}
          <input list="op-ac" placeholder={`+ ${w.aircraft}`} onKeyDown={(e) => { const v = (e.target as HTMLInputElement).value.trim(); if (e.key === "Enter" && v) { e.preventDefault(); if (!r.aircraft.includes(v)) setRuleP(coal, pack, { aircraft: [...r.aircraft, v] }); (e.target as HTMLInputElement).value = ""; } }}
            onChange={(e) => { const v = e.target.value; if (ALL_AIRCRAFT.includes(v) && !r.aircraft.includes(v)) { setRuleP(coal, pack, { aircraft: [...r.aircraft, v] }); e.target.value = ""; } }} />
        </div>
      </div>}
    </div>;
  };
  const flightTable = (coal: Coal, pk?: Pack) => {
    const fl = d.fixed.filter((f) => f.coal === coal && (pk ? f.pack === pk.id : !f.pack || !packsOf(coal).some((k) => k.id === f.pack)));
    return <>
      {fl.length > 0 && <div className="pktw"><table className="pktab">
        <thead><tr>{pk && <th className="w-mc">MC</th>}<th className="w-ac">{w.aircraft}</th><th className="w-cs">{w.callsign}</th><th className="w-n">{w.number}</th><th className="w-n">{P.seats}</th><th className="w-tk">{P.task1}</th><th className="w-tk">{P.task2}</th><th>{P.objective}</th>{invited.length > 0 && <th className="w-tk">{w.seatFor}</th>}<th className="m1">Mode 1</th><th className="w-sq">Squawk (Mode 3/A)</th><th className="w-x" /></tr></thead>
        <tbody>{fl.map((f) => flightRow(f, pk))}</tbody>
      </table></div>}
      {dynRow(coal, pk?.id)}
      <div className="pkadd">
        <button type="button" className="btn s o" onClick={() => addFlIn(coal, pk?.id)}>+ {P.addFixed}</button>
        <button type="button" className="btn s o" disabled={!!ruleP(coal, pk?.id)} onClick={() => { setRuleP(coal, pk?.id, {}); setDynEdit(`${coal}:${pk?.id ?? ""}`); }}>+ {P.addDyn}</button>
      </div>
    </>;
  };
  const packBox = (coal: Coal, pk?: Pack) => {
    const key = pk?.id ?? `_${coal}`, shut = closed.includes(key);
    const fl = d.fixed.filter((f) => f.coal === coal && (pk ? f.pack === pk.id : !f.pack));
    const mc = pk?.mc ? d.fixed.find((f) => f.id === pk.mc) : undefined;
    const r = ruleP(coal, pk?.id);
    return <section key={key} className={`pkbox${pk ? "" : " none"}`}>
      <div className="pkh">
        <button type="button" className={`pkarw${shut ? " shut" : ""}`} aria-expanded={!shut} aria-label={shut ? P.open : P.close} onClick={() => setClosed(shut ? closed.filter((x) => x !== key) : [...closed, key])} />
        {pk && renaming === pk.id
          ? <input className="pkname" autoFocus value={pk.name} aria-label={P.rename} onChange={(e) => setPack(pk.id, { name: e.target.value })} onBlur={() => setRenaming("")} onKeyDown={(e) => e.key === "Enter" && setRenaming("")} />
          : <span className="pkn">{pk ? `${P.pack} ${pk.name}` : P.noPack}</span>}
        {pk ? mc && <span className="pkmc">MC <b>{mc.name} {mc.number}</b></span> : <span className="pkmc">{P.noPackD}</span>}
        {shut && <span className="pksum">{one(P.sum.replace("{f}", String(fl.length)).replace("{d}", r ? (r.max == null ? "∞" : String(r.max)) : "0"))}</span>}
        <span className="sp" />
        {pk && <span className="sqc">{P.packSq}
          <label className="man"><input type="checkbox" checked={pk.p != null} onChange={(e) => setPack(pk.id, { p: e.target.checked ? Number(sqm.pack[pk.id] ?? 1) : undefined })} />MAN</label>
          {pk.p != null ? <span className="sqdg">
            <select className="vv p" aria-label={P.packDigit} value={pk.p} onChange={(e) => setPack(pk.id, { p: +e.target.value })}>{[0, 1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}</select>
            <span className="lk">X</span><span className="lk">X</span><span className="lk">X</span>
          </span> : <span className="sqauto">AUTO</span>}
        </span>}
        {pk && <button type="button" className="btn s o" onClick={() => setRenaming(pk.id)}>{P.rename}</button>}
        {pk && <button type="button" className="x" aria-label={w.remove} onClick={() => delPack(pk.id)}>×</button>}
      </div>
      {!shut && <div className="pkb">{flightTable(coal, pk)}</div>}
    </section>;
  };
  const supRow = (s: SupportRow, coal: Coal) => {
    const atc = /^atc$/i.test(s.role.trim()), noPack = atc || /^commander$/i.test(s.role.trim());
    const std = ATC_POS.includes(s.station);
    return <tr key={s.id}>
      <td><input aria-label={P.type} list="op-roles" value={s.role} onChange={(e) => { const role = e.target.value; const a = /^atc$/i.test(role.trim()); setSup(s.id, { role, ...(a ? { station: ATC_POS.includes(s.station) ? s.station : "Tower", pack: undefined, number: undefined } : /^commander$/i.test(role.trim()) ? { pack: undefined, number: undefined } : {}) }); }} /></td>
      <td><input aria-label={w.callsign} value={s.callsign} placeholder={s.role === "AWACS" ? "Magic" : atc ? "Al Dhafra" : ""} onChange={(e) => setSup(s.id, { callsign: e.target.value })} /></td>
      <td>{noPack ? <span className="na">—</span> : <select aria-label={w.number} value={s.number ?? ""} onChange={(e) => setSup(s.id, { number: e.target.value ? +e.target.value : undefined })}><option value="">—</option>{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n}>{n}</option>)}</select>}</td>
      <td><select aria-label={P.seats} value={s.seats ?? 1} onChange={(e) => setSup(s.id, { seats: +e.target.value })}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></td>
      <td>{noPack ? <span className="na">{P.notUsed}</span> : <select aria-label={P.pack} value={s.pack ?? ""} onChange={(e) => setSup(s.id, { pack: e.target.value || undefined })}><option value="">{P.none}</option>{packsOf(coal).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select>}</td>
      <td>{atc ? <span className="pos">
        <select aria-label={P.position} value={std ? s.station : "_"} onChange={(e) => setSup(s.id, { station: e.target.value === "_" ? "" : e.target.value })}>{ATC_POS.map((x) => <option key={x}>{x}</option>)}<option value="_">{P.other}</option></select>
        {!std && <input aria-label={P.position} value={s.station} placeholder={P.typePos} onChange={(e) => setSup(s.id, { station: e.target.value })} />}
      </span> : <input aria-label={P.position} value={s.station} placeholder={P.optF} onChange={(e) => setSup(s.id, { station: e.target.value })} />}</td>
      <td><input aria-label={P.notes} value={s.note ?? ""} placeholder={P.optP} onChange={(e) => setSup(s.id, { note: e.target.value || undefined })} /></td>
      {invited.length > 0 && <td>{forSel(s.for, (v) => setSup(s.id, { for: v }))}</td>}
      <td><select aria-label={P.assign} className={s.who ? "" : "opt"} value={s.who ?? ""} onChange={(e) => { const m = members.find((x) => x.id === e.target.value); setSup(s.id, { who: m?.id, whoName: m?.name }); }}><option value="">{P.nobody}</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></td>
      <td><button type="button" className="x" aria-label={w.remove} onClick={() => set({ support: d.support.filter((o) => o.id !== s.id) })}>×</button></td>
    </tr>;
  };
  const coalBox = (coal: Coal) => {
    const pks = packsOf(coal);
    const sup = d.support.filter((s) => s.coal === coal) as SupportRow[];
    const nFixed = d.fixed.filter((f) => f.coal === coal).length;
    const dynMax = d.dyn.filter((r) => r.coal === coal).reduce<number | null>((a, r) => (a == null || r.max == null ? null : a + r.max), 0);
    const nSeats = sup.reduce((a, s) => a + (s.seats ?? 1), 0);
    return (
      <section key={coal} className={`opcoal c-${coal}`}>
        {d.coals.length > 1 && <h3 style={{ color: COAL_COLORS[coal] }}>{T.coalLong[coal]}</h3>}
        <div className="wblk" data-guide="wiz-flights/fixed">
          <div className="wblkh"><b>{P.flights}</b><span className="meta">{pks.length ? P.flightsD : P.flightsD0}</span><span className="sp" />
            <span className="meta">{one(P.tot.replace("{p}", String(pks.length)).replace("{f}", String(nFixed)).replace("{d}", dynMax == null ? "∞" : String(dynMax)))}</span></div>
          <div className="wblkb">
            <div className="pktools"><button type="button" className="btn s o" onClick={() => addPack(coal)}>+ {P.newPack}</button>
              {pks.length > 0 && <span className="meta"><button type="button" className="lnk" onClick={() => setClosed(closed.filter((x) => ![...pks.map((k) => k.id), `_${coal}`].includes(x)))}>{P.openAll}</button> · <button type="button" className="lnk" onClick={() => setClosed([...new Set([...closed, ...pks.map((k) => k.id), `_${coal}`])])}>{P.closeAll}</button></span>}</div>
            {pks.map((k) => packBox(coal, k))}
            {pks.length ? packBox(coal) : flightTable(coal)}
            <p className="pklg"><span className="mctag on">MC</span> = Mission Commander. {P.legend}</p>
          </div>
        </div>
        <div className="wblk" data-guide="wiz-flights/support">
          <div className="wblkh"><b>{w.support}</b><span className="sp" /><span className="meta">{one(P.seatsN.replace("{n}", String(nSeats)))}</span></div>
          <div className="wblkb">
            {sup.length > 0 && <div className="pktw"><table className="pktab sup">
              <thead><tr><th className="w-ac">{P.type}</th><th className="w-ac">{w.callsign}</th><th className="w-n">{w.number}</th><th className="w-n">{P.seats}</th><th className="w-tk">{P.pack}</th><th className="w-pos">{P.position}</th><th>{P.notes}</th>{invited.length > 0 && <th className="w-tk">{w.seatFor}</th>}<th className="w-as">{P.assign}</th><th className="w-x" /></tr></thead>
              <tbody>{sup.map((s) => supRow(s, coal))}</tbody>
            </table></div>}
            <div><button type="button" className="btn s o" onClick={() => set({ support: [...d.support, { id: newId("s"), coal, role: "AWACS", callsign: "", station: "" }] })}>+ {P.addRole}</button></div>
            <p className="pklg">{P.supLegend}</p>
          </div>
        </div>
      </section>
    );
  };

  const stepFlights = <>
    <datalist id="op-ac">{ALL_AIRCRAFT.map((a) => <option key={a} value={a} />)}</datalist>
    <datalist id="op-mods">{MOD_LIST.map((a) => <option key={a} value={a} />)}</datalist>
    <datalist id="op-roles">{SUPPORT_ROLES.map((r) => <option key={r} value={roleName(r, lang)} />)}</datalist>
    {d.coals.map(coalBox)}
    <div className="opgrid c2" data-guide="wiz-flights/hold">
      <label>{w.hold}<span className="oprow"><input type="number" min={15} max={1440} step={15} value={d.holdMin} onChange={(e) => set({ holdMin: Math.max(15, +e.target.value || 120) })} /> {w.holdMin}</span><small className="meta">{w.holdD}</small></label>
      <label className="wopt"><input type="checkbox" checked={d.debrief} onChange={(e) => set({ debrief: e.target.checked })} /> <span><b>{w.debrief}</b> {w.debriefD}</span></label>
    </div>
    {!d.dks && !d.coals.some((c) => d.dynOn[c]) && (() => {
      // "Posto da scegliere" (Tommy 11/12): only with prepared seats (no dynamic flights).
      const sb = d.seatBy ?? SEAT_BY_DEFAULT, setSb = (p: Partial<SeatBy>) => set({ seatBy: { ...sb, ...p } });
      const hrs = (n: number) => (n === 168 ? w.seat7d : n === 72 ? w.seat3d : w.seatH.replace("{n}", String(n)));
      const pick = (v: number | null, on: (n: number | null) => void, tpl: string) => (
        <select value={v == null ? "" : String(v)} disabled={sb.off} onChange={(e) => on(e.target.value ? +e.target.value : null)}>
          {SEAT_BY_HOURS.map((n) => <option key={n} value={n}>{tpl.replace("{n}", hrs(n))}</option>)}
          <option value="">{w.seatNone}</option>
        </select>);
      return <div className="opseatby" data-guide="wiz-flights/seat">
        <b>{w.seatBy}</b>
        <label className="wopt"><input type="checkbox" checked={!!sb.off} onChange={(e) => setSb({ off: e.target.checked || undefined })} /> <span>{w.seatOff}</span></label>
        <div className={`opseatrows${sb.off ? " off" : ""}`}>
          <label><span>{w.seatAfter}</span>{pick(sb.after, (n) => setSb({ after: n }), w.seatIn)}</label>
          <label><span>{w.seatBefore}</span>{pick(sb.before, (n) => setSb({ before: n }), w.seatPre)}</label>
        </div>
        <small className="meta">{w.seatD}</small>
      </div>;
    })()}
  </>;

  const fileRow = (f: EvFile) => (
    <li key={f.id} className="opfile">
      <span className="nm">{f.name}</span><small className="meta">{kb(f.size)}</small>
      {!f.slot && d.coals.length > 1 && !restricted && <span className="pills">{(["all", "blue", "red"] as Vis[]).map((v) => <button type="button" key={v} className={`pill c-${v}${f.vis === v ? " on" : ""}`} onClick={() => setFile(f.id, { vis: v })}>{T.vis[v]}</button>)}</span>}
      <button type="button" className="x" aria-label={w.remove} onClick={() => set({ files: d.files.filter((o) => o.id !== f.id) })}>×</button>
    </li>
  );
  const progress = Object.entries(up).map(([k, v]) => <p key={k} className={v.endsWith("%") ? "meta" : "warn"}>{v.endsWith("%") ? `${w.uploading} ${v}` : v}</p>);
  // "Vede tutto" (Tommy 7/12): in PvP only the editor sees both sides; the editor adds who else does.
  const isEditor = !id || !orig?.op.editor || orig.op.editor === me?.id;
  const sa = d.seeAll ?? {};
  const setSa = (p: Partial<NonNullable<Draft["seeAll"]>>) => set({ seeAll: { ...sa, ...p } });
  const addWho = () => { const m = members.find((x) => x.name.toLowerCase() === who.trim().toLowerCase() || `${x.modex} | ${x.name}`.toLowerCase() === who.trim().toLowerCase()); if (m) { setSa({ users: [...new Set([...(sa.users ?? []), m.id])] }); setWho(""); } };
  const seeAllBox = d.coals.length > 1 && isEditor && !restricted && <div className="gsec" data-guide="wiz-files/seeall">
    <p className="wlab">👁 {w.seeAll}</p>
    <p className="meta">{w.seeAllD}</p>
    <label className="wopt"><input type="checkbox" checked={!!sa.staff} onChange={(e) => setSa({ staff: e.target.checked })} /> <span><b>{w.seeAllStaff}</b></span></label>
    <div className="wrow">{PARTICIPANT_ROLES.map(([rid, it, en]) => <button type="button" key={rid} className={`chip${sa.roles?.includes(rid) ? " on" : ""}`} onClick={() => setSa({ roles: sa.roles?.includes(rid) ? sa.roles.filter((x) => x !== rid) : [...(sa.roles ?? []), rid] })}>{lang === "en" ? en : it}</button>)}</div>
    <div className="opmod">
      <input list="op-members" value={who} placeholder={w.seeAllWho} onChange={(e) => setWho(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addWho(); } }} />
      <button type="button" className="btn s" disabled={!who.trim()} onClick={addWho}>+</button>
    </div>
    <datalist id="op-members">{members.map((m) => <option key={m.id} value={m.name}>{m.modex}</option>)}</datalist>
    {!!sa.users?.length && <ul className="opfiles">{sa.users.map((u) => <li key={u} className="opfile"><span className="nm">👁 {members.find((m) => m.id === u)?.name ?? u}</span><button type="button" className="x" aria-label={w.remove} onClick={() => setSa({ users: sa.users!.filter((x) => x !== u) })}>×</button></li>)}</ul>}
  </div>;
  const stepIntel = <IntelEditor lang={lang} theatre={d.theatre} coals={d.coals} flights={d.fixed} value={d.map} onChange={(map) => set({ map })} restricted={restricted} campaign={d.kind === "campaign" && d.campaign.name ? d.campaign : undefined} eventId={id || undefined} />;

  const briefBox = <>
    <div className="gsec" data-guide="wiz-files/brief">
    <p className="wlab">{w.briefing}</p>
    <p className="meta">{w.briefingD}</p>
    <div className="opslots">
      {(["brief", ...(d.coals.includes("red") && !restricted ? ["brief-blue", "brief-red"] : [])] as Slot[]).map((s) => {
        const f = d.files.find((x) => x.slot === s);
        return (
          <div key={s} className={`opslot s-${s}`}>
            <b>{T.slot[s]}</b>
            {f ? <span>{f.name} <small className="meta">{kb(f.size)}</small></span> : <span className="meta">—</span>}
            {staffMe && <DropPick lang={lang} inline label={f ? w.replace : w.pick} onFiles={(fs) => addFiles(fs, s)} />}
            {f && <button type="button" className="x" aria-label={w.remove} onClick={() => set({ files: d.files.filter((o) => o.id !== f.id) })}>×</button>}
          </div>
        );
      })}
    </div>
    {restricted && <p className="meta">🔒 {w.sideLocked}</p>}
    {!staffMe && driveNote}
    </div>
  </>;
  const filesBox = <>
    <div className="gsec" data-guide="wiz-files/files">
    <p className="wlab">{w.files}</p>
    <p className="meta">{w.filesD}</p>
    {staffMe ? <DropPick lang={lang} label={w.pick} multiple onFiles={(fs) => addFiles(fs)} /> : driveNote}
    {progress}
    <ul className="opfiles">{d.files.filter((f) => !f.slot).map(fileRow)}</ul>
    <p className="meta">📁 Hangar › {folder}</p>
    </div>
  </>;
  const modsBox = <>
    <div className="gsec" data-guide="wiz-files/mods">
    <p className="wlab">{w.mods}</p>
    <p className="meta">{w.modsD}</p>
    {d.mods.map((m, i) => (
      <div className="opmod" key={i}>
        <input list="op-mods" value={m.name} onChange={(e) => set({ mods: d.mods.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
        <input value={m.info ?? ""} placeholder={w.modInfoHint} aria-label={w.modInfo} onChange={(e) => set({ mods: d.mods.map((x, j) => (j === i ? { ...x, info: e.target.value || undefined } : x)) })} />
        <button type="button" className="x" aria-label={w.remove} onClick={() => set({ mods: d.mods.filter((_, j) => j !== i) })}>×</button>
      </div>
    ))}
    <div className="opmod">
      <input list="op-mods" value={modText} placeholder={w.addMod} onChange={(e) => setModText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && modText.trim()) { e.preventDefault(); set({ mods: [...d.mods, { name: modText.trim() }] }); setModText(""); } }} />
      <button type="button" className="btn s o" disabled={!modText.trim()} onClick={() => { set({ mods: [...d.mods, { name: modText.trim() }] }); setModText(""); }}>+</button>
    </div>
    </div>
  </>;
  const stepFiles = <>
    {briefBox}
    {seeAllBox}
    {filesBox}
    {modsBox}
  </>;

  const setAgenda = (agenda: AgendaItem[]) => set({ meeting: { ...d.meeting, agenda } });
  const stepPresence = <>
    {accessChips}
    <div className="gsec" data-guide="wiz-meeting/presence">
    <p className="wlab">{w.presence}</p>
    {chips(["free", "important", "mandatory"] as const, (k) => d.meeting.presence === k, (presence) => set({ meeting: { ...d.meeting, presence } }), (k) => ({ free: w.presFree, important: w.presImp, mandatory: w.presMand })[k])}
    {d.meeting.presence === "mandatory" && <p className="meta">{w.presMandD}</p>}
    </div>
  </>;
  const stepAgenda = <div className="gsec" data-guide="wiz-meeting/agenda">
    <p className="meta">{w.agendaHint}</p>
    <ol className="opagenda">
      {d.meeting.agenda.map((a, i) => (
        <li key={a.id}>
          <input value={a.text} onChange={(e) => setAgenda(d.meeting.agenda.map((x) => (x.id === a.id ? { ...x, text: e.target.value } : x)))} />
          <span className="oprow"><input type="number" min={0} max={240} step={5} value={a.min ?? ""} placeholder="—" aria-label={w.minutes} onChange={(e) => setAgenda(d.meeting.agenda.map((x) => (x.id === a.id ? { ...x, min: +e.target.value || undefined } : x)))} /> {w.minutes}</span>
          <input value={a.by ?? ""} placeholder={w.who} onChange={(e) => setAgenda(d.meeting.agenda.map((x) => (x.id === a.id ? { ...x, by: e.target.value || undefined } : x)))} />
          <span className="opord">
            <button type="button" className="x" disabled={!i} aria-label="↑" onClick={() => { const l = [...d.meeting.agenda]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; setAgenda(l); }}>↑</button>
            <button type="button" className="x" aria-label={w.remove} onClick={() => setAgenda(d.meeting.agenda.filter((x) => x.id !== a.id))}>×</button>
          </span>
        </li>
      ))}
    </ol>
    <div className="opmod">
      <input value={point} placeholder={w.agendaHint} onChange={(e) => setPoint(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && point.trim()) { e.preventDefault(); setAgenda([...d.meeting.agenda, { id: newId("a"), text: point.trim(), state: "ok" }]); setPoint(""); } }} />
      <button type="button" className="btn s" disabled={!point.trim()} onClick={() => { setAgenda([...d.meeting.agenda, { id: newId("a"), text: point.trim(), state: "ok" }]); setPoint(""); }}>+</button>
    </div>
    <label className="wopt"><input type="checkbox" checked={d.meeting.proposals} onChange={(e) => set({ meeting: { ...d.meeting, proposals: e.target.checked } })} /> <span><b>{w.proposals}</b> {w.proposalsD}</span></label>
  </div>;
  const stepDocs = <div className="gsec" data-guide="wiz-meeting/docs">
    <p className="meta">{w.docsD}</p>
    {staffMe ? <DropPick lang={lang} label={w.pick} multiple onFiles={(fs) => addFiles(fs)} /> : driveNote}
    {progress}
    <ul className="opfiles">{d.files.map(fileRow)}</ul>
    <p className="meta">📁 Hangar › {folder}</p>
  </div>;

  const allCh = servers.flatMap((g) => g.channels);
  // No choice saved yet: the default channels, ticked. Saved as given only when the editor changes them.
  const chosen = d.channels ? d.channels.filter((c) => allCh.some((x) => x.id === c)) : targetsOf(undefined, allCh);
  const origCh = targetsOf(orig?.op.channels, allCh);
  // Role tags (Tommy 19/12): the roles invited in step 1; they work only in the 527th server's channels.
  const tagRoles = roleChips.filter((r) => r[0] !== TESTERS && (d.access.includes(ALL) || d.access.includes(r[0])));
  const tags = (d.tag ?? []).filter((t) => tagRoles.some((r) => r[0] === t));
  const tagNames = tagRoles.filter((r) => tags.includes(r[0])).map((r) => (lang === "en" ? r[2] : r[1]));
  const homeGuild = allCh.find((c) => c.env)?.guild;
  const stepPublish = <>
    {!ok && <p className="warn">{w.missing}</p>}
    <div className="gsec" data-guide="wiz-publish/preview">
    <p className="wlab">{w.preview}</p>
    {tagNames.length > 0 && <p className="dtag">{tagNames.map((n) => <span key={n}>@{n}</span>)}</p>}
    <DiscordEmbed embed={opEmbed({ ...ev, id: id || "nuovo" }, { rows: [], flights: [] }, site, lang, previewEmoji, allies)} when={`${localTime(ev.date, lang, d.tz)} (${zulu(ev.date)})`} labels={labels} />
    </div>
    {allCh.length > 0 && <div className="gsec" data-guide="wiz-publish/chan">
      <p className="wlab">{w.chan}</p>
      <p className="meta">{w.chanD}</p>
      {servers.map((g) => <div key={g.guild} className="opchan">
        <p className="meta"><b>{g.guildName}</b></p>
        {g.channels.map((c) => <label key={c.id} className="wopt"><input type="checkbox" checked={chosen.includes(c.id)} onChange={(e) => set({ channels: e.target.checked ? [...chosen, c.id] : chosen.filter((x) => x !== c.id) })} /> <span><b>{c.categoryName ? `${c.categoryName} › ` : ""}#{c.name}</b>{!c.ok && <em className="warn"> · {w.chanOff}</em>}</span></label>)}
      </div>)}
      {!chosen.length && <p className="warn">{w.chanPick}</p>}
      {pub && orig && chosen.some((c) => !origCh.includes(c)) && <p className="meta">{w.chanNew}</p>}
      {pub && orig && origCh.some((c) => !chosen.includes(c)) && <p className="meta">{w.chanGone}</p>}
      <label className="wopt"><input type="checkbox" checked={!!d.thread} onChange={(e) => set({ thread: e.target.checked })} /> <span><b>🧵 {w.thread}</b><br /><small className="meta">{w.threadD}</small>
        {d.thread && allCh.some((c) => chosen.includes(c.id) && c.threads === false) && <em className="warn"> {w.threadOff}</em>}</span></label>
    </div>}
    {allCh.length > 0 && tagRoles.length > 0 && <div className="gsec" data-guide="wiz-publish/tag">
      <p className="wlab">{w.tag}</p>
      <p className="meta">{w.tagD}</p>
      <div className="wrow">{tagRoles.map((r) => <button type="button" key={r[0]} className={tags.includes(r[0]) ? "chip on" : "chip"} onClick={() => set({ tag: tags.includes(r[0]) ? tags.filter((x) => x !== r[0]) : [...tags, r[0]] })}>@{lang === "en" ? r[2] : r[1]}</button>)}</div>
      {tags.length > 0 && pub && tags.some((t) => !orig?.op.tag?.includes(t)) && <p className="meta">{w.tagLate}</p>}
      {tags.length > 0 && homeGuild && allCh.some((c) => chosen.includes(c.id) && c.guild !== homeGuild) && <p className="meta">{w.tagOther}</p>}
    </div>}
    <div className="gsec" data-guide="wiz-publish/pub">
    <p className="wlab">{w.publish}</p>
    {draftOnly && <p className="meta">{w.refDraft}</p>}
    {chips(["draft", "now", "later"] as const, (k) => d.publish === k, (publish) => set({ publish }), (k) => ({ draft: w.draft, now: w.now, later: w.later })[k])}
    {d.publish === "later" && <label>{w.at}<input type="datetime-local" value={d.publishAt} onChange={(e) => set({ publishAt: e.target.value })} /></label>}
    {!id && d.publish !== "draft" && <>
      <p className="wlab">{w.repeat}</p>
      {chips(["no", "days", "weeks", "dates"] as const, (k) => d.repeat.mode === k, (mode) => set({ repeat: { ...d.repeat, mode } }), (k) => ({ no: w.repNo, days: w.repDays, weeks: w.repWeeks, dates: w.repDates })[k])}
      {(d.repeat.mode === "days" || d.repeat.mode === "weeks") && <div className="opgrid c3">
        <label>{w.every}<span className="oprow"><input type="number" min={1} max={30} value={d.repeat.every} onChange={(e) => set({ repeat: { ...d.repeat, every: Math.max(1, +e.target.value || 1) } })} /> {d.repeat.mode === "days" ? (lang === "en" ? "days" : "giorni") : (lang === "en" ? "weeks" : "settimane")}</span></label>
        <label>{w.times}<input type="number" min={2} max={24} value={d.repeat.count} onChange={(e) => set({ repeat: { ...d.repeat, count: Math.min(24, Math.max(2, +e.target.value || 2)) } })} /></label>
      </div>}
      {d.repeat.mode === "dates" && <div className="wrow">
        {d.repeat.dates.map((x, i) => <span key={i} className="oprow"><input type="date" value={x} onChange={(e) => set({ repeat: { ...d.repeat, dates: d.repeat.dates.map((y, j) => (j === i ? e.target.value : y)) } })} /><button type="button" className="x" onClick={() => set({ repeat: { ...d.repeat, dates: d.repeat.dates.filter((_, j) => j !== i) } })}>×</button></span>)}
        <button type="button" className="btn s o" onClick={() => set({ repeat: { ...d.repeat, dates: [...d.repeat.dates, ""] } })}>+ {w.addDate}</button>
      </div>}
    </>}
    <div className="wrow">
      <button type="button" className="btn s o" disabled={saved === "busy"} onClick={() => save(false)}>{w.saveDraft}</button>
      {d.publish !== "draft" && !draftOnly && <button type="button" className="btn s" disabled={!ok || saved === "busy" || (d.publish === "later" && !d.publishAt) || (allCh.length > 0 && !chosen.length)} onClick={() => trySave(true)}>{pub ? w.save : w.doPublish}</button>}
    </div>
    {saved && saved !== "busy" && <p className={saved === "err" || saved === "big" ? "warn" : "meta ok"} aria-live="polite">{{ draft: w.saved, pub: w.savedPub, later: w.savedLater, err: w.err, big: w.big }[saved]}</p>}
    </div>
  </>;

  // ——— Evento da DKS (Tommy 8/12): 1 Scegli l'op · 2 Completa sul sito · 3 Pubblica ———
  const when = (iso: string) => `${localTime(iso, lang, "Europe/Rome")} · ${zulu(iso)}`;
  const hoursTxt = (h: number | null) => (h ? `${String(h).replace(".", ",")} h` : DX.noneV);
  const SQUAD_ROLES = ["978783760608804894", "978788184618061904"];
  const pickOp = (o: PlannerOp) => {
    // "Chi partecipa" pre-filled from the op's squadrons: ours, plus an allied group named in it.
    const ally = allies.filter((a) => (o.from ?? "").toLowerCase().includes(a.name.toLowerCase())).map((a) => a.role);
    const access = d.dks?.id === o.id ? d.access : [...new Set([...SQUAD_ROLES, ...ally])];
    set({ ...draftFromPlanner({ ...d, kind: d.dks ? d.kind : /training|addestr|school/i.test(o.title) ? "training" : d.kind === "meeting" ? "operation" : d.kind }, o, d.dks?.id === o.id ? d.dks : undefined), access, missionKind: /training|addestr|school/i.test(o.title) ? "Training" : "PvE" });
    setStep(1);
  };
  const linkOp = () => {
    const l = atoLink.trim();
    const o = ato?.ops.find((x) => !x.usedBy && (l.includes(x.id) || (x.view && l.includes(x.view.split("/").pop()!))));
    setAtoBad(!o);
    if (o) { pickOp(o); setAtoLink(""); }
  };
  const fmt = (t: string, v: Record<string, string | number>) => Object.entries(v).reduce((a, [k, x]) => a.replace(`{${k}}`, String(x)), t);
  const dksPick = <div className="gsec">
    {!ato ? <p className="meta">{DX.loading}</p> : !ato.linked ? <p className="warn">{DX.notLinked} <a href={`/${lang}/zona/admin#integrazioni`}>{DX.toAdmin} →</a></p> : <>
      <p className="meta">{DX.pickD}</p>
      {ato.stale && <p className="meta">⚠ {DX.stale.replace("{t}", new Date(ato.stale).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" }))}</p>}
      {!ato.ops.length && <p className="meta">{ato.error && !ato.stale ? DX.err : DX.none}</p>}
      <div className="dks-ops">
        {ato.ops.map((o) => {
          const used = !!o.usedBy && o.usedBy.id !== id;
          const on = d.dks?.id === o.id;
          const total = o.fixed.reduce((n, f) => n + f.size, 0), taken = o.seats.filter((x) => !x.key.startsWith("s:")).length;
          const y = o.answers.filter((a) => a.status === "yes").length, m = o.answers.filter((a) => a.status === "maybe").length, n = o.answers.filter((a) => a.status === "no").length;
          return (
            <button type="button" key={o.id} className={`dks-op${on ? " on" : ""}${used ? " off" : ""}`} disabled={used} aria-pressed={on} onClick={() => pickOp(o)}>
              <span className="dks-radio" aria-hidden />
              <span><b>{o.title}</b><small>{used ? fmt(DX.used, { t: o.usedBy!.title }) : o.from ?? ""}</small></span>
              <span>{localTime(o.date, lang, "Europe/Rome")}<small>{mapName(o.theatre, lang)}{o.minutes ? ` · ${hoursTxt(o.minutes / 60)}` : ""}</small></span>
              <span>{o.server ?? DX.noneV}<small>{DX.server}</small></span>
              <span>{fmt(DX.flights, { n: o.fixed.length })} · {fmt(DX.seats, { t: taken, n: total })}<small>{fmt(DX.answers, { y, m, n })}</small></span>
            </button>
          );
        })}
      </div>
      <p className="wlab">{DX.orLink}</p>
      <div className="opmod"><input value={atoLink} placeholder={DX.linkHint} onChange={(e) => { setAtoLink(e.target.value); setAtoBad(false); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); linkOp(); } }} /><button type="button" className="btn s o" disabled={!atoLink.trim()} onClick={linkOp}>{DX.link}</button></div>
      {atoBad && <p className="warn">{DX.linkBad}</p>}
    </>}
  </div>;
  const dk = d.dks;
  const setDk = (p: Partial<NonNullable<Draft["dks"]>>) => dk && set({ dks: { ...dk, ...p } });
  const totalSeats = d.fixed.reduce((n, f) => n + f.size, 0);
  const dksComplete = !dk ? <p className="warn">{DX.pickFirst}</p> : <>
    <div className="dks-from">
      <div className="hd"><b>{DX.fromBox} <span className="dks-tag">{DX.ro}</span></b><a className="dks-link" href={dk.link} target="_blank" rel="noopener noreferrer">{DX.changeOn}</a></div>
      <div className="dks-grid">
        <label><small>{DX.title}</small><input value={d.title} onChange={(e) => set({ title: e.target.value })} /></label>
        <div><small>{DX.when}</small>{d.date ? when(ev.date) : DX.noneV}</div>
        <div><small>{DX.dur}</small>{hoursTxt(d.hours)}</div>
        <div><small>{DX.map}</small>{mapName(d.theatre, lang)}</div>
        <div><small>Server</small>{dk.server ?? DX.noneV}</div>
        <div><small>{DX.repeat}</small>{dk.repeat ?? DX.noneV}</div>
        <div className="w2"><small>{DX.flightsSeats}</small>{d.fixed.length ? `${d.fixed.map((f) => `${f.name} ${f.number} ${f.aircraft}`).join(" · ")} (${totalSeats})` : DX.noneV}</div>
        <div><small>{DX.support}</small>{d.support.length ? [...new Set(d.support.map((x) => roleName(x.role, lang)))].join(" · ") : DX.noneV}</div>
      </div>
      <p className="dks-note">{DX.roNote}</p>
    </div>
    <p className="wlab">{DX.kind}</p>
    {chips(["training", "operation", "campaign"] as Kind[], (k) => d.kind === k, (kind) => set({ kind, missionKind: kind === "training" ? "Training" : d.missionKind === "Training" ? "PvE" : d.missionKind }), (k) => T.kinds[k], (k) => KIND_COLORS[k])}
    {d.kind === "campaign" && <div className="opgrid c3">
      <label>{w.campName}<input value={d.campaign.name} list="op-camps" onChange={(e) => set({ campaign: { ...d.campaign, name: e.target.value } })} /></label>
      <datalist id="op-camps">{[...new Set(past.flatMap((e) => (e.campaign ? [e.campaign.name] : [])))].map((n) => <option key={n} value={n} />)}</datalist>
      <label>{w.day}<input type="number" min={1} max={99} value={d.campaign.day} onChange={(e) => set({ campaign: { ...d.campaign, day: Math.max(1, +e.target.value || 1) } })} /></label>
    </div>}
    <p className="wlab">{DX.mission}</p>
    {chips(["PvE", "Training"] as MissionKind[], (k) => d.missionKind === k, (missionKind) => set({ missionKind }), (k) => k)}
    <p className="meta">{DX.pvpLater}</p>
    <p className="wlab">{DX.era}</p>
    {chips(["ww2", "ecw", "lcw", "modern"] as Era[], (k) => d.era === k, (era) => set({ era }), (k) => T.era[k])}
    {accessChips}
    <p className="meta"><span className="dks-pre">{DX.accessPre}</span></p>
    <label>{DX.desc} <span className="dks-pre">{DX.descPre}</span><textarea rows={3} maxLength={500} value={d.desc} onChange={(e) => set({ desc: e.target.value })} /></label>
    <datalist id="op-mods">{MOD_LIST.map((a) => <option key={a} value={a} />)}</datalist>
    {modsBox}
    {briefBox}
    {filesBox}
    {dk.image && <label className="wopt"><input type="checkbox" checked={dk.cover} onChange={(e) => setDk({ cover: e.target.checked })} /> <span><b>{DX.cover}</b> <span className="meta">{DX.coverD}</span></span></label>}
    {coverBox}
    <label className="wopt"><input type="checkbox" checked={d.debrief} onChange={(e) => set({ debrief: e.target.checked })} /> <span><b>{DX.debrief}</b> <span className="meta">{DX.debriefD}</span></span></label>
    {collabBox}
  </>;
  const dksPublish = <>
    {!ok && <p className="warn">{dk ? w.missing : DX.pickFirst}</p>}
    <p className="wlab">{DX.pub}</p>
    {draftOnly && <p className="meta">{w.refDraft}</p>}
    {chips(["draft", "now", "later"] as const, (k) => d.publish === k, (publish) => set({ publish }), (k) => ({ draft: w.draft, now: w.now, later: w.later })[k])}
    {d.publish === "later" && <label>{w.at}<input type="datetime-local" value={d.publishAt} onChange={(e) => set({ publishAt: e.target.value })} /></label>}
    {dk && <>
      <p className="wlab">{DX.ann}</p>
      {chips(["yes", "no"] as const, (k) => (k === "yes") === dk.announce, (k) => setDk({ announce: k === "yes" }), (k) => (k === "yes" ? DX.annYes : DX.annNo))}
      <p className="dks-note">{DX.annD}</p>
      <p className="wlab">{DX.ourBot}</p>
      <div className="dks-box">
        <label className="wopt"><input type="checkbox" checked={dk.remind} onChange={(e) => setDk({ remind: e.target.checked })} /> <span><b>{DX.remind}</b> {DX.remindD}</span></label>
        <label className="wopt"><input type="checkbox" checked={dk.nudge} onChange={(e) => setDk({ nudge: e.target.checked })} /> <span><b>{DX.nudge}</b> {DX.nudgeD}</span></label>
      </div>
    </>}
    <div className="wrow">
      <button type="button" className="btn s o" disabled={saved === "busy" || !dk} onClick={() => save(false)}>{w.saveDraft}</button>
      {d.publish !== "draft" && !draftOnly && <button type="button" className="btn s" disabled={!ok || !dk || saved === "busy" || (d.publish === "later" && !d.publishAt)} onClick={() => trySave(true)}>{pub ? w.save : w.doPublish}</button>}
    </div>
    {saved && saved !== "busy" && <p className={saved === "err" || saved === "big" ? "warn" : "meta ok"} aria-live="polite">{{ draft: w.saved, pub: w.savedPub, later: w.savedLater, err: w.err, big: w.big }[saved]}</p>}
  </>;

  // The first screen of a new event: normal or from DKS.
  if (!mode && !hasQ) return (
    <form className="wizard opwiz" onSubmit={(e) => e.preventDefault()}>
      <fieldset className="wstep on"><legend>{DX.choose}</legend>
        <div className="dks-choose">
          <div className="dks-card"><div className="dks-ico">527</div><h3>{DX.normal}</h3>
            <ul>{DX.normalL.map((x) => <li key={x}>{x}</li>)}</ul>
            <div className="dks-kinds"><b>{DX.kindsH}</b>
              {(["training", "operation", "campaign"] as const).map((k) => <p key={k}><span className="kdot" style={{ background: KIND_COLORS[k] }} /><span><strong>{T.kinds[k]}</strong> {DX.kindsL[k]}</span></p>)}
              <p className="meet"><span className="kdot" style={{ background: KIND_COLORS.meeting }} /><span><strong>{DX.meetH}</strong> {DX.meetD}</span></p></div>
            <button type="button" className="btn s o" onClick={() => { if (d.dks) setD({ ...d, dks: undefined, fixed: [flight("blue")], support: [] }); setMode("normal"); setStep(0); }}>{DX.start} →</button></div>
          <div className="dks-card"><div className="dks-ico">DKS</div><h3>{DX.fromDks}</h3>
            <ul>{DX.fromDksL.map((x) => <li key={x}>{x}</li>)}</ul>
            {ato?.linked ? <span className="dks-ok">● {DX.linkedAs.replace("{u}", ato.user ?? "Joshua Falken")}</span> : ato ? <span className="warn">{DX.notLinked}</span> : null}
            <button type="button" className="btn s" onClick={() => { if (!d.dks) setD({ ...EMPTY, kind: "operation", missionKind: "PvE", access: SQUAD_ROLES }); setMode("dks"); setStep(0); }}>{DX.start3} →</button></div>
          {/* Evento da Tacview (Tommy 21/12/2026): the third way, ex Pannello admin › Importa Tacview. */}
          <div className="dks-card"><div className="dks-ico">TAC</div><h3>{DX.fromTac}</h3>
            <ul>{DX.fromTacL.map((x) => <li key={x}>{x}</li>)}</ul>
            {staffMe ? <button type="button" className="btn s" onClick={() => setMode("tac")}>{DX.start2} →</button> : <span className="meta">{DX.tacStaff}</span>}</div>
        </div>
        <p className="dks-note">{DX.noteChoice}</p>
      </fieldset>
    </form>
  );

  if (mode === "tac") return (
    <form className="wizard opwiz" onSubmit={(e) => e.preventDefault()}>
      <fieldset className="wstep on"><legend>{DX.fromTac}</legend>
        <p><button type="button" className="btn s o" onClick={() => setMode(null)}>← {DX.back}</button></p>
        <AdminTacImport lang={lang} />
      </fieldset>
    </form>
  );

  const bodies = fromDks ? [dksPick, dksComplete, dksPublish] : meeting ? [stepEvent, stepWhen, stepPresence, stepAgenda, stepDocs, stepPublish] : [stepEvent, stepWhen, stepFlights, stepIntel, stepFiles, stepPublish];
  return (
    <form className="wizard opwiz" onSubmit={(e) => e.preventDefault()}>
      {saved === "draft" && <SavedBox kind="draft" lang={lang} onClose={() => setSaved("")} />}
      <ol className="wsteps">{steps.map((s, i) => <li key={s} className={i === step ? "on" : i < step ? "done" : ""}><button type="button" onClick={() => setStep(i)}><b>{i + 1}</b> <span>{s}</span></button></li>)}</ol>
      {bodies.map((b, i) => <div key={i}>{pane(i, b)}</div>)}
      <GuideHost lang={lang} />
      {confirm && (
        <div className="opmodal" role="dialog" aria-modal aria-labelledby="opconf">
          <div className="opmodal-box">
            <h3 id="opconf">{w.confirmT}</h3>
            <p className="meta">{w.confirmD}</p>
            <textarea rows={3} autoFocus maxLength={300} value={confirm.text} placeholder={w.confirmHint} onChange={(e) => setConfirm({ text: e.target.value })} />
            {notices.length ? <p className="meta">{w.confirmNotify} {notices.map((n) => (n === "time" ? (lang === "en" ? "date/time" : "data/ora") : n === "flight" ? (lang === "en" ? "the pilots of the changed flights" : "i piloti dei voli cambiati") : T.slot[n as Slot] ?? n)).join(" · ")}</p> : <p className="meta">{w.notifyNone}</p>}
            <div className="wrow">
              <button type="button" className="btn s o" onClick={() => setConfirm(null)}>{w.cancel}</button>
              <button type="button" className="btn s" disabled={!confirm.text.trim()} onClick={() => save(true, confirm.text.trim())}>{w.confirmBtn}</button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
