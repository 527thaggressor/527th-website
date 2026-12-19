// After the mission (design of 6/12/2026): one debrief per flight (any pilot of the
// flight writes it), the editor's rating (only editor, officers, warrants), Bravo
// Zulu positive (public, with author) and negative (editor/staff and the pilot, who
// never sees who gave it), Intel for the campaign, the official Tacview.
import type { EvFile, Coal, OpData } from "./ops.ts";
import { isHumanName, isSureAi } from "./acmi.ts";

export type Outcome = "success" | "partial" | "fail";
export type KeyPoint = { effect: string; cause: string; fix: string };
export type Debrief = { flight: string; label: string; aircraft: string; task: string; /** The event's task, when the pilot changed it in the debrief. */ taskOrig?: string; outcome: Outcome; outcomeNote?: string;
  stats: { aa: number; ag: number; losses: number; ejections: number; fromTacview?: boolean }; recon: string; points: KeyPoint[]; files: EvFile[]; byName: string;
  /** Corrections by officers and warrants (Tommy 8/12): who and when. */ edits?: { by: string; at: string }[] };
export type Feedback = { flight: string; label: string; vote: number; comment?: string; byName: string };
export type BravoZulu = { to: string; toName: string; kind: "pos" | "neg"; reason?: string; byName?: string; flight: string };
export const INTEL_TYPES = ["SAM", "AAA", "EWR", "Aeroporto", "Nave", "Corazzati", "Truppe", "Artiglieria", "Logistica", "Comando", "Infrastruttura", "Aerei", "Elicotteri", "Altro"] as const;
export const INTEL_TYPES_EN: Record<string, string> = { Aeroporto: "Airfield", Nave: "Ship", Corazzati: "Armour", Truppe: "Troops", Artiglieria: "Artillery", Logistica: "Logistics", Comando: "Command post", Infrastruttura: "Infrastructure", Aerei: "Aircraft", Elicotteri: "Helicopters", Altro: "Other" };
export type IntelState = "active" | "unconfirmed" | "destroyed";
export type Intel = { type: string; what: string; desc?: string; lat?: number; lon?: number; alt?: number; state: IntelState; coal: Coal; photos: EvFile[]; source: "debrief" | "editor"; byName: string; day?: number; event: string; eventTitle?: string;
  /** Map (6/12): enemy/friendly side, marker colour chosen by who adds it, position clicked on the map (approximate). */
  side?: "e" | "a"; color?: string; approx?: boolean };
export type Post = { tacview?: EvFile; files: EvFile[]; links: { url: string; label?: string }[] };
// Tacview pilot → Discord id ("" = nobody, "__ai" = an AI, hidden from now on).
// manual: signed up, not found in the Tacview, present all the same; flights: who
// flew without signing up → the flight they were in (Tommy, 7/12/2026).
export type TacMap = { pilots: { name: string; aircraft: string; coal?: string; doubt?: boolean }[]; map: Record<string, string>; manual?: string[]; flights?: Record<string, string>;
  /** Multicrew (Tommy 11/12): Tacview pilot → Discord ids of the other seats (RIO, CPG, WSO…), by hand or from the hook script. */
  crew?: Record<string, string[]>;
  /** Flights made after the mission for members who flew without signing up (Tommy 19/12): key "m:N"; aircraft and task count in the statistics. */
  made?: Record<string, MadeFlight> };
export type MadeFlight = { name: string; number: number; aircraft: string; task: string };
/** Everyone a TacMap says was in the air: pilots and crew. */
export const tacIds = (tm: TacMap) => [...new Set([...Object.values(tm.map), ...Object.values(tm.crew ?? {}).flat()].filter((v) => v && v !== AI))];
export const AI = "__ai";

export const isStaff = (level: string) => ["officer", "warrant"].includes(level);

/** Negative Bravo Zulu: who may see it, and whether the author is shown. */
export function bzView(b: BravoZulu, viewer: { id: string; level: string }, editor?: string): BravoZulu | null {
  if (b.kind === "pos") return b;
  if (isStaff(viewer.level) || viewer.id === editor) return b;
  if (viewer.id === b.to) return { ...b, byName: undefined };
  return null;
}

/** Flights that need a debrief from this pilot: event over, debrief on, they had a seat, nobody of the flight wrote it. */
export function pendingFor(op: OpData, rows: { id: string; flight: string | null }[], done: string[], user: string): string[] {
  if (!op.debrief) return [];
  const mine = rows.filter((r) => r.id === user && r.flight && !r.flight.startsWith("s:")).map((r) => r.flight!);
  return mine.filter((f) => !done.includes(f));
}

/** Human pilots in a Tacview file (.acmi text, or zipped). The Tacview has no "client" flag: the name decides
 *  (isHumanName). With doubts = true the names that only look like AI come too, marked doubt, so nobody
 *  is dropped in silence: the matching hides them as AI unless they are a member (Tommy 11/12/2026). */
export function tacviewPilots(text: string, doubts = false) {
  const out = new Map<string, { name: string; aircraft: string; coal?: string; doubt?: boolean }>();
  for (const line of text.split(/\r?\n/)) {
    if (!/(?:^|,)Type=Air\+/.test(line) || !line.includes("Pilot=")) continue;   // aircraft only, not Ground+AntiAircraft
    const field = (k: string) => { const m = new RegExp(`(?:^|,)${k}=((?:\\\\,|[^,])*)`).exec(line); return m ? m[1].replace(/\\,/g, ",").trim() : ""; };
    const name = field("Pilot"), ac = field("Name");
    if (!name || out.has(name)) continue;
    const human = isHumanName(name, ac);
    if (!human && (!doubts || isSureAi(name, ac))) continue;
    out.set(name, { name, aircraft: ac, coal: field("Coalition") || undefined, ...(human ? {} : { doubt: true }) });
  }
  return [...out.values()].sort((a, b) => Number(!!a.doubt) - Number(!!b.doubt));   // players first
}

/** Who a Tacview name goes to: a name that only looks like AI (doubt) goes to a member only on a sure
 *  match (remembered or the callsign in it, never just digits like a modex), otherwise it is hidden as AI. */
export function pickFor(p: { name: string; doubt?: boolean }, g: { id: string; why: string }): string {
  if (g.why === "ai") return AI;
  if (p.doubt) return g.why === "db" || g.why === "name" ? g.id : AI;
  return g.id;
}

/** Names matched to a member: the statistics count them as players whatever the name looks like. */
export const knownNames = (tm: TacMap | null | undefined) => new Set(Object.entries(tm?.map ?? {}).filter(([, v]) => v && v !== AI).map(([k]) => k));

/** Best guess of who a Tacview name is: same callsign, or the modex in it. */
export function guessUser(tac: string, users: { id: string; name: string; modex?: string }[]): string {
  const t = tac.toLowerCase().replace(/[^a-z0-9]/g, "");
  const exact = users.find((u) => { const n = u.name.toLowerCase().replace(/[^a-z0-9]/g, ""); return n.length > 2 && (t.includes(n) || n.includes(t)); });
  if (exact) return exact.id;
  // A short form of the name as a word of its own ("Cuda 3-1 {527th} iena" → ienatom).
  const words = tac.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !/^\d+$/.test(w) && w !== "527th");
  const short = users.find((u) => { const n = u.name.toLowerCase().replace(/[^a-z0-9]/g, ""); return words.some((w) => n.startsWith(w)); });
  if (short) return short.id;
  const mx = users.find((u) => u.modex && new RegExp(`(^|\\D)${u.modex}(\\D|$)`).test(tac));
  return mx?.id ?? "";
}
