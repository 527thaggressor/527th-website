import { dks } from "./dks.ts";
import type { Planner } from "./types.ts";

// Registered planners, in the order the wizard tries them. Add Sector & co. here.
export const PLANNERS: Planner[] = [dks];

/** The planner a link belongs to, with the plan's id in that planner. */
export function plannerFor(link: string, list: Planner[] = PLANNERS): { planner: Planner; ref: string } | null {
  for (const planner of list) {
    const ref = planner.match(link);
    if (ref) return { planner, ref };
  }
  return null;
}

export const plannerById = (id: string | undefined) => PLANNERS.find((p) => p.id === id);
export type { Planner, PlanDraft } from "./types.ts";
