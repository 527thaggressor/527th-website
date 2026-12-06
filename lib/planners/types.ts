// Mission planners (DKS today; Sector or others tomorrow). The site keeps its
// own event and ATO model (lib/data.ts) and every planner is an adapter that
// turns its data into ours, so swapping DKS for another tool means writing one
// file here, not touching the wizard or the event pages.
import type { DksDraft } from "../dks.ts";
import type { SquadEvent } from "../data.ts";

/** A draft for the event wizard, in the site's own shape. */
export type PlanDraft = DksDraft & { link: string; planner: string };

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
  /** Upcoming ops on the planner's board, as site events (the planner leads their sign-ups). */
  upcoming?(): Promise<SquadEvent[]>;
  /** Link to the planner's board for the squadron. */
  board?(): string;
}
