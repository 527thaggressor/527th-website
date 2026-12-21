// The wizard's draft and how it becomes the stored event (and back). Shared by the
// Crea evento page and by scripts, so every event has exactly the same shape.
import type { SquadEvent } from "./data.ts";
import type { PlannerOp } from "./planners/types.ts";
import { SQUAD_ONLY } from "./dcs.ts";
import { zonedIso } from "./time.ts";
import { dcsDefaults } from "./callsigns.ts";
import { cleanMap, type OpMap } from "./intel-map.ts";
import { SEAT_BY_DEFAULT, type SeatBy } from "./seat-nudge.ts";
import { SITUATION_ROOM, newId, type Coal, type Kind, type MissionKind, type Era, type Wx, type OpFlight, type DynRule, type Support, type Pack, type EvFile, type Mod, type OpData, type Meeting, type SeeAll, type PlannerLink } from "./ops.ts";

export const ALL = "all";   // "Tutti": anyone on the Discord with a role
export const DRAFT = "527th-event-draft-v2";
export const HELO = /AH-64|UH-1|UH-60|AH-6|MH-6|Ka-50|Mi-24|Mi-8|Gazelle|OH-58|CH-47/;

export type Draft = {
  v: 2; kind: Kind; title: string; image: string; desc: string; access: string[]; campaign: { name: string; day: number };
  date: string; time: string; tz: string; hours: number | null; theatre: string; missionKind: MissionKind; era: Era; coals: Coal[]; inTime: string; wx: Wx[];
  fixed: OpFlight[]; dynOn: Record<Coal, boolean>; dyn: DynRule[]; support: Support[]; files: EvFile[]; mods: Mod[]; holdMin: number; debrief: boolean;
  publish: "draft" | "now" | "later"; publishAt: string; repeat: { mode: "no" | "days" | "weeks" | "dates"; every: number; count: number; dates: string[] };
  meeting: Meeting; imported?: string;
  /** JATF operation: link to the event on the JATF site (Tommy 12/12). */
  jatfUrl?: string;
  /** Discord channels of the announcement (empty = the default ones). */
  channels?: string[];
  /** Open a discussion thread under the Discord announcement. */
  thread?: boolean;
  /** Discord roles tagged in the announcement (Tommy 19/12): pinged once, when it is first posted. */
  tag?: string[];
  /** PvP: who sees both coalitions besides the editor. */
  seeAll?: SeeAll;
  /** Intel map (step "Intel", Tommy 8/12). */
  map?: OpMap;
  /** Collaborators (Discord ids) and joint event with the invited allied groups (Tommy 8/12). */
  collab?: string[];
  joint?: boolean;
  /** "Evento da DKS" (Tommy 8/12): the op it comes from. */
  dks?: PlannerLink;
  /** "Posto da scegliere" (Tommy 11/12). */
  seatBy: SeatBy;
  /** Packages (Tommy 16/12). */
  packs?: Pack[];
  /** PvP: each pilot sees only their own coalition; when the other one opens; coalition fixed for the whole campaign (Tommy 15/12). */
  ownSide?: boolean;
  unlock?: OpData["unlock"];
  coalLock?: boolean;
};
/** A support row of the wizard: "Posti" makes that many seats with the same role and callsign. */
export type SupportRow = Support & { seats?: number };
export const flight = (coal: Coal, aircraft = "F/A-18C"): OpFlight => ({ id: newId("f"), coal, aircraft, name: dcsDefaults(aircraft)[0], number: 1, size: 4, task: "BARCAP" });
export const EMPTY: Draft = {
  v: 2, kind: "training", title: "", image: "", desc: "", access: SQUAD_ONLY, campaign: { name: "", day: 1 },
  date: "", time: "21:00", tz: "Europe/Rome", hours: 2, theatre: "Caucaso", missionKind: "Training", era: "modern", coals: ["blue"], inTime: "", wx: [],
  fixed: [flight("blue")], dynOn: { blue: false, red: false }, dyn: [], support: [], files: [], mods: [], holdMin: 120, debrief: false,
  publish: "now", publishAt: "", repeat: { mode: "no", every: 1, count: 4, dates: [] },
  meeting: { place: { kind: "discord", channel: SITUATION_ROOM }, presence: "free", agenda: [], proposals: true },
  seatBy: SEAT_BY_DEFAULT,
};

