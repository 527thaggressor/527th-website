// Operazioni v2 (design decided with Tommy on 6/12/2026): the event model the
// wizard writes and the pages read, plus the rules that don't need the database
// (seats, file visibility, when an event is over, what an edit notifies).
import type { Lang } from "./i18n.ts";

export type Coal = "blue" | "red";
export type Kind = "training" | "operation" | "campaign" | "meeting" | "impromptu" | "free" | "jatf";
export type MissionKind = "PvE" | "PvP" | "PvPvE" | "Training";
export type Era = "ww2" | "ecw" | "lcw" | "modern";
export type Wx = "clear" | "cloudy" | "rain" | "snow" | "fog" | "dust";

/** A flight the editor builds (fixed seats). */
export type OpFlight = { id: string; coal: Coal; aircraft: string; name: string; number: number; size: number; task: string; objective?: string; for?: string;
  /** Package (Tommy 16/12): the pack it belongs to, the secondary task, the manual flight digits of the squawk ("05" = P05N). */
  pack?: string; task2?: string; sq?: string };
/** A package (Tommy 16/12): flights grouped under one Mission Commander (n°1 of the `mc` flight) and one squawk digit.
 *  `p`: the first squawk digit chosen by hand (0-7); none = automatic. */
export type Pack = { id: string; coal: Coal; name: string; mc?: string; p?: number };
// for (Tommy 8/12): who the seats are kept for: "527" the squadron, a group's role id, none = everyone invited (lib/allies.ts).
/** Dynamic flights of one coalition: up to `max` flights (null = no limit), `perFlight` aircraft each, from the allowed list. */
export type DynRule = { coal: Coal; max: number | null; perFlight: number; aircraft: string[]; for?: string; pack?: string };
// pack (Tommy 16/12): dynamic flights may live inside a package; one rule per coalition and package.
/** A flight opened by a pilot in a dynamic event (stored with the sign-ups). */
export type OpenFlight = OpFlight & { by: string };
/** Support role (Commander, AWACS, ATC, JTAC, Istruttore…). */
export type Support = { id: string; coal: Coal; role: string; callsign: string; number?: number; station: string; for?: string;
  /** Tommy 16/12: package it works with (not for ATC and Commander), a note, the person assigned by hand (Discord id + name).
   *  `station` is the "Posizione": required for ATC (Ground, Tower, Approach, Radar or typed), optional for the others. */
  pack?: string; note?: string; who?: string; whoName?: string };
/** A file of the event: briefing slots first, then the rest; who can open it before the end. */
export type Vis = "all" | Coal;
export type Slot = "brief" | "brief-blue" | "brief-red";
export type EvFile = { id: string; name: string; vis: Vis; slot?: Slot; src: "ftp" | "drive" | "db"; path: string; size?: number; folder?: "file" | "debrief" | "post" | "intel"; by?: string; at?: string };
export type Mod = { name: string; info?: string };
export type Change = { at: string; by: string; text: string; kinds: Notice[] };
export type Notice = "brief" | "brief-blue" | "brief-red" | "time" | "flight" | "cancel";

/** Meeting (Riunione): place, who's welcome, agenda. */
export type Place = { kind: "discord" | "dinner" | "link"; channel?: string; address?: string; maps?: string; url?: string };
export type AgendaItem = { id: string; text: string; by?: string; min?: number; state?: "ok" | "proposed" | "rejected"; at?: string };
export type Meeting = { place: Place; presence: "free" | "important" | "mandatory"; agenda: AgendaItem[]; proposals: boolean };

