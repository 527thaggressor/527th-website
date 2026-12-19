"use client";
// "Post missione e debrief" (design v2 of 6/12/2026), on top of the page once the
// mission is over: the red call to write the debrief, the official Tacview and the
// editor's files, Tacview names matched to members (attendance comes from there),
// who flew with the debrief status of each flight, Bravo Zulu.
import { DropPick } from "@/components/DropPick";
import { TacDrop } from "@/components/TacDrop";
import { Fragment, useEffect, useRef, useState } from "react";
import { peekPendingTacview, clearPendingTacview } from "@/components/stats/pending";
import type { SquadEvent } from "@/lib/data";
import type { Lang } from "@/lib/i18n";
import { endsAt, eventFolder, flightName, SUBFOLDER, newId, taskText, type EvFile } from "@/lib/ops";
import { seatOf } from "@/lib/crew";
import { tacviewPilots, tacIds, AI, pickFor, knownNames, INTEL_TYPES, INTEL_TYPES_EN, type Debrief, type Feedback, type BravoZulu, type Intel, type Post, type TacMap, type KeyPoint, type Outcome } from "@/lib/debrief";
import type { OpState } from "@/lib/op-signup";
import { suggest } from "@/lib/attendance";
import type { LatLon } from "@/lib/coords";
import { useMe } from "../Zone";
import { uploadFile } from "./upload";
import { CoordInput, useCoordFormat } from "./CoordInput";
import { IntelMap } from "./IntelMap";
import { TaskPicker } from "./TaskPicker";
import { GuideButton } from "../guide/Guide";
import { mayJoin } from "@/lib/op-signup";
import { INTEL_PALETTE, theatreOf, intelColor } from "@/lib/dcs-maps";
import { formatCoord } from "@/lib/coords";
import { MissionShots } from "../media/MissionShots";
import { MissionStats, tacviewStats } from "../stats/MissionStats";
import { DKS_TX } from "./dks-text";
import { useTacDup, recordTac } from "../stats/TacDup";
import { tacSha, tacFacts, type TacOrigin } from "@/lib/tacfile";
import { MemberPick, type MPGroup } from "./MemberPick";
import { DcsLoad } from "../stats/DcsLoad";
import { TACVIEW_FOLDER_URL, HANGAR_FOLDER_URL } from "@/lib/drive-links";
import { isStaff } from "@/lib/debrief";

type Data = { editor: boolean; debriefs: (Debrief & { id: string; owner: string })[]; feedback: (Feedback & { id: string })[]; bz: (BravoZulu & { id: string })[]; intel: (Intel & { id: string })[]; post: Post; tacmap: TacMap | null;
  att?: { master: boolean; confirmed: { at: string; by: string; count: number; col: string } | null; col: string; excel?: boolean };
  tacnames?: { name: string; id: string | null; ignored: boolean }[]; squad?: { id: string; name: string; modex: string | null; lvl?: string }[] };