/** The draft as the event the pages read: the v2 data in `op`, plus the old fields the calendar, iCal and Discord still use. */
export function toEventV2(d: Draft): SquadEvent {
  const date = d.date ? zonedIso(d.date, d.time || "21:00", d.tz) : new Date().toISOString();
  const meeting = d.kind === "meeting";
  const dyn = meeting ? [] : d.dyn.filter((r) => d.dynOn[r.coal] && d.coals.includes(r.coal));
  const fixed = meeting ? [] : d.fixed.filter((f) => d.coals.includes(f.coal));
  const packs = meeting ? [] : (d.packs ?? []).filter((p) => d.coals.includes(p.coal));
  const support: Support[] = meeting ? [] : d.support.filter((s) => d.coals.includes(s.coal)).flatMap((s: SupportRow) => {
    const { seats, ...one } = s; const n = Math.max(1, Math.min(9, seats ?? 1));
    return Array.from({ length: n }, (_, i) => i === 0 ? one : { ...one, id: `${one.id}-${i + 1}`, number: (one.number ?? 1) + i, who: undefined, whoName: undefined });
  });
  const pvp = d.coals.length > 1;
  const op: OpData = {
    v: 2, kind: d.kind, missionKind: meeting ? undefined : d.missionKind, era: meeting ? undefined : d.era, coals: meeting ? ["blue"] : d.coals,
    campaign: d.kind === "campaign" && d.campaign.name ? d.campaign : undefined, hours: d.hours, inTime: d.inTime || undefined, wx: d.wx.length ? d.wx : undefined,
    fixed, dyn, support, packs: packs.length ? packs : undefined, files: d.files, mods: meeting ? [] : d.mods, holdMin: d.holdMin, debrief: !meeting && d.debrief,
    publishAt: d.publish === "later" && d.publishAt ? new Date(d.publishAt).toISOString() : undefined, changes: [], meeting: meeting ? d.meeting : undefined, imported: d.imported,
    jatfUrl: d.kind === "jatf" && /^https?:\/\//.test(d.jatfUrl ?? "") ? d.jatfUrl : undefined,
    channels: d.channels?.length ? d.channels : undefined,
    thread: d.thread || undefined,
    tag: d.tag?.length ? d.tag : undefined,
    map: !meeting && d.map?.on ? cleanMap(d.map) : undefined,
    collab: d.collab?.length ? d.collab : undefined,
    joint: !meeting && d.joint ? true : undefined,
    dks: !meeting && d.dks ? d.dks : undefined,
    seatBy: !meeting && !dyn.length && !d.dks ? (d.seatBy ?? SEAT_BY_DEFAULT) : undefined,
    ownSide: !meeting && pvp && d.ownSide ? true : undefined,
    unlock: !meeting && pvp ? (d.unlock ?? { when: d.kind === "campaign" ? "campaign" : "mission", scope: "mission" }) : undefined,
    coalLock: !meeting && pvp && d.kind === "campaign" && d.coalLock !== false ? true : undefined,
    seeAll: !meeting && d.coals.length > 1 && d.seeAll && (d.seeAll.staff || d.seeAll.roles?.length || d.seeAll.users?.length) ? d.seeAll : undefined,
  };
  const title = d.kind === "campaign" && d.campaign.name ? `${d.campaign.name} - Day ${d.campaign.day}${d.title ? ` · ${d.title}` : ""}` : d.title || "—";
  return {
    id: "", title, type: d.kind, date, theatre: meeting ? "" : d.theatre, mode: dyn.length ? "dynamic" : "fixed", mixed: false,
    flights: fixed.map((f) => ({ name: f.name, number: f.number, aircraft: f.aircraft, task: f.task, size: f.size, pilots: [] })),
    image: d.image || (d.dks?.cover ? d.dks.image : undefined) || undefined, brief: d.desc || undefined, server: d.dks?.server, minutes: d.hours ? d.hours * 60 : undefined, mission: op.missionKind, era: op.era,
    side: d.coals.length > 1 ? "both" : "blue", weather: d.wx.length ? d.wx.join(", ") : undefined, access: d.access.includes(ALL) ? [] : d.access, op,
  };
}