/** The extra fields of an event made with the v2 wizard (kept in events.data with the rest). */
export type OpData = {
  v: 2;
  kind: Kind;
  missionKind?: MissionKind;
  era?: Era;
  coals: Coal[];                 // ["blue"] or ["blue","red"]
  campaign?: { name: string; day: number };
  hours?: number | null;         // duration; null = not given (files open 6 h after the start)
  inTime?: string; wx?: Wx[];
  fixed: OpFlight[];
  dyn: DynRule[];
  packs?: Pack[];                // packages (Tommy 16/12); none = flights listed as fixed / dynamic
  support: Support[];
  files: EvFile[];
  mods: Mod[];
  holdMin: number;               // how long a freed seat is held for the first reserve
  debrief: boolean;
  publishAt?: string;            // scheduled publication
  changes: Change[];
  meeting?: Meeting;
  imported?: string;             // id of the event it was imported from
  editor?: string;               // Discord id of who made it (ratings, cancel notice)
  channels?: string[];           // Discord channels of the announcement; none = the default ones (Tommy 7/12)
  thread?: boolean;              // open a Discord thread under each announcement (Tommy 7/12)
  tag?: string[];                // Discord roles tagged in the announcement, 527th server only (Tommy 19/12)
  seeAll?: SeeAll;               // PvP: who sees both coalitions' briefings and files besides the editor (Tommy 7/12)
  /** Intel map of the event (Tommy 8/12): never in the pages, served apart by /api/zone/intel-map for each viewer's coalition. */
  map?: import("./intel-map.ts").OpMap;
  collab?: string[];             // collaborators (Discord ids): edit the event like the editor (Tommy 8/12)
  joint?: boolean;               // organised together with the invited allied groups (Tommy 8/12)
  /** "Evento da DKS" (Tommy 8/12): the op on the planner it comes from; flights, seats and answers follow it. */
  dks?: PlannerLink;
  /** "Posto da scegliere" (Tommy 11/12): deadline and DM reminders for who says "Ci sono" without a seat (lib/seat-nudge.ts). */
  seatBy?: import("./seat-nudge.ts").SeatBy;
  /** JATF operation imported from a Tacview (Tommy 12/12): the event's page on the JATF site, optional. */
  jatfUrl?: string;
  /** PvP (Tommy 15/12): "Visibilità dei voli" = only your own coalition's flights and roles, after picking it. */
  ownSide?: boolean;
  /** PvP: when the other coalition's files, flights and roles open to everyone, and whether that opens the whole campaign. */
  unlock?: { when: "campaign" | "mission" | "date" | "never"; at?: string; scope?: "mission" | "campaign" };
  /** PvP campaign: the coalition picked on the first day holds for the whole campaign. */
  coalLock?: boolean;
  /** "Chiudi la campagna" (Tommy 15/12): when the campaign was closed (written on every day of it). */
  campaignClosed?: string;
};
/** An event made from a planner op (DKS). Date, duration, map, flights, seats and answers are the planner's,
 *  re-read every 10 minutes by the sync (lib/planner-events.ts); the rest is the site's. */
export type PlannerLink = {
  planner: string; id: string;
  /** Where to take a seat (the board) and the published kneeboard. */
  link: string; view?: string;
  server?: string; from?: string; squadron?: string; repeat?: string; image?: string;
  /** Last read, and the op no longer on the planner (still upcoming but gone). */
  synced?: string; gone?: boolean;
  /** Editor's choices: planner cover, our announcement where the planner's bot doesn't post, DM reminders, DM "seat still to take". */
  cover: boolean; announce: boolean; remind: boolean; nudge: boolean;
  /** Who answered on the planner at the last read (Discord id, or "dks:<name>" when not matched), who has a place there. */
  answers?: string[]; seated?: string[];
  /** Already sent the DM "seat still to take". */
  nudged?: string[];
  /** Channels where the planner's bot already announces: our bot skips them. */
  botChannels?: string[];
  /** The original Tacview of the flown op. */
  tacview?: { url: string; name: string; mission: string };
};
/** A sign-up that came from the planner without a Discord match. */
export const plannerOnly = (id: string) => id.startsWith("dks:");
/** May edit the event: the editor, a collaborator, officers and warrants. */
export const mayEdit = (op: Pick<OpData, "editor" | "collab"> | undefined, who: { id: string; level: string }) =>
  ["officer", "warrant"].includes(who.level) || (!!op && (op.editor === who.id || !!op.collab?.includes(who.id)));
/** "Vede tutto" (Tommy 7/12): in PvP only the editor sees both sides; the editor can add officers and
 *  warrants as a group, Discord roles and single people (e.g. a commander or GCI). Shown only to the editor. */
export type SeeAll = { staff?: boolean; roles?: string[]; users?: string[] };

