// Mission planners (DKS today; Sector or others tomorrow). The site keeps its
// own event and ATO model (lib/ops.ts) and every planner is an adapter that
// turns its data into ours, so swapping DKS for another tool means writing one
// file here, not touching the wizard or the event pages.
import type { DksDraft } from "../dks.ts";
import type { OpFlight, Support } from "../ops.ts";

/** A draft for the event wizard, in the site's own shape. */
export type PlanDraft = DksDraft & { link: string; planner: string };

/** One answer on the planner: who, attending or not, and whether they already have a place there. */
export type PlannerAnswer = { label: string; status: "yes" | "maybe" | "no"; seated: boolean; note?: string };

/** An op on the planner's board, in the site's own shape ("Evento da DKS", Tommy 8/12/2026). */
export type PlannerOp = {
  planner: string; id: string; title: string; date: string; minutes: number | null; theatre: string;
  server?: string; image?: string; brief?: string;
  /** Who posted it (squadron · coalition) and the squadron alone. */
  from?: string; squadron?: string;
  /** Where people take their seat (the board) and the published kneeboard, if any. */
  link: string; view?: string;
  repeat?: string;
  fixed: OpFlight[]; support: Support[];
  /** Who sits where: flight id (or "s:<support id>") and seat index. */
  seats: { key: string; slot: number; label: string }[];
  answers: PlannerAnswer[];
  cancelled?: boolean;
  /** The planner's debrief of the op, when it links one. */
  debriefId?: string;
};

export interface Planner {
  id: string;
  label: string;
  /** Home page of the tool, for "Apri su …" links. */
  origin: string;
  /** Env needed for the logged-in parts (ATO, sign-ups); the public import needs none. */
  env?: string[];
  /** Whether the logged-in part (ATO) is set up, when that isn't just env variables. */
  linked?(): Promise<boolean>;
  /** Recognizes one of the planner's public links; returns its id or null. */
  match(link: string): string | null;
  /** Reads a published plan and turns it into a wizard draft. */
  importDraft(ref: string, lang: "it" | "en"): Promise<PlanDraft>;
  /** Upcoming ops on the planner's board, live (throws when it can't be read). */
  upcoming?(): Promise<PlannerOp[]>;
  /** Ops already flown, for the ones that left the upcoming list. */
  past?(): Promise<PlannerOp[]>;
  /** Planner names → Discord ids. */
  people?(): Promise<Record<string, string>>;
  /** The original Tacview of a flown op. */
  tacview?(op: { id: string; date: string; minutes?: number | null; debriefId?: string }): Promise<{ url: string; name: string; mission: string } | null>;
  /** Discord channels where the planner's own bot already announces the ops. */
  botChannels?(): Promise<string[]>;
  /** Link to the planner's board for the squadron. */
  board?(): string;
}