/** Back from a saved event to the wizard, when its draft is missing (old or hand-made events). */
export function fromEvent(e: SquadEvent): Partial<Draft> {
  const op = e.op; if (!op) return {};
  const tz = "Europe/Rome", at = new Date(e.date);
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(at);
  const title = op.campaign ? e.title.replace(`${op.campaign.name} - Day ${op.campaign.day}`, "").replace(/^ · /, "") : e.title;
  return {
    v: 2, kind: op.kind, title, desc: e.brief ?? "", access: e.access?.length ? e.access : SQUAD_ONLY, campaign: op.campaign ?? { name: "", day: 1 },
    date, time, tz, hours: op.hours ?? null, theatre: e.theatre, missionKind: op.missionKind ?? "PvE", era: op.era ?? "modern", coals: op.coals, inTime: op.inTime ?? "", wx: op.wx ?? [],
    fixed: op.fixed, dynOn: { blue: op.dyn.some((r) => r.coal === "blue"), red: op.dyn.some((r) => r.coal === "red") }, dyn: op.dyn, support: op.support, files: op.files, mods: op.mods,
    holdMin: op.holdMin, debrief: op.debrief, publish: "now", channels: op.channels, thread: op.thread, tag: op.tag, seeAll: op.seeAll, collab: op.collab, joint: op.joint, map: op.map, dks: op.dks, ...(op.meeting ? { meeting: op.meeting } : {}), imported: op.imported, jatfUrl: op.jatfUrl,
    seatBy: op.seatBy ?? SEAT_BY_DEFAULT,
    packs: op.packs, ownSide: op.ownSide, unlock: op.unlock, coalLock: op.coalLock,
  };
}


// ——— "Evento da DKS" (Tommy 8/12) ———

const utcParts = (iso: string) => { const d = new Date(iso); return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) }; };
/** The planner's link of an event, with the editor's choices (defaults: cover from DKS, announce, reminders, nudge on). */
export function plannerLink(p: PlannerOp, prev?: PlannerLink): PlannerLink {
  return {
    cover: true, announce: true, remind: true, nudge: true, ...prev,
    planner: p.planner, id: p.id, link: p.link, view: p.view, server: p.server, from: p.from, squadron: p.squadron, repeat: p.repeat, image: p.image,
    gone: undefined,
  };
}
/** The draft with what the planner knows: date, duration, map, flights, support roles (one coalition, no reserves or dynamic flights). */
export function draftFromPlanner(d: Draft, p: PlannerOp, prev?: PlannerLink): Draft {
  const { date, time } = utcParts(p.date);
  return {
    ...d, title: d.title || p.title, date, time, tz: "UTC", hours: p.minutes ? Math.round((p.minutes / 60) * 2) / 2 || 0.5 : null, theatre: p.theatre,
    coals: ["blue"], missionKind: d.missionKind === "PvP" || d.missionKind === "PvPvE" ? "PvE" : d.missionKind,
    fixed: p.fixed, support: p.support, dyn: [], dynOn: { blue: false, red: false }, desc: d.desc || (p.brief ?? "").slice(0, 500),
    dks: plannerLink(p, prev ?? d.dks), repeat: { ...d.repeat, mode: "no" },
  };
}
/** A stored event brought in step with the planner (the sync): only the planner's fields change. */
export function eventFromPlanner(e: SquadEvent, p: PlannerOp, link: PlannerLink, siteImage: boolean): { event: SquadEvent; moved: boolean; flights: boolean } {
  const op = e.op!;
  const hours = p.minutes ? Math.round((p.minutes / 60) * 2) / 2 || 0.5 : null;
  const moved = e.date !== p.date || (op.hours ?? null) !== hours;
  const key = (f: { id: string; aircraft: string; name: string; number: number; size: number; task: string }) => [f.id, f.aircraft, f.name, f.number, f.size, f.task].join("|");
  const flights = op.fixed.map(key).join() !== p.fixed.map(key).join() || op.support.map((s) => s.id).join() !== p.support.map((s) => s.id).join();
  const event: SquadEvent = {
    ...e, date: p.date, theatre: p.theatre, minutes: p.minutes ?? undefined, server: p.server, mode: "fixed",
    flights: p.fixed.map((f) => ({ name: f.name, number: f.number, aircraft: f.aircraft, task: f.task, size: f.size, pilots: [] })),
    image: siteImage ? e.image : link.cover ? p.image ?? e.image : e.image,
    op: { ...op, hours, fixed: p.fixed, support: p.support, dyn: [], coals: ["blue"], dks: link },
  };
  return { event, moved, flights };
}