export const SITUATION_ROOM = "996848559490089051";
export const KIND_COLORS: Record<Kind | "jatf" | "allies", string> = { campaign: "#ec1b30", operation: "#f28a1c", training: "#f3b223", meeting: "#a77bf3", impromptu: "#2bb3a3", free: "#8a8d96", jatf: "#3a6fd8", allies: "#3fbf6a" };
export const COAL_COLORS: Record<Coal, string> = { blue: "#4f8dff", red: "#ff5a64" };
export const WX: Wx[] = ["clear", "cloudy", "rain", "snow", "fog", "dust"];

/** Mission tasks: from the OMs (527th §2.7.1/§2.8.2, JATF A/A and A/G), then the ones added on 6/12. Each with a short description for the menu. */
export type Task = { id: string; group: "aa" | "ag" | "sup" | "other"; it: string; en: string };
export const TASKS: Task[] = [
  { id: "BARCAP", group: "aa", it: "Combat air patrol: pattuglia che fa da barriera tra una zona e gli aerei ostili.", en: "Combat air patrol: a barrier between an area and hostile aircraft." },
  { id: "DCA", group: "aa", it: "Defensive counter air: come la CAP, ma difende risorse alleate alle spalle in una zona assegnata.", en: "Defensive counter air: like CAP, defending friendly assets behind you in an assigned area." },
  { id: "HAVCAP", group: "aa", it: "High value CAP: il successo dipende dalla sopravvivenza della risorsa protetta (AWACS, tanker…).", en: "High value CAP: success depends on the protected asset (AWACS, tanker…) surviving." },
  { id: "TARCAP", group: "aa", it: "Target CAP: difende una zona mentre altri voli la attaccano.", en: "Target CAP: protects an area while other flights strike it." },
  { id: "RESCAP", group: "aa", it: "Rescue CAP: protegge un velivolo di soccorso mentre lavora.", en: "Rescue CAP: protects a rescue aircraft while it works." },
  { id: "AMBUSHCAP", group: "aa", it: "CAP nascosta, di solito bassa dietro le montagne, per sorprendere il nemico.", en: "Hidden CAP, usually low behind terrain, to surprise the enemy." },
  { id: "SWEEP", group: "aa", it: "CAP aggressiva: abbattere più aerei nemici possibile senza perdite.", en: "Aggressive CAP: shoot down as many enemy aircraft as possible without losses." },
  { id: "INTERCEPT", group: "aa", it: "Intercettare e distruggere un velivolo nemico (anche farlo rinunciare è un successo).", en: "Intercept and destroy an enemy aircraft (making it turn back also counts)." },
  { id: "ESCORT", group: "aa", it: "Scorta a un pacchetto: restare vicini e abbattere chi lo attacca, senza inseguire.", en: "Escort a package: stay close and kill whoever attacks it, no chasing." },
  { id: "SEAD", group: "ag", it: "Soppressione delle difese aeree nemiche per aprire la strada ad altri voli (Wild Weasel).", en: "Suppression of enemy air defences to open the way for other flights (Wild Weasel)." },
  { id: "DEAD", group: "ag", it: "Distruzione completa dei siti di difesa aerea nemici.", en: "Destruction of enemy air defence sites." },
  { id: "STRIKE", group: "ag", it: "Attacco al suolo generico.", en: "Generic ground attack." },
  { id: "BAI", group: "ag", it: "Battlefield air interdiction: colpire forze di terra oltre la prima linea, non a contatto con gli alleati.", en: "Battlefield air interdiction: ground forces beyond the front line, not in contact with friendlies." },
  { id: "CAS", group: "ag", it: "Close air support: supporto diretto alle truppe vicino al fronte, con il JTAC.", en: "Close air support: direct support to troops near the front, with a JTAC." },
  { id: "OCA", group: "ag", it: "Offensive counter air: attacco ad aeroporti, edifici e aerei a terra.", en: "Offensive counter air: airfields, their buildings and aircraft on the ground." },
  { id: "TASMO", group: "ag", it: "Supporto aereo tattico a operazioni navali: attacco a forze navali nemiche.", en: "Tactical air support for maritime operations: attacking enemy naval forces." },
  { id: "RECON", group: "ag", it: "Ricognizione: raccogliere informazioni su forze e posizioni nemiche (pod, foto).", en: "Reconnaissance: gather information on enemy forces and positions (pods, photos)." },
  { id: "SCAR", group: "ag", it: "Strike coordination and reconnaissance: cercare e assegnare bersagli in una zona.", en: "Strike coordination and reconnaissance: find and hand out targets in an area." },
  { id: "Runway attack", group: "ag", it: "Rendere inutilizzabili le piste di un aeroporto.", en: "Make an airfield's runways unusable." },
  { id: "Anti-ship", group: "ag", it: "Attacco a navi con missili o bombe.", en: "Attack ships with missiles or bombs." },
  { id: "FAC(A)", group: "sup", it: "Controllore aereo avanzato in volo: guida gli attacchi degli altri.", en: "Airborne forward air controller: talks other flights onto targets." },
  { id: "CSAR", group: "sup", it: "Ricerca e soccorso in combattimento di piloti abbattuti.", en: "Combat search and rescue of downed pilots." },
  { id: "Transport", group: "sup", it: "Trasporto di truppe o materiale.", en: "Moving troops or cargo." },
  { id: "Air assault", group: "sup", it: "Inserimento di truppe con elicotteri in zona ostile.", en: "Inserting troops by helicopter into a hostile area." },
  { id: "MEDEVAC", group: "sup", it: "Evacuazione medica di feriti.", en: "Medical evacuation of casualties." },
  { id: "Tanker", group: "sup", it: "Rifornimento in volo.", en: "Air-to-air refuelling." },
  { id: "AWACS", group: "sup", it: "Controllo e quadro radar dal cielo.", en: "Airborne radar picture and control." },
  { id: "Red Air", group: "other", it: "Aggressor: fare da nemico per l'addestramento degli altri.", en: "Aggressor: play the enemy to train the others." },
  { id: "BFM/ACM", group: "other", it: "Combattimento manovrato aria-aria (dogfight) per addestramento.", en: "Dogfight training." },
  { id: "Ferry", group: "other", it: "Trasferimento di aerei da una base all'altra.", en: "Moving aircraft from one base to another." },
  { id: "Training", group: "other", it: "Volo di addestramento.", en: "Training flight." },
];
/** The short code shown in the statistics (Tommy 8/12: acronyms only, the description goes in the tooltip). */
const TASK_CODE: Record<string, string> = { "anti-ship": "TASMO", antiship: "TASMO", "runway attack": "RWY", transport: "TPT", "air assault": "AASLT", tanker: "AAR", "red air": "RED AIR", ferry: "FERRY", training: "TRG", recce: "RECON", strike: "STRIKE", escort: "ESCORT", sweep: "SWEEP", cap: "CAP" };
export const taskCode = (id: string) => TASK_CODE[id.trim().toLowerCase()] ?? id.toUpperCase();
export const taskText = (id: string, lang: Lang) => { const t = TASKS.find((x) => x.id.toLowerCase() === id.trim().toLowerCase()) ?? TASKS.find((x) => x.id === taskCode(id)); return t ? (lang === "en" ? t.en : t.it) : ""; };
export const SUPPORT_ROLES = ["Commander", "AWACS", "GCI", "ATC", "JTAC", "Istruttore", "LSO", "Tanker"];
/** A support role as the reader sees it: "Istruttore" is "Instructor" on /en (the role is saved as typed). */
export const roleName = (r: string, lang: string) => (lang === "en" && /^istruttore$/i.test(r.trim()) ? "Instructor" : r);