const TX = {
  it: {
    title: "Post missione e debrief", must: "Devi ancora completare il debrief di {f}", mustD: "Basta che lo faccia uno del volo: clicca qui per compilarlo.", tacview: "Tacview ufficiale", noTac: "Nessun Tacview ancora.", upTac: "Carica il Tacview", files: "File e video dopo la missione", addFiles: "Aggiungi file", addLink: "Aggiungi link (video, foto…)", save: "Salva",
    match: "Abbinamento nomi Tacview", matchD: "Solo i velivoli con pilota umano. Le presenze vengono da qui: chi era iscritto ma non è nel Tacview risulta assente.", nobody: "— nessuno —", noCrew: "— nessuno (solo pilota) —", flew: "Chi ha volato", present: "presente", absent: "assente", done: "Debrief completato ✓", missing: "Debrief mancante ✕", read: "Leggi", by: "di", bz: "Bravo Zulu", bzNeg: "Da migliorare", votes: "Voti all'editor", from: "da", intel: "Intel della giornata", intelAll: "Tutto l'Intel della campagna", noIntel: "Nessuna voce Intel per questa giornata.", debFiles: "File del debrief", newTab: "Apri in una nuova scheda", download: "Scarica", open: "Apri", close: "Chiudi", del: "Elimina debrief", delSure: "Eliminare il debrief di {f}?", delD: "Si cancellano anche il voto all'editor e i Bravo Zulu dati in questo debrief; l'Intel resta. Il volo potrà rifare il debrief da capo. Non si può annullare.", delYes: "Sì, elimina", deleting: "Elimino…",
    outcomes: { success: "Successo", partial: "Parziale", fail: "Fallita" } as Record<Outcome, string>,
    form: "Debrief", s0: "1 · Tipo di missione", taskNeed: "obbligatorio", taskHint: "Chi ha creato il volo non l'ha indicato: scegli tu cosa avete fatto. Serve alle statistiche per ruolo.", taskFrom: "Dall'evento. Cambialo se avete fatto altro.", taskChanged: "Cambiato: nell'evento era {t}.", taskReset: "Ripristina", taskMissing: "Scegli il tipo di missione.", taskEv: "evento", s1: "2 · Esito", s2: "3 · Statistiche", s2tac: "Statistiche dal Tacview ufficiale: si possono correggere.", s2man: "Nessun Tacview ufficiale: inseriscile a mano o carica il tuo Tacview (diventa quello di tutti).", aa: "Abbattimenti A/A", ag: "Bersagli a terra", losses: "Perdite", ej: "Eiezioni",
    s3: "4 · Debrief del volo", recon: "Ricostruzione (obbligatoria)", reconHint: "Cosa è successo dal decollo all'atterraggio: ingresso, attacco, minacce, uscita.", points: "Punti chiave (facoltativi)", effect: "Esito", cause: "Causa", fix: "Correzione", addPoint: "Aggiungi punto", objective: "Obiettivo",
    s4: "5 · Feedback per il mission editor", vote: "Voto alla missione", comment: "Commento", commentNeed: "Con un voto fino a 7 serve due righe di commento: cosa non ha funzionato?",
    s5: "6 · Bravo Zulu", pos: "Positivo", neg: "Negativo", who: "A chi", reason: "Motivo (facoltativo)", addBz: "Aggiungi",
    s6: "7 · Intel", intelD: "Solo l'essenziale: posizioni SAM, schermate del TGP… Finisce nell'Intel della campagna.", type: "Tipo", what: "Cosa", desc: "Breve descrizione", coords: "Coordinate", alt: "Quota (ft)", photos: "Foto", addIntel: "Aggiungi voce", side: "Fazione", enemy: "Nemico", friendly: "Alleato", color: "Colore", otherColor: "Altro colore", onMap: "Non ho le coordinate: indica sulla mappa", mapHint: "Clicca dove si trova, più o meno: il segnalino sarà tratteggiato (posizione approssimata).", useHere: "Usa questo punto", approxPos: "Posizione approssimata dalla mappa", moveMap: "Sposta sulla mappa", state: { active: "Attivo", unconfirmed: "Non confermato", destroyed: "Distrutto" },
    s7: "8 · File", send: "Invia il debrief", sending: "Invio…", cancel: "Chiudi", err: "Non riesco a salvare: riprova.", reconMissing: "Scrivi la ricostruzione.", voteMissing: "Dai un voto da 1 a 10.", tacUp: "Lettura del Tacview…", tacSteps: ["Lettura del file", "Registrazione del Tacview", "Abbinamento dei nomi", "Calcolo delle statistiche"], tacDrive: "Il file non viene caricato sul sito: il sito ne salva solo i dati. Per conservarlo, caricalo nella cartella Tacview su Google Drive.", tacDriveGo: "Carica il Tacview su Google Drive", filesDrive: "Carica i file nella cartella dell'Hangar su Google Drive.", openDrive: "Apri la cartella su Google Drive", tacWait: "Può volerci qualche minuto con i file grandi: non chiudere la pagina.", tacBad: "Non riesco a leggere questo file Tacview.",
    matchD2: "Nome Tacview a sinistra, membro a destra. Le presenze vengono da qui: chi era iscritto ma non è nel Tacview risulta assente, ma puoi cliccarlo e segnarlo presente.",
    signed: "Iscritti", others: "Altri membri", isAi: "È un'IA: non mostrarlo più",
    why: { db: "dal database", name: "dal nome", modex: "dal modex", none: "da assegnare", hand: "scelto a mano" },
    grpPlayers: "Probabili giocatori", maybeAi: "Probabile IA", grpMaybe: "Probabili IA", grpMaybeD: "Nomi che sembrano unità del Mission Editor. Se uno è un giocatore, sceglilo dal menu e passa sopra.", grpMarked: "Segnati come IA",
    search: "Cerca…", aggr: "Aggressor", disT: "Dissocia un membro", disD: "Quando un membro è stato abbinato da solo a troppi nomi (per esempio «red» a tutte le unità rosse), sceglilo qui e togli tutti gli abbinamenti in un colpo.", disAll: "Dissocia tutto ({n})", disAi: "Segna tutti come IA", disOf: "Nomi abbinati a", disN1: "1 nome", disN: "{n} nomi", disMany: "⚠ troppi",
    nPresent: "{n} presenti", absentSigned: "Iscritti assenti (clicca per abbinarli):", byHand: "Presenti senza Tacview:", notSigned: "non iscritto",
    pickD: "{p} era iscritto ma non risulta nel Tacview. A quale nome Tacview corrisponde?", pickName: "— scegli un nome Tacview —", wasThere: "Era presente senza Tacview", free: "libero", now: "ora:",
    countAs: "Conta come", colSq: "Presenza 527th", colJatf: "Presenza JATF",
    confirm: "Salva e conferma {n} presenze", confirmed: "Presenze confermate: {n}", confirmedD: "da {by} il {at}. Se cambi qualcosa, conferma di nuovo: le +1 di prima vengono tolte e rimesse, mai contate due volte.",
    reconfirm: "Salva e conferma di nuovo ({n})", undo: "Annulla conferma", undoSure: "Togliere le presenze date con questa missione?",
    notMaster: "Le presenze si confermano quando il database del sito è il riferimento (Pannello admin › Presenze e medaglie › Importa dal foglio).",
    extraT: "Non iscritti ma in volo", putIn: "— nessun volo —", evFlights: "Voli dell'evento", madeG: "Creati dopo la missione", newFl: "+ Nuovo volo…", nfAc: "Velivolo", nfTask: "Task pri.", nfCs: "Callsign", nfCsPh: "Facoltativo, es. Viper 1", nfMake: "Crea il volo", nfCancel: "Annulla", fromTac: "dal Tacview", madeTag: "CREATO DOPO", nfNeed: "Scegli velivolo e task.", extraTag: "presente · non iscritto", handTag: "presente senza Tacview",
    saved: "Salvato.", doneN: "Confermate {n} presenze.", forget: "Mostra di nuovo", testAtt: "Evento di test: le presenze non si confermano (non contano per presenze e medaglie).", excelAtt: "Missione precedente al 15/9/2026: le presenze sono già contate nel foglio Excel, quindi qui non si confermano e non valgono per le medaglie. Le statistiche della missione restano visibili.", excelUndo: "Questa missione era stata confermata prima della regola: annulla la conferma per non contare due volte le stesse presenze.",
  },
  en: {
    title: "After the mission and debrief", must: "You still have to complete the debrief of {f}", mustD: "One pilot of the flight is enough: click here to fill it in.", tacview: "Official Tacview", noTac: "No Tacview yet.", upTac: "Upload the Tacview", files: "Files and videos after the mission", addFiles: "Add files", addLink: "Add a link (video, photos…)", save: "Save",
    match: "Tacview name matching", matchD: "Only aircraft with a human pilot. Attendance comes from here: signed up but not in the Tacview counts as absent.", nobody: "— nobody —", noCrew: "— nobody (pilot only) —", flew: "Who flew", present: "present", absent: "absent", done: "Debrief done ✓", missing: "Debrief missing ✕", read: "Read", by: "by", bz: "Bravo Zulu", bzNeg: "To improve", votes: "Ratings for the editor", from: "from", intel: "Intel of the day", intelAll: "All the campaign Intel", noIntel: "No Intel entries for this day.", debFiles: "Debrief files", newTab: "Open in a new tab", download: "Download", open: "Open", close: "Close", del: "Delete debrief", delSure: "Delete the {f} debrief?", delD: "The rating for the editor and the Bravo Zulus given in this debrief go too; the Intel stays. The flight can debrief again from scratch. This can't be undone.", delYes: "Yes, delete", deleting: "Deleting…",
    outcomes: { success: "Success", partial: "Partial", fail: "Failed" } as Record<Outcome, string>,
    form: "Debrief", s0: "1 · Mission type", taskNeed: "required", taskHint: "Whoever created the flight didn't set it: pick what you actually flew. It feeds the per-role statistics.", taskFrom: "From the event. Change it if you flew something else.", taskChanged: "Changed: the event said {t}.", taskReset: "Reset", taskMissing: "Pick the mission type.", taskEv: "event", s1: "2 · Outcome", s2: "3 · Numbers", s2tac: "Numbers from the official Tacview: you can correct them.", s2man: "No official Tacview: type them in or upload your Tacview (it becomes everyone's).", aa: "A/A kills", ag: "Ground targets", losses: "Losses", ej: "Ejections",
    s3: "4 · Flight debrief", recon: "Reconstruction (required)", reconHint: "What happened from take-off to landing: ingress, attack, threats, egress.", points: "Key points (optional)", effect: "Outcome", cause: "Cause", fix: "Correction", addPoint: "Add point", objective: "Objective",
    s4: "5 · Feedback for the mission editor", vote: "Rating", comment: "Comment", commentNeed: "With a rating of 7 or less, give two lines: what didn't work?",
    s5: "6 · Bravo Zulu", pos: "Positive", neg: "Negative", who: "To", reason: "Why (optional)", addBz: "Add",
    s6: "7 · Intel", intelD: "Just the essentials: SAM positions, TGP shots… It goes to the campaign Intel.", type: "Type", what: "What", desc: "Short description", coords: "Coordinates", alt: "Altitude (ft)", photos: "Photos", addIntel: "Add entry", side: "Side", enemy: "Enemy", friendly: "Friendly", color: "Colour", otherColor: "Other colour", onMap: "No coordinates: show it on the map", mapHint: "Click roughly where it is: the marker will be dashed (approximate position).", useHere: "Use this point", approxPos: "Approximate position from the map", moveMap: "Move on the map", state: { active: "Active", unconfirmed: "Unconfirmed", destroyed: "Destroyed" },
    s7: "8 · Files", send: "Send the debrief", sending: "Sending…", cancel: "Close", err: "Couldn't save: try again.", reconMissing: "Write the reconstruction.", voteMissing: "Give a rating from 1 to 10.", tacUp: "Reading the Tacview…", tacSteps: ["Reading the file", "Registering the Tacview", "Matching the names", "Working out the statistics"], tacDrive: "The file is not uploaded to the site: the site keeps only its data. To keep the file, upload it to the Tacview folder on Google Drive.", tacDriveGo: "Upload the Tacview to Google Drive", filesDrive: "Upload the files to the Hangar folder on Google Drive.", openDrive: "Open the folder on Google Drive", tacWait: "It can take a few minutes with big files: don't close the page.", tacBad: "Can't read this Tacview file.",
    matchD2: "Tacview name on the left, member on the right. Attendance comes from here: signed up but not in the Tacview counts as absent, but you can click them and mark them present.",
    signed: "Signed up", others: "Other members", isAi: "It's an AI: don't show it again",
    why: { db: "from the database", name: "from the name", modex: "from the modex", none: "to assign", hand: "picked by hand" },
    grpPlayers: "Likely players", maybeAi: "Likely AI", grpMaybe: "Likely AI", grpMaybeD: "Names that look like Mission Editor units. If one is a player, pick them from the menu and they move up.", grpMarked: "Marked as AI",
    search: "Search…", aggr: "Aggressors", disT: "Unlink a member", disD: "When a member was matched on their own to too many names (say «red» to every red unit), pick them here and remove all the matches at once.", disAll: "Unlink all ({n})", disAi: "Mark all as AI", disOf: "Names matched to", disN1: "1 name", disN: "{n} names", disMany: "⚠ too many",
    nPresent: "{n} present", absentSigned: "Signed up but absent (click to match):", byHand: "Present without Tacview:", notSigned: "not signed up",
    pickD: "{p} signed up but isn't in the Tacview. Which Tacview name is them?", pickName: "— pick a Tacview name —", wasThere: "Was there without Tacview", free: "free", now: "now:",
    countAs: "Counts as", colSq: "527th attendance", colJatf: "JATF attendance",
    confirm: "Save and confirm {n} attendances", confirmed: "Attendance confirmed: {n}", confirmedD: "by {by} on {at}. If you change something, confirm again: the earlier +1s are removed and given again, never counted twice.",
    reconfirm: "Save and confirm again ({n})", undo: "Undo confirmation", undoSure: "Remove the attendance given with this mission?",
    notMaster: "Attendance is confirmed once the site's database is the reference (Admin panel › Attendance and medals › Import from the sheet).",
    extraT: "Not signed up but flying", putIn: "— no flight —", evFlights: "Event flights", madeG: "Made after the mission", newFl: "+ New flight…", nfAc: "Aircraft", nfTask: "Primary task", nfCs: "Callsign", nfCsPh: "Optional, e.g. Viper 1", nfMake: "Create flight", nfCancel: "Cancel", fromTac: "from the Tacview", madeTag: "MADE AFTER", nfNeed: "Pick an aircraft and a task.", extraTag: "present · not signed up", handTag: "present without Tacview",
    saved: "Saved.", doneN: "{n} attendances confirmed.", forget: "Show again", testAtt: "Test event: attendance can't be confirmed (it doesn't count for attendance and medals).", excelAtt: "Mission before 15/9/2026: attendance is already counted in the Excel sheet, so it isn't confirmed here and doesn't count for medals. The mission statistics stay visible.", excelUndo: "This mission was confirmed before the rule: undo the confirmation so the same attendance isn't counted twice.",
  },
};
type L = (typeof TX)["it"];

