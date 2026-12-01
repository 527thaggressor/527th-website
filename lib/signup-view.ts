// Sign-up view: the event's flights and pilots (sheet, DKS, wizard) with the
// sign-ups saved on the site on top. A pilot who has a row on the site is shown
// only where that row puts them.
import type { Flight, SquadEvent } from "./data.ts";
import type { SignupState } from "./db/signups.ts";
export type { SignupState };

export type Slot = { pilot: string | null; aircraft?: string; mine?: boolean };
export type ComposedFlight = Omit<Flight, "pilots"> & { key: string; slots: Slot[] };
const lc = (s: string) => s.toLowerCase();

/** The event's own flights and pilots, with the sign-ups saved on the site on top. */
export function compose(ev: SquadEvent, st: SignupState, me?: { id: string; name: string } | null) {
  const moved = new Set(st.rows.map((r) => lc(r.name)));
  const preset = (n: string) => !moved.has(lc(n));
  const flights: ComposedFlight[] = [
    ...ev.flights.map((f, i) => ({ ...f, key: `b${i}`, slots: Array.from({ length: f.size }, (_, j): Slot => (f.pilots[j] && preset(f.pilots[j]) ? { pilot: f.pilots[j], mine: !!me && lc(f.pilots[j]) === lc(me.name) } : { pilot: null })) })),
    ...st.flights.map((f) => ({ name: f.name, number: f.number, aircraft: f.aircraft, task: f.task, size: f.size, key: f.key, slots: Array.from({ length: f.size }, (): Slot => ({ pilot: null })) })),
  ];
  for (const r of st.rows) {
    const f = r.flight != null ? flights.find((x) => x.key === r.flight) : undefined;
    if (f && r.slot != null && r.slot < f.slots.length) f.slots[r.slot] = { pilot: r.name, aircraft: r.aircraft ?? undefined, mine: r.id === me?.id };
  }
  const base = ev.rsvp ?? { yes: [], maybe: [], no: [] };
  const rsvp = Object.fromEntries((["yes", "maybe", "no"] as const).map((k) => [k, [...base[k].filter(preset), ...st.rows.filter((r) => r.rsvp === k).map((r) => r.name)]])) as Record<"yes" | "maybe" | "no", string[]>;
  const reserves = [...(ev.reserves ?? []).filter(preset), ...st.rows.filter((r) => r.reserve).map((r) => r.name)];
  return { flights, rsvp, reserves };
}