/** Seats of one coalition: fixed seats are counted; dynamic flights add max × perFlight, or make it unlimited. */
export type Seats = { taken: number; total: number | null; fixedTotal: number; dynFlights: number; dynMax: number | null };
export function seats(d: Pick<OpData, "fixed" | "dyn">, coal: Coal, open: OpenFlight[], taken: number): Seats {
  const fixedTotal = d.fixed.filter((f) => f.coal === coal).reduce((n, f) => n + f.size, 0);
  const rules = d.dyn.filter((r) => r.coal === coal);
  const dynFlights = open.filter((f) => f.coal === coal).length;
  const dynMax = !rules.length ? 0 : rules.some((r) => r.max == null) ? null : rules.reduce((n, r) => n + (r.max ?? 0), 0);
  const total = !rules.length ? fixedTotal : dynMax == null ? null : fixedTotal + rules.reduce((n, r) => n + (r.max ?? 0) * r.perFlight, 0);
  return { taken, total, fixedTotal, dynFlights, dynMax };
}
/** The dynamic-flight rule of a coalition and package ("" or none = outside any package). */
export const ruleOf = (d: Pick<OpData, "dyn">, coal: Coal, pack?: string) => d.dyn.find((r) => r.coal === coal && (r.pack ?? "") === (pack ?? ""));
/** "7/12" with a limit, just "7" without one. */
export const seatLabel = (s: Seats) => (s.total == null ? String(s.taken) : `${s.taken}/${s.total}`);