/** Text of a Tacview file: plain .acmi or zipped (first entry, deflate). */
export async function readAcmi(f: File): Promise<string> {
  const buf = new Uint8Array(await f.arrayBuffer());
  if (buf[0] !== 0x50 || buf[1] !== 0x4b) return new TextDecoder().decode(buf.slice(0, 40_000_000));
  const dv = new DataView(buf.buffer);
  const method = dv.getUint16(8, true), csize = dv.getUint32(18, true), nlen = dv.getUint16(26, true), xlen = dv.getUint16(28, true);
  const start = 30 + nlen + xlen;
  const data = buf.slice(start, csize ? start + csize : undefined);
  if (method === 0) return new TextDecoder().decode(data);
  const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return await new Response(ds).text();
}

export function AfterMission({ ev, lang }: { ev: SquadEvent; lang: Lang }) {
  const L = TX[lang];
  const op = ev.op!;
  const me = useMe();
  const [d, setD] = useState<Data | null>(null);
  const [st, setSt] = useState<OpState | null>(null);
  const [form, setForm] = useState<string | null>(null);
  const [readOne, setReadOne] = useState<Data["debriefs"][number] | null>(null);
  const [post, setPost] = useState<Post | null>(null);
  const [tm, setTm] = useState<TacMap | null>(null);
  const dup = useTacDup(lang);
  // Tommy 11/12: while a Tacview is being loaded a popup says so, step by step (it can take a while).
  const [tacStep, setTacStep] = useState<number | null>(null);
  const [view, setView] = useState<EvFile | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [fmtV] = useCoordFormat();
  const TV = theatreOf(ev.theatre);
  const [msg, setMsg] = useState("");
  const [link, setLink] = useState("");
  const [pick, setPick] = useState<string | null>(null);
  const [col, setCol] = useState<"squadron" | "jatf" | null>(null);
  const [amsg, setAmsg] = useState("");
  const [delAsk, setDelAsk] = useState(false);
  const [delBusy, setDelBusy] = useState(false);
  const [statsKey, setStatsKey] = useState(0);
  const [dis, setDis] = useState("");
  // "+ Nuovo volo…" for a member who flew without signing up (Tommy 19/12).
  const [nf, setNf] = useState<{ id: string; aircraft: string; task: string; cs: string } | null>(null);
  const pendingRan = useRef(false);
  // "Evento da DKS" (Tommy 8/12): the original Tacview DKS keeps for the op, read like an uploaded one.
  const dksRan = useRef(false);
  const [dksTac, setDksTac] = useState<"" | "busy" | "err">("");
  // A second Tacview (merged in the statistics): its pilots join the name matching.
  const morePilots = async (text: string) => {
    if (!tm || !d) return tm;
    const add = tacviewPilots(text, true).filter((p) => !tm.pilots.some((x) => x.name === p.name));
    if (!add.length) return tm;
    const map = { ...tm.map, ...Object.fromEntries(add.map((p) => [p.name, pickFor(p, suggest(p.name, users(), d.tacnames ?? []))])) };
    const t = { ...tm, pilots: [...tm.pilots, ...add], map };
    await postTm(t);
    return t;
  };
  // A mission made from "Importa Tacview" is over by definition, even if the file is from tonight (Tommy 11/12).
  const over = op.imported === "tacview" || Date.now() >= endsAt(ev.date, op.hours);
  const folder = eventFolder(ev.title.replace(/ - Day \d+.*$/, ""), op.campaign);
  const load = () => {
    fetch(`/api/zone/debrief?event=${encodeURIComponent(ev.id)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j: Data | null) => { if (j) { setD(j); setPost(j.post); setTm(j.tacmap); } }).catch(() => {});
    fetch(`/api/zone/signup?op=1&event=${encodeURIComponent(ev.id)}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setSt(j)).catch(() => {});
  };
  useEffect(() => { if (me && over) load(); }, [me, over]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!over || ev.cancelled || !me || !d || !st) return null;
  const evFlights = [...op.fixed.map((f) => ({ key: f.id, f })), ...st.flights.map((f) => ({ key: f.key, f: { ...f, id: f.key, coal: (f.coal ?? "blue") as "blue" | "red" } }))];
  const made = Object.entries(tm?.made ?? {}).map(([key, m]) => ({ key, f: { ...(evFlights[0]?.f ?? {}), ...m, id: key, coal: "blue" as "blue" | "red", objective: "" } as (typeof evFlights)[number]["f"] }));
  const flights = [...evFlights, ...made];
  const deb = (key: string) => d.debriefs.find((x) => x.flight === key);
  const mine = op.debrief ? st.rows.filter((r) => r.id === me.id && r.flight && !r.flight.startsWith("s:") && !deb(r.flight)).map((r) => r.flight!) : [];
  // Who counts as there: Tacview names matched to a member + signed up marked present by hand.
  const presentIds = new Set([...(tm ? tacIds(tm) : []), ...(tm?.manual ?? [])]);
  const present = (id: string) => !tm || presentIds.has(id);
  const users = () => { const seen = new Set(st.rows.map((r) => r.id)); return [...st.rows.map((r) => ({ id: r.id, name: r.name, modex: null as string | null })), ...(d.squad ?? []).filter((u) => !seen.has(u.id))]; };
  const nameOf = (id: string) => st.rows.find((r) => r.id === id)?.name ?? d.squad?.find((u) => u.id === id)?.name ?? id;
  const signed = new Set(st.rows.filter((r) => r.flight).map((r) => r.id));
  const absent = tm ? st.rows.filter((r) => r.flight && !present(r.id)) : [];
  const extra = [...presentIds].filter((id) => !signed.has(id));
  const conf = d.att?.confirmed ?? null;
  const postTm = async (t: TacMap, confirm = false) => {
    setTm(t); setAmsg("");
    const r = await fetch("/api/zone/debrief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id, act: "tacmap", tacmap: t, confirm, col: col ?? d.att?.col ?? (ev.op?.kind === "jatf" ? "jatf" : undefined) }) }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (!r?.ok) return setAmsg(j?.error === "not-master" ? L.notMaster : j?.error === "test" ? L.testAtt : j?.error === "excel" ? L.excelAtt : L.err);
    setAmsg(confirm ? L.doneN.replace("{n}", String(j?.count ?? presentIds.size)) : L.saved);
    if (confirm) load();
  };
  const setFlight = (id: string, k: string) => { if (!tm) return; const fl = { ...(tm.flights ?? {}) }; if (k) fl[id] = k; else delete fl[id]; postTm({ ...tm, flights: fl }); };
  // Aircraft this member flew, from the Tacview names matched to them.
  const acOf = (id: string) => [...new Set((tm?.pilots ?? []).filter((p) => tm?.map[p.name] === id).map((p) => p.aircraft).filter(Boolean))];
  const makeFlight = () => {
    if (!tm || !nf || !nf.aircraft || !nf.task.trim()) return;
    const n = Math.max(0, ...Object.keys(tm.made ?? {}).map((k) => Number(k.slice(2)) || 0)) + 1, key = `m:${n}`;
    const m = nf.cs.trim().match(/^(.*?)\s*(\d{1,2})?$/), name = m?.[1]?.trim() || nameOf(nf.id), number = Number(m?.[2]) || 1;
    postTm({ ...tm, made: { ...(tm.made ?? {}), [key]: { name, number, aircraft: nf.aircraft, task: nf.task.trim() } }, flights: { ...(tm.flights ?? {}), [nf.id]: key } });
    setNf(null);
  };
  const tagOf = (name: string): keyof L["why"] => {
    const v = tm?.map[name]; if (!v) return "none";
    const s = suggest(name, users(), d.tacnames ?? []);
    return s.id === v ? (s.why === "ai" ? "none" : s.why as keyof L["why"]) : "hand";
  };
  // Menu groups (Tommy 12/12): Iscritti, then the Aggressors, then the other members (cadets).
  const pickGroups = (skip?: string): MPGroup[] => {
    const inEv = new Set(st.rows.map((r) => r.id));
    const rest = (d.squad ?? []).filter((u) => !inEv.has(u.id) && u.id !== skip);
    const item = (u: { id: string; name: string; modex: string | null }) => ({ v: u.id, t: `${u.name}${u.modex ? ` (${u.modex})` : ""}` });
    return [{ g: L.signed, items: st.rows.filter((r) => r.id !== skip).map((r) => ({ v: r.id, t: r.name })) }, { g: L.aggr, items: rest.filter((u) => u.lvl !== "cadet").map(item) }, { g: L.others, items: rest.filter((u) => u.lvl === "cadet").map(item) }].filter((g) => g.items.length);
  };
  const savePost = async (p: Post) => { setPost(p); await fetch("/api/zone/debrief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id, act: "post", post: p }) }); };
  // origin: for the Registro dei Tacview. checked: the "already on the site?" question was
  // already asked (Importa Tacview, before coming here).
  const upTac = async (f?: File, origin: TacOrigin = "post", checked = false): Promise<boolean> => {
    if (!f) return false;
    try {
      const text = await readAcmi(f);
      setMsg(dup.checking);
      const a = checked ? { go: true, sha: await tacSha(f) } : await dup.check(f, ev.id);
      if (!a.go) { setMsg(""); setTacStep(null); return false; }
      setMsg(L.tacUp); setTacStep(1);
      const pilots = tacviewPilots(text, true);
      // The file itself is not uploaded (Tommy, 17/12/2026: it used up Vercel's free traffic):
      // the site keeps only what it works out here, and the Tacview of record by name and size.
      // The file goes to the Tacview folder on Google Drive, from the button next to the drop zone.
      await savePost({ ...(post ?? { files: [], links: [] }), tacview: { id: newId("t"), name: f.name, path: "", size: f.size, vis: "all", src: "ftp", folder: "post" } });
      // A Tacview loaded again (overwrite): the names already matched by hand stay.
      setTacStep(2);
      const map = Object.fromEntries(pilots.map((p) => { const was = tm?.map[p.name]; if (was) return [p.name, was]; return [p.name, pickFor(p, suggest(p.name, users(), d.tacnames ?? []))]; }));
      const t: TacMap = tm ? { ...tm, pilots, map } : { pilots, map };
      setTm(t);
      await fetch("/api/zone/debrief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id, act: "tacmap", tacmap: t }) });
      // Statistics from the same file (Tommy 8/12): worked out here, only the summary is saved.
      setTacStep(3);
      await tacviewStats(ev.id, text, f.name, false, knownNames(t)).catch(() => false);
      await recordTac(ev.id, { sha: a.sha, name: f.name, size: f.size, ...tacFacts(text), origin });
      setStatsKey((k) => k + 1);
      setMsg(""); setTacStep(null);
      return true;
    } catch { setMsg(L.tacBad); setTacStep(null); return false; }
  };
  // Arrived from "Importa Tacview" (Pannello admin): the file chosen there is read now.
  const DX = DKS_TX[lang];
  const fromDks = async () => {
    if (!op.dks?.tacview) return;
    setDksTac("busy");
    try {
      const r = await fetch(`/api/zone/dks/tacview?event=${encodeURIComponent(ev.id)}`);
      if (!r.ok) throw new Error("http");
      await upTac(new File([await r.blob()], op.dks.tacview.name), "dks");
      setDksTac("");
    } catch { setDksTac("err"); }
  };
  // The editor (or an admin) opening the page after the mission: taken by itself, once.
  if (!dksRan.current && op.dks?.tacview && !post?.tacview && d.editor) { dksRan.current = true; setTimeout(() => { void fromDks(); }, 0); }
  if (!pendingRan.current) { pendingRan.current = true; const pf = peekPendingTacview(ev.id); if (pf) setTimeout(() => { void upTac(pf, "panel", true).then((ok) => { if (ok) clearPendingTacview(ev.id, pf); }); }, 0); }
  const upFiles = async (list: FileList | null) => {
    if (!list) return;
    const added: EvFile[] = [];
    for (const f of [...list]) { try { added.push({ id: newId("p"), name: f.name, path: await uploadFile(folder, f), size: f.size, vis: "all", src: "drive", folder: "post" }); } catch { setMsg(L.err); } }
    await savePost({ ...(post ?? { files: [], links: [] }), files: [...(post?.files ?? []), ...added] });
  };
  const fileUrl = (f: EvFile, inline = false) => `/api/events/${ev.id}/file?f=${encodeURIComponent(f.id)}${inline ? "&inline=1" : ""}`;
  // Pictures and PDFs open in the site's viewer (as in the mission files); the rest downloads.
  const viewable = (n: string) => /\.(png|jpe?g|webp|gif|pdf)$/i.test(n);
  // The name is not a link (Tommy, 17/12/2026): Apri for pictures and PDFs, Scarica for every file; both from Google Drive.
  const tile = (f: EvFile, icon = "📎") => <div key={f.id} className="ftile"><span className="fi">{/\.(png|jpe?g|webp|gif)$/i.test(f.name) ? "🖼" : icon}</span><span className="fn">{f.name}</span><span className="fact">{viewable(f.name) && <button type="button" className="btn s o" onClick={() => setView(f)}>{L.open}</button>}<a className="btn s o" href={fileUrl(f)}>{L.download}</a></span></div>;
  const people = st.rows.filter((r) => r.flight);
  // Bravo Zulu "A chi" (Tommy 17/12): with a Tacview, everyone matched in it (and marked present by hand);
  // without one, everyone signed up in a flight. The author is left out in the form.
  const bzPeople = tm ? [...presentIds].map((id) => ({ id, name: nameOf(id) })).sort((a, b) => a.name.localeCompare(b.name)) : people.map((r) => ({ id: r.id, name: r.name }));
  return (
    // Open by default and the only section framed in red: it is what matters once the mission is over (Tommy 19/12).
    <details className="foldh boxh after" id="debrief" open>
      <summary>{L.title}{(d.editor || st.rows.some((r) => r.id === me.id) || mayJoin(ev, me.level)) && <GuideButton topic="after" lang={lang} label={lang === "en" ? "Guide" : "Guida"} />}</summary>
      {mine.map((k) => { const f = flights.find((x) => x.key === k)?.f; return f && (
        <button type="button" key={k} className="debcall" data-guide="after/debrief" onClick={() => setForm(k)}><b>⚠ {L.must.replace("{f}", flightName(f))}</b><span>{L.mustD}</span></button>
      ); })}
      <div className="aftgrid" data-guide="after/post">
        <div className="aftbox">
          <p className="wlab">{L.tacview}</p>
          {post?.tacview ? <div className="ftile"><span className="fi">📈</span><span className="fn">{post.tacview.name}</span><small className="meta">{((post.tacview.size ?? 0) / 1e6).toFixed(1)} MB</small>{post.tacview.path && <span className="fact"><a className="btn s o" href={fileUrl(post.tacview)}>{L.download}</a></span>}</div> : <p className="meta">{L.noTac}</p>}
          {op.dks?.tacview && !post?.tacview && <p className="meta">{DX.tacD} <button type="button" className="btn s" disabled={dksTac === "busy"} onClick={() => void fromDks()}>{dksTac === "busy" ? DX.tacBusy : DX.tacGo}</button></p>}
          {dksTac === "err" && <p className="warn">{DX.tacBad}</p>}
          {d.editor && <TacDrop lang={lang} onPick={(f) => upTac(f)} />}
          {d.editor && <p className="meta">{L.tacDrive} <a className="btn s o" href={TACVIEW_FOLDER_URL} target="_blank" rel="noopener noreferrer">{L.tacDriveGo} ↗</a></p>}
          {msg && <p className="meta">{msg}</p>}
        </div>
        <div className="aftbox">
          <p className="wlab">{L.files}</p>
          <div className="ftiles">{post?.files.map((f) => tile(f))}
            {post?.links.map((l) => <a key={l.url} className="ftile" href={l.url} target="_blank" rel="noopener noreferrer"><span className="fi">🎬</span><span className="fn">{l.label ?? l.url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 40)}</span></a>)}</div>
          {d.editor && !isStaff(me.level) && <p className="meta">{L.filesDrive} <a className="btn s o" href={HANGAR_FOLDER_URL} target="_blank" rel="noopener noreferrer">{L.openDrive} ↗</a></p>}
          {d.editor && <div className="wrow">
            {isStaff(me.level) && <DropPick lang={lang} inline label={L.addFiles} multiple onFiles={(fs) => upFiles(fs)} />}
            <input className="aftlink" value={link} placeholder={L.addLink} onChange={(e) => setLink(e.target.value)} />
            <button type="button" className="btn s o" disabled={!/^https?:\/\//.test(link)} onClick={() => { savePost({ ...(post ?? { files: [], links: [] }), links: [...(post?.links ?? []), { url: link }] }); setLink(""); }}>+</button>
          </div>}
        </div>
        <DcsLoad event={ev.id} date={ev.date} lang={lang} editor={d.editor} tm={tm} users={users()} tacnames={d.tacnames ?? []} groups={() => pickGroups()} onDone={async (r) => {
          // The names the DCS file adds (pilots, crew, connected only) join the matching, with their member: attendance comes from there.
          const t: TacMap = tm ? { ...tm, pilots: [...tm.pilots], map: { ...tm.map }, crew: { ...tm.crew } } : { pilots: [], map: {} };
          for (const p of r.people) if (!t.pilots.some((x) => x.name === p.name)) { t.pilots.push({ name: p.name, aircraft: p.ac, coal: p.coal || undefined }); if (!t.map[p.name]) t.map[p.name] = r.ucids[p.ucid] ?? ""; }
          for (const [k, ids] of Object.entries(r.crew)) if (!t.crew?.[k]?.length) t.crew = { ...t.crew, [k]: ids };
          if (r.people.length || Object.keys(r.crew).length) await postTm(t);
          setStatsKey((k) => k + 1);
        }} />
      </div>
      <MissionShots ev={ev} lang={lang} />
      {d.editor && tm && tm.pilots.length > 0 && <details className="tacmatch foldh" data-guide="after/tacview" open={!conf}>
        <summary><span>{L.match}</span>{conf && <span className="tmok">✓ {L.confirmed.replace("{n}", String(conf.count))}</span>}</summary>
        <p className="meta">{L.matchD2}</p>
        {(() => {
          const row = (p: TacMap["pilots"][number]) => {
          const v = tm.map[p.name] ?? "", tag = v === AI ? null : tagOf(p.name);
          return <label key={p.name} className={v === AI && !p.doubt ? "isai" : ""}><span><b>{p.name}</b> <small className="meta">{p.aircraft}</small>{tag && <small className={`tmtag ${tag}`}>{L.why[tag]}</small>}</span>
            {v === AI && !p.doubt ? <button type="button" className="btn s o" onClick={() => postTm({ ...tm, map: { ...tm.map, [p.name]: "" } })}>{L.forget}</button>
              : <MemberPick value={v} onChange={(x) => setTm({ ...tm, map: { ...tm.map, [p.name]: x } })} none={L.nobody} search={L.search} label={p.name} groups={pickGroups()} extra={[{ v: AI, t: `🤖 ${p.doubt ? L.maybeAi : L.isAi}` }]} />}
            {v !== AI && seatOf(p.aircraft) && (() => {
              const seat = seatOf(p.aircraft)!, cur = tm.crew?.[p.name] ?? [];
              const set = (i: number, id: string) => { const c = [...cur]; c[i] = id; setTm({ ...tm, crew: { ...tm.crew, [p.name]: c.filter(Boolean) } }); };
              return Array.from({ length: Math.min(seat.max, cur.length + 1) }, (_, i) => <span key={i} className="tmcrew"><small className="meta">{lang === "en" ? seat.en : seat.it}{seat.max > 1 ? ` ${i + 1}` : ""}</small>
                <MemberPick value={cur[i] ?? ""} onChange={(x) => set(i, x)} none={L.noCrew} search={L.search} groups={pickGroups(v)} /></span>);
            })()}</label>;
          };
          // Players, names that only look like AI (the filter), names marked AI by hand (Tommy 11/12).
          const players = tm.pilots.filter((p) => tm.map[p.name] !== AI), maybe = tm.pilots.filter((p) => p.doubt && tm.map[p.name] === AI), marked = tm.pilots.filter((p) => !p.doubt && tm.map[p.name] === AI);
          // Dissocia (Tommy 12/12): every name (and back seat) given to one member, removed at once.
          const cnt = new Map<string, string[]>();
          for (const [n, id] of Object.entries(tm.map)) if (id && id !== AI) cnt.set(id, [...(cnt.get(id) ?? []), n]);
          for (const [n, ids] of Object.entries(tm.crew ?? {})) for (const id of ids) cnt.set(id, [...(cnt.get(id) ?? []), `${n} · ${seatOf(tm.pilots.find((p) => p.name === n)?.aircraft ?? "")?.[lang === "en" ? "en" : "it"] ?? ""}`]);
          const ranked = [...cnt.entries()].sort((a, b) => b[1].length - a[1].length || nameOf(a[0]).localeCompare(nameOf(b[0])));
          const who = cnt.has(dis) ? dis : ranked[0]?.[0] ?? "";
          const mine = cnt.get(who) ?? [];
          const nN = (k: number) => (k === 1 ? L.disN1 : L.disN.replace("{n}", String(k)));
          const unlink = (ai: boolean) => {
            const map = { ...tm.map };
            for (const [n, id] of Object.entries(map)) if (id === who) map[n] = ai ? AI : "";
            const crew = Object.fromEntries(Object.entries(tm.crew ?? {}).map(([n, ids]) => [n, ids.filter((x) => x !== who)]).filter(([, ids]) => (ids as string[]).length));
            setTm({ ...tm, map, crew }); setDis("");
          };
          return <>
            {ranked.length > 0 && <div className="tmdis">
              <p className="wlab">{L.disT}</p>
              <p className="meta">{L.disD}</p>
              <div className="wrow">
                <MemberPick value={who} onChange={(x) => x && setDis(x)} none={L.nobody} search={L.search} groups={[{ g: L.disT, items: ranked.map(([id, ns]) => ({ v: id, t: `${nameOf(id)} · ${nN(ns.length)}${ns.length >= 3 ? ` ${L.disMany}` : ""}` })) }]} />
                <button type="button" className="btn s" disabled={!mine.length} onClick={() => unlink(false)}>{L.disAll.replace("{n}", String(mine.length))}</button>
                <button type="button" className="btn s o" disabled={!Object.values(tm.map).includes(who)} onClick={() => unlink(true)}>{L.disAi}</button>
              </div>
              {mine.length > 0 && <><p className="meta">{L.disOf} <b>{nameOf(who)}</b>:</p><div className="tmdchips">{mine.map((n) => <span key={n} className="tag o">{n}</span>)}</div></>}
            </div>}
            <details className="tmmore fold" open><summary>{L.grpPlayers} <span className="fold-n">{players.length}</span></summary><div className="tmrows">{players.map(row)}</div></details>
            {maybe.length > 0 && <details className="tmmore fold"><summary>{L.grpMaybe} <span className="fold-n">{maybe.length}</span></summary><p className="meta">{L.grpMaybeD}</p><div className="tmrows">{maybe.map(row)}</div></details>}
            {marked.length > 0 && <details className="tmmore fold"><summary>{L.grpMarked} <span className="fold-n">{marked.length}</span></summary><div className="tmrows">{marked.map(row)}</div></details>}
          </>;
        })()}
        <div className="tmsum">
          <b>{L.nPresent.replace("{n}", String(presentIds.size))}</b>
          {absent.length > 0 && <p>{L.absentSigned} {absent.map((r) => <button type="button" key={r.id} className="abschip" onClick={() => setPick(r.id)}>{r.name}</button>)}</p>}
          {(tm.manual ?? []).length > 0 && <p>{L.byHand} {(tm.manual ?? []).map((id) => <span key={id} className="tag o">{nameOf(id)} <button type="button" className="x" onClick={() => setTm({ ...tm, manual: (tm.manual ?? []).filter((x) => x !== id) })}>×</button></span>)}</p>}
        </div>
        {d.att?.excel ? <><div className="tmconfirm">
          <button type="button" className="btn s o" onClick={() => postTm(tm)}>{L.save}</button>
          {conf && <button type="button" className="btn s o" onClick={async () => { if (!confirm(L.undoSure)) return; await fetch("/api/zone/debrief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id, act: "unconfirm" }) }); load(); }}>{L.undo}</button>}
        </div><p className="meta">{conf ? L.excelUndo : L.excelAtt}</p></> : d.att?.master ? <div className="tmconfirm">
          <label>{L.countAs} <select value={col ?? (d.att.col === "jatf" || ev.op?.kind === "jatf" ? "jatf" : "squadron")} onChange={(e) => setCol(e.target.value as "squadron" | "jatf")}><option value="squadron">{L.colSq}</option><option value="jatf">{L.colJatf}</option></select></label>
          <button type="button" className="btn s o" onClick={() => postTm(tm)}>{L.save}</button>
          <button type="button" className="btn s" disabled={!presentIds.size} onClick={() => postTm(tm, true)}>{(conf ? L.reconfirm : L.confirm).replace("{n}", String(presentIds.size))}</button>
          {conf && <button type="button" className="btn s o" onClick={async () => { if (!confirm(L.undoSure)) return; await fetch("/api/zone/debrief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id, act: "unconfirm" }) }); load(); }}>{L.undo}</button>}
        </div> : <><button type="button" className="btn s" onClick={() => postTm(tm)}>{L.save}</button><p className="meta">{L.notMaster}</p></>}
        {conf && <p className="meta">✓ {L.confirmed.replace("{n}", String(conf.count))} {L.confirmedD.replace("{by}", conf.by).replace("{at}", new Date(conf.at).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { dateStyle: "short", timeStyle: "short" }))}</p>}
        {amsg && <p className="meta">{amsg}</p>}
        {extra.length > 0 && <div className="tmextra"><p className="wlab sm">{L.extraT}</p>
          {extra.map((id) => <Fragment key={id}><label><span>{nameOf(id)} <small className="meta">{L.notSigned}{acOf(id).length ? ` · ${acOf(id).join(", ")}` : ""}</small></span>
            <select value={nf?.id === id ? "__new" : tm.flights?.[id] ?? ""} onChange={(e) => { if (e.target.value === "__new") { const ac = acOf(id); setNf({ id, aircraft: ac.length === 1 ? ac[0] : "", task: "", cs: "" }); } else { if (nf?.id === id) setNf(null); setFlight(id, e.target.value); } }}>
              <option value="">{L.putIn}</option>
              <optgroup label={L.evFlights}>{evFlights.map(({ key, f }) => <option key={key} value={key}>{flightName(f)} · {f.aircraft}</option>)}</optgroup>
              {made.length > 0 && <optgroup label={L.madeG}>{made.map(({ key, f }) => <option key={key} value={key}>{flightName(f)} · {f.aircraft} · {f.task}</option>)}</optgroup>}
              <option value="__new">{L.newFl}</option></select></label>
            {nf?.id === id && (() => { const ac = acOf(id); return <div className="tmnew">
              <span>{L.nfAc}</span><span>{ac.length > 1 || !ac.length ? <select value={nf.aircraft} onChange={(e) => setNf({ ...nf, aircraft: e.target.value })}><option value="">—</option>{(ac.length ? ac : [...new Set(tm.pilots.map((p) => p.aircraft).filter(Boolean))]).map((a) => <option key={a}>{a}</option>)}</select> : <b>{nf.aircraft}</b>}{ac.length > 0 && <small className="tmsrc">{L.fromTac}</small>}</span>
              <span>{L.nfTask}</span><span className={`tsel${!nf.task.trim() ? " need" : ""}`}><TaskPicker value={nf.task} onChange={(task) => setNf({ ...nf, task })} lang={lang} /></span>
              <span>{L.nfCs}</span><input value={nf.cs} placeholder={L.nfCsPh} maxLength={40} onChange={(e) => setNf({ ...nf, cs: e.target.value })} />
              <span /><span className="wrow"><button type="button" className="btn s" disabled={!nf.aircraft || !nf.task.trim()} title={!nf.aircraft || !nf.task.trim() ? L.nfNeed : undefined} onClick={makeFlight}>{L.nfMake}</button><button type="button" className="btn s o" onClick={() => setNf(null)}>{L.nfCancel}</button></span>
            </div>; })()}</Fragment>)}</div>}
      </details>}
      {pick && tm && (() => { const r = st.rows.find((x) => x.id === pick); return r && <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && setPick(null)}>
        <div className="opmodal-box pickbox">
          <p>{L.pickD.replace("{p}", r.name)}</p>
          <div className="pickl">{tm.pilots.filter((p) => tm.map[p.name] !== AI).map((p) => { const v = tm.map[p.name]; return <button type="button" key={p.name} className="pickrow" onClick={() => { setTm({ ...tm, map: { ...tm.map, [p.name]: r.id } }); setPick(null); }}><b>{p.name}</b> <small className="meta">{p.aircraft} · {v ? `${L.now} ${nameOf(v)}` : L.free}</small></button>; })}</div>
          <div className="wrow"><button type="button" className="btn s o" onClick={() => setPick(null)}>{L.cancel}</button><button type="button" className="btn s" onClick={() => { setTm({ ...tm, manual: [...new Set([...(tm.manual ?? []), r.id])] }); setPick(null); }}>{L.wasThere}</button></div>
        </div></div>; })()}
      <p className="wlab" data-guide="after/debrief">{L.flew}</p>
      <div className="flew" data-guide="after/debrief">
        {flights.map(({ key, f }) => {
          const pilots = people.filter((r) => r.flight === key);
          const more = extra.filter((id) => tm?.flights?.[id] === key);
          if (!pilots.length && !more.length) return null;
          const x = deb(key);
          return (
            <article key={key} className={`flewcard c-${f.coal}`}>
              <header><b>{flightName(f)}</b>{key.startsWith("m:") && <span className="madetag">{L.madeTag}</span>} <span className="meta">{f.aircraft} · {f.task}</span></header>
              <ul>{pilots.sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0)).map((r) => <li key={r.id} className={present(r.id) ? "" : "abs"}>{!present(r.id) && d.editor && tm ? <button type="button" className="linkish" onClick={() => setPick(r.id)}>{r.name}</button> : r.name} <small>{present(r.id) ? (tm?.manual?.includes(r.id) && !Object.values(tm.map).includes(r.id) ? L.handTag : L.present) : L.absent}</small></li>)}
                {more.map((id) => <li key={id} className="extra">{nameOf(id)} <small>{L.extraTag}</small></li>)}</ul>
              {op.debrief && !key.startsWith("m:") && (x
                ? <button type="button" className="debstate ok" onClick={() => setReadOne(x)}>{L.done} <small>{L.by} {x.byName} · {L.read}</small></button>
                : <button type="button" className="debstate no" disabled={!pilots.some((p) => p.id === me.id)} onClick={() => setForm(key)}>{L.missing}</button>)}
            </article>
          );
        })}
      </div>
      {d.bz.length > 0 && <>
        <p className="wlab">{L.bz}</p>
        <ul className="bzlist">{d.bz.map((b) => <li key={b.id} className={b.kind}><b>{b.kind === "pos" ? "👍" : "👎"} {b.toName}</b>{b.reason && <> · {b.reason}</>}{b.byName && <small className="meta"> · {L.from} {b.byName}</small>}</li>)}</ul>
      </>}
      {d.editor && d.feedback.length > 0 && <>
        <p className="wlab">{L.votes}</p>
        <ul className="bzlist">{d.feedback.map((f) => <li key={f.id}><b>{f.vote}/10</b> · {f.label}{f.comment && <> · {f.comment}</>} <small className="meta">· {L.from} {f.byName}</small></li>)}</ul>
      </>}
      <MissionStats key={statsKey} event={ev.id} lang={lang} tm={tm} names={nameOf} ours={(id) => !!d.squad?.some((u) => u.id === id)} readAcmi={readAcmi} onText={morePilots} />
      <div className="gsec" data-guide="after/intel">
      <p className="wlab" id="intel">{L.intel}</p>
      {TV && d.intel.some((x) => x.lat != null) && <IntelMap theatre={TV} points={d.intel.filter((x) => x.lat != null && x.lon != null).map((x) => ({ id: x.id, lat: x.lat!, lon: x.lon!, label: x.what, color: intelColor(x), approx: x.approx, state: x.state }))} selected={sel} onSelect={setSel} fmt={fmtV} lang={lang} />}
      {!d.intel.length && <p className="meta">{L.noIntel}</p>}
      <ul className="dayintel">{d.intel.map((x) => <li key={x.id} className={`st-${x.state}${sel === x.id ? " sel" : ""}`} onClick={() => setSel(x.id)}>
        <span className="dot" style={{ background: intelColor(x) }} /><b>{x.what}</b> <span className="tag o">{x.type}</span> <span className={`ist ${x.state}`}>{L.state[x.state]}</span>
        {x.desc && <small className="meta"> · {x.desc}</small>}{x.lat != null && x.lon != null && <small className="meta"> · {formatCoord({ lat: x.lat, lon: x.lon }, fmtV)}</small>}<small className="meta"> · {L.from} {x.byName}{x.source === "editor" ? " (editor)" : ""}</small>
        {x.photos.length > 0 && <span className="wrow">{x.photos.map((p) => tile(p, "🖼"))}</span>}</li>)}</ul>
      {op.campaign && <p><a className="btn s o" href={`/${lang}/operazioni/intel/${encodeURIComponent(op.campaign.name)}`}>{L.intelAll} →</a></p>}
      </div>
      {form && <DebriefForm L={L} lang={lang} ev={ev} flightKey={form} flight={flights.find((x) => x.key === form)!.f} people={bzPeople.filter((r) => r.id !== me.id)} tac={!!post?.tacview || !d.editor} folder={folder} onClose={() => setForm(null)} onDone={() => { setForm(null); load(); }} onTac={upTac} />}
      {dup.dialog}
      {tacStep !== null && <div className="opmodal" role="dialog" aria-modal aria-label={L.tacUp}>
        <div className="opmodal-box tacload">
          <div className="tltxt">
          <h3 className="disp">{L.tacUp}</h3>
          <ol>{L.tacSteps.map((t, i) => <li key={i} className={i < tacStep ? "done" : i === tacStep ? "now" : ""}><span aria-hidden>{i < tacStep ? "✓" : i === tacStep ? <i className="spin" /> : "·"}</span>{t}</li>)}</ol>
          <p className="meta">{L.tacWait}</p>
          </div>
          {/* Tommy 11/12 (option D): the 527th patch with a red loading ring around it */}
          <div className="tlart" aria-hidden><img src="/img/patch_emb-s.webp" alt="" /><i /></div>
        </div>
      </div>}
      {readOne && <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && setReadOne(null)}>
        <div className="opmodal-box wide debread">
          <h3>{L.form} · {readOne.label}</h3>
          <p className="meta">{readOne.aircraft} · {readOne.task}{readOne.taskOrig && <span className="chg"> ({L.taskEv}: {readOne.taskOrig})</span>}{op.campaign ? ` · Day ${op.campaign.day}` : ""} · {L.by} {readOne.byName}</p>
          <p><span className={`outc ${readOne.outcome}`}>{L.outcomes[readOne.outcome]}</span> {readOne.outcomeNote}</p>
          <p className="meta">{L.aa} {readOne.stats.aa} · {L.ag} {readOne.stats.ag} · {L.losses} {readOne.stats.losses} · {L.ej} {readOne.stats.ejections}</p>
          <p className="wlab">{L.recon.replace(/ \(.*\)/, "")}</p><p className="pre">{readOne.recon}</p>
          {readOne.points.length > 0 && <table className="kp"><thead><tr><th>{L.effect}</th><th>{L.cause}</th><th>{L.fix}</th></tr></thead><tbody>{readOne.points.map((p, i) => <tr key={i}><td>{p.effect}</td><td>{p.cause}</td><td>{p.fix}</td></tr>)}</tbody></table>}
          {readOne.files.length > 0 && <><p className="wlab">{L.debFiles}</p><div className="ftiles">{readOne.files.map((f) => tile(f))}</div></>}
          <div className="wrow">{(readOne.owner === me.id || d.editor) && <button type="button" className="btn s danger" onClick={() => setDelAsk(true)}>{L.del}</button>}<button type="button" className="btn s o" onClick={() => setReadOne(null)}>{L.cancel}</button></div>
        </div>
      </div>}
      {readOne && delAsk && <div className="opmodal" role="alertdialog" aria-modal onClick={(e) => e.target === e.currentTarget && !delBusy && setDelAsk(false)}>
        <div className="opmodal-box">
          <h3>{L.delSure.replace("{f}", readOne.label)}</h3>
          <p className="meta">{L.delD}</p>
          <div className="wrow"><button type="button" className="btn s o" disabled={delBusy} onClick={() => setDelAsk(false)}>{L.cancel}</button><button type="button" className="btn s danger" disabled={delBusy} onClick={async () => {
            setDelBusy(true);
            const r = await fetch("/api/zone/debrief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: ev.id, act: "delete-debrief", id: readOne.id }) }).catch(() => null);
            setDelBusy(false); setDelAsk(false);
            if (r?.ok) { setReadOne(null); load(); } else setMsg(L.err);
          }}>{delBusy ? L.deleting : L.delYes}</button></div>
        </div>
      </div>}
      {view && <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && setView(null)}>
        <div className="opmodal-box wide viewer">
          <div className="vh"><b>{view.name}</b><span className="wrow"><a className="btn s o" href={fileUrl(view, true)} target="_blank" rel="noopener noreferrer">{L.newTab} ↗</a><a className="btn s o" href={fileUrl(view)}>{L.download}</a><button type="button" className="x" onClick={() => setView(null)} aria-label={L.close}>×</button></span></div>
          {/\.pdf$/i.test(view.name) ? <iframe src={fileUrl(view, true)} title={view.name} /> : <img src={fileUrl(view, true)} alt={view.name} />}
        </div>
      </div>}
    </details>
  );
}

type IntelDraft = { id: string; type: string; what: string; desc: string; pos: LatLon | null; approx: boolean; side: "e" | "a"; color: string; alt: string; state: Intel["state"]; photos: EvFile[] };
function DebriefForm({ L, lang, ev, flightKey, flight, people, tac, folder, onClose, onDone, onTac }: { L: L; lang: Lang; ev: SquadEvent; flightKey: string; flight: { name: string; number: number; aircraft: string; task: string; coal: "blue" | "red"; objective?: string }; people: { id: string; name: string }[]; tac: boolean; folder: string; onClose: () => void; onDone: () => void; onTac: (f?: File) => void }) {
  const op = ev.op!;
  const [outcome, setOutcome] = useState<Outcome>("success");
  const [task, setTask] = useState(flight.task ?? "");
  const [note, setNote] = useState("");
  const [stats, setStats] = useState({ aa: 0, ag: 0, losses: 0, ejections: 0 });
  const [recon, setRecon] = useState("");
  const [points, setPoints] = useState<KeyPoint[]>([]);
  const [vote, setVote] = useState(0);
  const [comment, setComment] = useState("");
  const [needComment, setNeedComment] = useState(false);
  const [bz, setBz] = useState<{ to: string; kind: "pos" | "neg"; reason: string }[]>([]);
  const [intel, setIntel] = useState<IntelDraft[]>([]);
  const [onMap, setOnMap] = useState<{ id: string; at: [number, number] | null } | null>(null);
  const [fmt] = useCoordFormat();
  const T = theatreOf(ev.theatre);
  const [files, setFiles] = useState<EvFile[]>([]);
  // Uploads through the site: officers and warrants only (Tommy, 17/12/2026); the others use the Hangar on Google Drive.
  const me = useMe();
  const staff = !!me && isStaff(me.level);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const up = async (list: FileList | null, sub: string, then: (f: EvFile[]) => void) => {
    if (!list) return;
    const out: EvFile[] = [];
    for (const f of [...list]) { try { out.push({ id: newId("d"), name: f.name, path: await uploadFile(`${folder}/${sub}`, f), size: f.size, vis: "all", src: "drive", folder: "debrief" }); } catch { setErr(L.err); } }
    then(out);
  };
  const send = async () => {
    if (!task.trim()) { document.getElementById("debtask")?.scrollIntoView({ behavior: "smooth", block: "center" }); return setErr(L.taskMissing); }
    if (!recon.trim()) return setErr(L.reconMissing);
    if (!vote) return setErr(L.voteMissing);
    setBusy(true); setErr("");
    const r = await fetch("/api/zone/debrief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      event: ev.id, act: "debrief", flight: flightKey,
      data: { task: task.trim(), outcome, outcomeNote: note, stats, recon, points, files },
      feedback: { vote, comment },
      bz: bz.filter((b) => b.to).map((b) => ({ ...b, toName: people.find((p) => p.id === b.to)?.name })),
      intel: intel.filter((x) => x.what).map((x) => ({ type: x.type, what: x.what, desc: x.desc, lat: x.pos?.lat, lon: x.pos?.lon, approx: !!x.pos && x.approx, side: x.side, color: x.color, alt: x.alt, state: x.state, coal: flight.coal, photos: x.photos })),
    }) }).catch(() => null);
    setBusy(false);
    const j = await r?.json().catch(() => null);
    if (r?.ok) return onDone();
    if (j?.error === "comment") return setNeedComment(true);   // the comment is asked only now, never announced
    setErr(j?.error === "recon" ? L.reconMissing : j?.error === "vote" ? L.voteMissing : L.err);
  };
  const setI = (id: string, p: Partial<IntelDraft>) => setIntel(intel.map((x) => (x.id === id ? { ...x, ...p } : x)));
  return (
    <div className="opmodal" role="dialog" aria-modal>
      <div className="opmodal-box wide debform" data-guide="after/debrief">
        <div className="debhead"><h3>{L.form} · {flightName(flight)}<GuideButton topic="after" section="debrief" lang={lang} label={lang === "en" ? "Guide" : "Guida"} /></h3><p className="meta">{flight.aircraft}{task ? ` · ${task}` : ""}{op.campaign ? ` · Day ${op.campaign.day}` : ""}</p>{flight.objective && <p className="meta">{L.objective}: {flight.objective}</p>}</div>
        <section id="debtask"><p className="wlab">{L.s0}{!flight.task && <span className="req"> {L.taskNeed}</span>}</p>
          <div className={`tsel${!task.trim() ? " need" : ""}`}><TaskPicker value={task} onChange={setTask} lang={lang} />
            <p className="meta">{!flight.task ? L.taskHint : task === flight.task ? L.taskFrom : <><span className="chg">{L.taskChanged.replace("{t}", flight.task)}</span> <button type="button" className="lnk" onClick={() => setTask(flight.task)}>{L.taskReset}</button></>}</p></div></section>
        <section><p className="wlab">{L.s1}</p>
          <div className="wrow">{(["success", "partial", "fail"] as Outcome[]).map((o) => <button type="button" key={o} className={`chip outc ${o}${outcome === o ? " on" : ""}`} onClick={() => setOutcome(o)}>{L.outcomes[o]}</button>)}</div>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={taskText(task, lang)} /></section>
        <section><p className="wlab">{L.s2}</p><p className="meta">{tac ? L.s2tac : L.s2man}</p>
          <div className="opgrid c4">{(["aa", "ag", "losses", "ejections"] as const).map((k) => <label key={k}>{{ aa: L.aa, ag: L.ag, losses: L.losses, ejections: L.ej }[k]}<input type="number" min={0} value={stats[k]} onChange={(e) => setStats({ ...stats, [k]: Math.max(0, +e.target.value || 0) })} /></label>)}</div>
          {!tac && <TacDrop lang={lang} onPick={(f) => onTac(f)} />}</section>
        <section><p className="wlab">{L.s3}</p>
          <label>{L.recon}<textarea rows={6} value={recon} placeholder={L.reconHint} onChange={(e) => setRecon(e.target.value)} /></label>
          <p className="wlab sm">{L.points}</p>
          {points.length > 0 && <div className="kprow head"><span>{L.effect}</span><span>{L.cause}</span><span>{L.fix}</span><span /></div>}
          {points.map((p, i) => <div className="kprow" key={i}>{(["effect", "cause", "fix"] as const).map((k) => <input key={k} value={p[k]} onChange={(e) => setPoints(points.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} />)}<button type="button" className="x" onClick={() => setPoints(points.filter((_, j) => j !== i))}>×</button></div>)}
          <button type="button" className="btn s o" onClick={() => setPoints([...points, { effect: "", cause: "", fix: "" }])}>+ {L.addPoint}</button></section>
        <section><p className="wlab">{L.s4}</p>
          <div className="votes">{Array.from({ length: 10 }, (_, i) => <button type="button" key={i} className={vote === i + 1 ? "on" : ""} onClick={() => setVote(i + 1)}>{i + 1}</button>)}</div>
          <textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} aria-label={L.comment} />
          {needComment && vote <= 7 && <p className="warn">{L.commentNeed}</p>}</section>
        <section><p className="wlab">{L.s5}</p>
          {bz.map((b, i) => <div className="bzrow" key={i}>
            <span className="wrow">{(["pos", "neg"] as const).map((k) => <button type="button" key={k} className={`chip ${b.kind === k ? "on" : ""}`} onClick={() => setBz(bz.map((x, j) => (j === i ? { ...x, kind: k } : x)))}>{k === "pos" ? `👍 ${L.pos}` : `👎 ${L.neg}`}</button>)}</span>
            <select value={b.to} onChange={(e) => setBz(bz.map((x, j) => (j === i ? { ...x, to: e.target.value } : x)))} aria-label={L.who}><option value="">{L.who}…</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            <input value={b.reason} placeholder={L.reason} onChange={(e) => setBz(bz.map((x, j) => (j === i ? { ...x, reason: e.target.value } : x)))} />
            <button type="button" className="x" onClick={() => setBz(bz.filter((_, j) => j !== i))}>×</button></div>)}
          <button type="button" className="btn s o" onClick={() => setBz([...bz, { to: "", kind: "pos", reason: "" }])}>+ {L.addBz}</button></section>
        <section><p className="wlab">{L.s6}</p><p className="meta">{L.intelD}</p>
          {intel.map((x) => <div className="intelrow" key={x.id}>
            <div className="opgrid c3">
              <label>{L.type}<select value={x.type} onChange={(e) => setI(x.id, { type: e.target.value })}>{INTEL_TYPES.map((t) => <option key={t} value={t}>{lang === "en" ? INTEL_TYPES_EN[t] ?? t : t}</option>)}</select></label>
              <label>{L.what}<input value={x.what} placeholder="SA-11 Buk" onChange={(e) => setI(x.id, { what: e.target.value })} /></label>
              <label>{L.alt}<input type="number" value={x.alt} onChange={(e) => setI(x.id, { alt: e.target.value })} /></label>
            </div>
            <label>{L.desc}<input value={x.desc} onChange={(e) => setI(x.id, { desc: e.target.value })} /></label>
            <div className="wrow"><span className="wlab sm">{L.side}</span>{(["e", "a"] as const).map((k) => <button type="button" key={k} className={`chip ${x.side === k ? "on" : ""}`} onClick={() => setI(x.id, { side: k, color: INTEL_PALETTE[k][0][0] })}>{k === "e" ? L.enemy : L.friendly}</button>)}
              <span className="swatches" role="radiogroup" aria-label={L.color}>{INTEL_PALETTE[x.side].map(([c, it, en]) => <button type="button" key={c} role="radio" aria-checked={x.color === c} title={lang === "en" ? en : it} className={x.color === c ? "on" : ""} style={{ background: c }} onClick={() => setI(x.id, { color: c })} />)}
                <label className={`swfree${INTEL_PALETTE[x.side].some(([c]) => c === x.color) ? "" : " on"}`} title={L.otherColor}><input type="color" value={x.color} onChange={(e) => setI(x.id, { color: e.target.value })} aria-label={L.otherColor} /></label></span></div>
            {x.approx && x.pos ? <p className="approxpos"><span>{L.approxPos}: {formatCoord(x.pos, fmt)}</span>{T && <button type="button" className="btn s o" onClick={() => setOnMap({ id: x.id, at: [x.pos!.lat, x.pos!.lon] })}>{L.moveMap}</button>}<button type="button" className="x" onClick={() => setI(x.id, { pos: null, approx: false })}>×</button></p>
              : <label>{L.coords}<CoordInput value={x.pos} lang={lang} onChange={(pos) => setI(x.id, { pos, approx: false })} /></label>}
            {T && !x.pos && <button type="button" className="btn s o" onClick={() => setOnMap({ id: x.id, at: null })}>◇ {L.onMap}</button>}
            <div className="wrow">{(["active", "unconfirmed", "destroyed"] as const).map((k) => <button type="button" key={k} className={`chip ${x.state === k ? "on" : ""}`} onClick={() => setI(x.id, { state: k })}>{L.state[k]}</button>)}
              {staff && <DropPick lang={lang} inline accept="image/*" multiple label={<>{L.photos}{x.photos.length ? ` (${x.photos.length})` : ""}</>} onFiles={(fs) => up(fs, SUBFOLDER.intel, (f) => setI(x.id, { photos: [...x.photos, ...f] }))} />}
              <button type="button" className="x" onClick={() => setIntel(intel.filter((y) => y.id !== x.id))}>×</button></div>
          </div>)}
          <button type="button" className="btn s o" onClick={() => setIntel([...intel, { id: newId("i"), type: "SAM", what: "", desc: "", pos: null, approx: false, side: "e", color: INTEL_PALETTE.e[0][0], alt: "", state: "active", photos: [] }])}>+ {L.addIntel}</button></section>
        <section><p className="wlab">{L.s7}</p>
          <ul className="opfiles">{files.map((f) => <li key={f.id} className="opfile"><span className="nm">{f.name}</span><button type="button" className="x" onClick={() => setFiles(files.filter((x) => x.id !== f.id))}>×</button></li>)}</ul>
          {staff ? <DropPick lang={lang} label={L.addFiles} multiple onFiles={(fs) => up(fs, SUBFOLDER.debrief, (f) => setFiles([...files, ...f]))} />
            : <p className="meta">{L.filesDrive} <a className="btn s o" href={HANGAR_FOLDER_URL} target="_blank" rel="noopener noreferrer">{L.openDrive} ↗</a></p>}</section>
        <MissionShots ev={ev} lang={lang} aircraft={flight.aircraft} inForm num={9} />
        {err && <p className="warn">{err}</p>}
        <div className="wrow"><button type="button" className="btn s o" onClick={onClose}>{L.cancel}</button><button type="button" className="btn s" disabled={busy} onClick={send}>{busy ? L.sending : L.send}</button></div>
      </div>
      {onMap && T && (() => { const x = intel.find((y) => y.id === onMap.id); return x && <div className="opmodal" role="dialog" aria-modal onClick={(e) => { if (e.target === e.currentTarget) setOnMap(null); }}>
        <div className="opmodal-box wide mappick">
          <p className="wlab">{x.what || L.s6}</p><p className="meta">{L.mapHint}</p>
          <IntelMap theatre={T} points={[]} pickAt={onMap.at} onPick={(lat, lon) => setOnMap({ ...onMap, at: [lat, lon] })} fmt={fmt} lang={lang} />
          <div className="wrow"><button type="button" className="btn s o" onClick={() => setOnMap(null)}>{L.cancel}</button><button type="button" className="btn s" disabled={!onMap.at} onClick={() => { setI(x.id, { pos: { lat: onMap.at![0], lon: onMap.at![1] }, approx: true }); setOnMap(null); }}>{L.useHere}</button></div>
        </div></div>; })()}
    </div>
  );
}
