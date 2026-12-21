// "Modifica volo" (Tommy 14/12/2026): a dynamic flight can be changed after it is opened.
// Who opened it changes callsign, number, objective and seats at once; aircraft and tasks
// too while nobody else is in the flight. With other pilots in it, a change of aircraft or
// task becomes a request to the editor (approve / reject on the site and on Discord), so
// nobody swaps the aircraft under the others' feet. The editor, collaborators, officers and
// warrants change everything at once. Nobody is ever taken out of the flight automatically.
import type { OpData } from "./ops.ts";
import type { SignupState, ExtraFlight } from "./db/signups.ts";

export type FlightPatch = { name?: string; number?: number; size?: number; objective?: string; aircraft?: string; task?: string; task2?: string };
/** A pending request (item "flightreq", ref = flight key, owner = who asked). */
export type FlightReq = { aircraft: string; task: string; task2?: string; from: { aircraft: string; task: string; task2?: string }; why?: string; byName: string; label: string };
export type FlightEditError = "bad" | "closed" | "forbidden" | "taken" | "size";

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\x00-\x1f]/g, "").trim().slice(0, n) : "");

/** Pilots in the flight other than `who`. */
export const othersIn = (st: SignupState, key: string, who: string) => st.rows.filter((r) => r.flight === key && r.id !== who);

/** Checks a change; returns what to write now and, if needed, the request for the editor. */
export function planFlightEdit(op: OpData, st: SignupState, who: string, staff: boolean, key: string, p: FlightPatch):
  | { ok: false; error: FlightEditError }
  | { ok: true; flight: ExtraFlight; now: Partial<ExtraFlight>; ask?: { aircraft: string; task: string; task2?: string }; told: string[] } {
  const f = st.flights.find((x) => x.key === key);
  if (!f) return { ok: false, error: "bad" };
  if (f.by !== who && !staff) return { ok: false, error: "forbidden" };
  const rule = op.dyn.find((r) => r.coal === ((f.coal as string) ?? "blue")) ?? op.dyn[0];
  const now: Partial<ExtraFlight> = {};
  if (p.name !== undefined || p.number !== undefined) {
    const name = p.name !== undefined ? clip(p.name, 40) : f.name;
    const number = p.number !== undefined ? Math.floor(Number(p.number) || 0) : f.number;
    if (!name || number < 1 || number > 9) return { ok: false, error: "bad" };
    const all: { name: string; number: number }[] = [...op.fixed, ...st.flights.filter((x) => x.key !== key)];
    if (all.some((x) => x.name.toLowerCase() === name.toLowerCase() && x.number === number)) return { ok: false, error: "taken" };
    if (name !== f.name) now.name = name;
    if (number !== f.number) now.number = number;
  }
  if (p.objective !== undefined) { const o = clip(p.objective, 200); if (o !== (f.objective ?? "")) now.objective = o; }
  if (p.size !== undefined) {
    const size = Math.floor(Number(p.size) || 0);
    const used = Math.max(0, ...st.rows.filter((r) => r.flight === key && r.slot != null).map((r) => r.slot! + 1));
    if (size < 1 || (rule && size > rule.perFlight)) return { ok: false, error: "bad" };
    if (size < used) return { ok: false, error: "size" };
    if (size !== f.size) now.size = size;
  }
  const aircraft = p.aircraft !== undefined ? clip(p.aircraft, 40) : f.aircraft;
  const task = p.task !== undefined ? clip(p.task, 40) || f.task : f.task;
  // Secondary task (Tommy 21/12): same rule as the primary; empty or equal to the primary = none.
  let task2 = p.task2 !== undefined ? clip(p.task2, 40) : f.task2 ?? "";
  if (task2 === task) task2 = "";
  if (!aircraft) return { ok: false, error: "bad" };
  if (aircraft !== f.aircraft && rule?.aircraft.length && !rule.aircraft.includes(aircraft)) return { ok: false, error: "bad" };
  const others = othersIn(st, key, who).map((r) => r.id);
  const changed = aircraft !== f.aircraft || task !== f.task || task2 !== (f.task2 ?? "");
  if (changed && (staff || !others.length)) { if (aircraft !== f.aircraft) now.aircraft = aircraft; if (task !== f.task) now.task = task; if (task2 !== (f.task2 ?? "")) now.task2 = task2; }
  const ask = changed && !staff && others.length ? { aircraft, task, ...(task2 ? { task2 } : {}) } : undefined;
  // Told by DM: the others in the flight, when the aircraft or the task change at once.
  return { ok: true, flight: f, now, ask, told: changed && !ask ? others : [] };
}