/** When the mission is over: start + duration, or + 6 h when the duration isn't given. */
export const endsAt = (startIso: string, hours: number | null | undefined) => Date.parse(startIso) + (hours ?? 6) * 3600_000;
export const isOver = (startIso: string, hours: number | null | undefined, now = Date.now()) => now >= endsAt(startIso, hours);

/** PvP (Tommy 15/12): when the other coalition's files, flights and roles open to everyone; null = not (yet).
 *  "A fine campagna" waits for "Chiudi la campagna"; events made before the option open at the end of the mission. */
export function unlockAt(op: Pick<OpData, "unlock" | "campaign" | "campaignClosed" | "hours">, startIso: string): number | null {
  const u = op.unlock ?? { when: "mission" };
  if (u.when === "never") return null;
  if (u.when === "date") return u.at && !isNaN(Date.parse(u.at)) ? Date.parse(u.at) : null;
  if (u.when === "campaign" && op.campaign) return op.campaignClosed ? Date.parse(op.campaignClosed) : null;
  return endsAt(startIso, op.hours);
}
/** Is the other coalition open now? Also when another day of the same campaign that opens "Tutta la campagna" has opened. */
/** When the other coalition opens (files, flights and roles), also through a campaign day that unlocks the whole campaign; null = not (yet) known. */
export function sideOpenAt(op: OpData, startIso: string, siblings: { date: string; op?: OpData }[] = []): number | null {
  const times = [unlockAt(op, startIso)];
  if (op.campaign) for (const x of siblings) if (x.op && x.op !== op && x.op.campaign?.name === op.campaign.name && x.op.unlock?.scope === "campaign") times.push(unlockAt(x.op, x.date));
  const ok = times.filter((t): t is number => t != null);
  return ok.length ? Math.min(...ok) : null;
}
export function sideOpen(op: OpData, startIso: string, siblings: { date: string; op?: OpData }[] = [], now = Date.now()): boolean {
  const t = sideOpenAt(op, startIso, siblings);
  return t != null && now >= t;
}

/** Can this person open the file now? Everyone after the end; before, coalition files only for that coalition (staff always). */
export function canOpen(f: EvFile, my: Coal | null, over: boolean, all: boolean) {
  if (over || all || f.vis === "all") return true;
  return f.vis === my;
}

const STAFF_LV = ["officer", "warrant"];
/** Sees both coalitions of a PvP event: the editor and whoever is on its "Vede tutto" list. */
export function seesAll(op: Pick<OpData, "editor" | "seeAll">, who: { id: string; level?: string; roles?: string[] }): boolean {
  if (op.editor && op.editor === who.id) return true;
  const s = op.seeAll;
  if (!s) return false;
  return !!(s.users?.includes(who.id) || (s.staff && who.level && STAFF_LV.includes(who.level)) || s.roles?.some((r) => who.roles?.includes(r)));
}
/** Opens every coalition file before the end: in PvP only who sees all; elsewhere also officers and warrants not signed up. */
export function allFiles(op: Pick<OpData, "editor" | "seeAll" | "coals">, who: { id: string; level?: string; roles?: string[] }, coal: Coal | null): boolean {
  if (seesAll(op, who)) return true;
  return op.coals.length < 2 && !!who.level && STAFF_LV.includes(who.level) && !coal;
}
/** The coalition files of a PvP event (briefings blue/red and files for one side): hidden in the wizard from who doesn't see all. */
export const isSideFile = (f: EvFile) => f.vis !== "all";

