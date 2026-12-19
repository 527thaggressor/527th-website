// "Assegna target" (Tommy 19/12/2026): an element of the Intel map (a SAM, a ship, a target…) given to a flight.
// The editor (and collaborators, officers, warrants) and the Commander pick the flights; a pilot who is in a flight
// picks it for his own flight, after a confirmation. One item "tgt" per flight and element, ref = flight key.
import type { SquadEvent } from "../data.ts";
import type { SignupState } from "./signups.ts";
import { items, addItem, deleteItem } from "./items.ts";
import { seatsOf, supportKey } from "../op-signup.ts";
import type { Coal } from "../ops.ts";

/** Who assigned it: the editor's side, the Commander, or a pilot of the flight. */
export type TgtBy = "ed" | "cmd" | "pilot";
export type Tgt = { id: string; flight: string; el: string; name: string; by: string; byName: string; kind: TgtBy; at: string };
type Data = { el: string; name: string; byName: string; kind: TgtBy };

/** The flights of the event that can receive a target (no support roles), with their coalition. */
export const tgtFlights = (ev: SquadEvent, st: SignupState) => (ev.op ? seatsOf(ev.op, st).filter((x) => !x.key.startsWith("s:")) : []);

/** The Commander of the event among the support roles, with his coalition (null if the user isn't one). */
export function commanderCoal(ev: SquadEvent, st: SignupState, user: string): Coal | null {
  const row = st.rows.find((r) => r.id === user);
  const sup = row?.flight ? ev.op?.support.find((x) => supportKey(x.id) === row.flight) : undefined;
  return sup && /^commander$/i.test(sup.role.trim()) ? sup.coal : null;
}

/** Every target still valid: the element is still on the map and the flight still exists. */
export async function readTargets(ev: SquadEvent, st: SignupState): Promise<Tgt[]> {
  const els = new Set(ev.op?.map?.els.filter((e) => !e.hid).map((e) => e.id) ?? []), fl = new Set(tgtFlights(ev, st).map((f) => f.key));
  return (await items<Data>(ev.id, ["tgt"])).filter((i) => i.ref && fl.has(i.ref) && els.has(i.data.el))
    .map((i) => ({ id: i.id, flight: i.ref!, el: i.data.el, name: i.data.name, by: i.owner ?? "", byName: i.data.byName, kind: i.data.kind, at: i.at }))
    .sort((a, b) => a.at.localeCompare(b.at));
}

/** Editor or Commander: the element goes to exactly these flights (among those he may change). */
export async function setTargetFlights(ev: SquadEvent, el: string, name: string, flights: string[], allowed: string[], who: { id: string; name: string }, kind: TgtBy) {
  const cur = (await items<Data>(ev.id, ["tgt"])).filter((i) => i.data.el === el && i.ref && allowed.includes(i.ref));
  for (const i of cur) if (!flights.includes(i.ref!)) await deleteItem(i.id);
  for (const f of flights) if (allowed.includes(f) && !cur.some((i) => i.ref === f)) await addItem(ev.id, "tgt", who.id, { el, name, byName: who.name, kind }, f);
}

/** A pilot: the element for his own flight (on), or taken away (off) if a pilot chose it. */
export async function setPilotTarget(ev: SquadEvent, el: string, name: string, flight: string, on: boolean, who: { id: string; name: string }) {
  const cur = (await items<Data>(ev.id, ["tgt"])).find((i) => i.data.el === el && i.ref === flight);
  if (on && !cur) await addItem(ev.id, "tgt", who.id, { el, name, byName: who.name, kind: "pilot" }, flight);
  if (!on && cur && cur.data.kind === "pilot") await deleteItem(cur.id);
}