/** What an edit changes for the people signed up (Tommy 6/12: briefings, date/time, your flight). */
export function noticesFor(before: { date: string; data: OpData }, after: { date: string; data: OpData }): Notice[] {
  const out: Notice[] = [];
  const brief = (d: OpData, s: Slot) => JSON.stringify(d.files.filter((f) => f.slot === s).map((f) => [f.id, f.name, f.size]));
  for (const s of ["brief", "brief-blue", "brief-red"] as Slot[]) if (brief(before.data, s) !== brief(after.data, s)) out.push(s);
  if (before.date !== after.date || (before.data.hours ?? null) !== (after.data.hours ?? null)) out.push("time");
  const fl = (d: OpData) => JSON.stringify(d.fixed.map((f) => [f.id, f.coal, f.aircraft, f.name, f.number, f.size, f.task]));
  if (fl(before.data) !== fl(after.data)) out.push("flight");
  return out;
}
/** Flights changed or removed by an edit (ids), to warn only who is on them. */
export function flightsTouched(before: OpFlight[], after: OpFlight[]): string[] {
  const key = (f: OpFlight) => JSON.stringify([f.coal, f.aircraft, f.name, f.number, f.size, f.task]);
  return before.filter((b) => { const a = after.find((x) => x.id === b.id); return !a || key(a) !== key(b); }).map((b) => b.id);
}

/** Folder of the event in the Hangar: Operazioni/<name>, campaign days "<name> - Day N"; subfolders for the files. */
export function eventFolder(title: string, campaign?: { name: string; day: number }) {
  const clean = (s: string) => s.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Evento";
  return `Operazioni/${campaign ? `${clean(campaign.name)} - Day ${campaign.day}` : clean(title)}`;
}
/** Meeting documents: Riunioni/<date> <meeting> (Tommy 6/12). */
export const meetingFolder = (title: string, date: string) => `Riunioni/${date.slice(0, 10)} ${title.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Riunione"}`;
export const SUBFOLDER = { file: "File", debrief: "File debrief", post: "", intel: "Intel" } as const;

/** Mission kind follows the coalitions (red added → PvP; PvE drops red). Returns the new values and why, for the red ⚠ note. */
export function coalRule(kind: Kind, coals: Coal[], mk: MissionKind | undefined): { coals: Coal[]; missionKind: MissionKind | undefined; why?: "pvp" | "pve" } {
  if (kind === "meeting") return { coals, missionKind: undefined };
  // Training stays Training with one or two coalitions (Tommy 6/12: free training).
  if (mk === "Training") return { coals, missionKind: mk };
  const both = coals.length === 2;
  if (both && (mk === "PvE" || !mk)) return { coals, missionKind: "PvP", why: "pvp" };
  if (!both && (mk === "PvP" || mk === "PvPvE")) return { coals, missionKind: "PvE", why: "pve" };
  return { coals, missionKind: mk };
}

/** Flight label: "Uzi 3". */
export const flightName = (f: { name: string; number: number }) => `${f.name} ${f.number}`;
export const newId = (p = "") => p + Math.random().toString(36).slice(2, 9);
/** Picking the mission kind moves the coalitions too: PvE keeps one (blue if both were on), PvP/PvPvE need both. Training leaves them alone. */
export function missionRule(mk: MissionKind, coals: Coal[]): { coals: Coal[]; why?: "dropRed" | "addRed" } {
  if (mk === "PvE" && coals.length === 2) return { coals: ["blue"], why: "dropRed" };
  if ((mk === "PvP" || mk === "PvPvE") && coals.length < 2) return { coals: ["blue", "red"], why: "addRed" };
  return { coals };
}

/** Does a pilot own this aircraft? Module names (profile ticks) and aircraft names (DCS list) are written differently. */
const norm = (s: string) => s.toLowerCase().replace(/\(mod\)/g, "").replace(/[^a-z0-9]/g, "");
const ALIASES: Record<string, string[]> = { "F-14A/B": ["F-14A", "F-14B"], "Su-27 (J-11A)": ["Su-27", "J-11A"], "F14BU": ["F-14B"], "MiG-29 FC": ["MiG-29S", "MiG-29G"] };
export function ownsAircraft(aircraft: string, modules: string[]): boolean {
  const a = norm(aircraft), words = aircraft.toLowerCase().split(/[\s]+/).map(norm);
  return modules.some((m) => (ALIASES[m] ?? [m]).some((x) => {
    const n = norm(x);
    if (!n) return false;
    if (n === a || words.includes(n)) return true;
    return a.startsWith(n) && /[a-z]/.test(a[n.length] ?? "");   // MiG-21 → MiG-21bis, UH-1 → UH-1H, never F1 → F-14A
  }));
}
