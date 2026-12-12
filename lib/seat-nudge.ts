// "Posto da scegliere" (Tommy 11/12/2026). In an event with only prepared seats (fixed
// flights and support roles, no dynamic flights) whoever says "Ci sono" without taking a
// seat is pushed to pick one: a popup and a yellow bar on the site, a private reply on
// Discord, DM reminders every 24 hours (only 8:00–24:00, Italian time) until the deadline,
// the last one 3 hours before it. The presence is never taken away.
// Deadline: the editor sets "within N hours of the confirmation" and/or "N hours before
// the mission"; with both the first one wins; a general switch turns both off.
import type { OpData } from "./ops.ts";
import type { SignupState } from "./db/signups.ts";

/** The editor's choice. `after`/`before` in hours, null = "Nessuna". */
export type SeatBy = { off?: boolean; after: number | null; before: number | null };
export const SEAT_BY_DEFAULT: SeatBy = { after: 48, before: 24 };
export const SEAT_BY_HOURS = [12, 24, 48, 72, 168];

/** Events where a seat is expected: prepared seats only, not a meeting, not run from DKS. */
export function seatExpected(op: OpData | undefined): boolean {
  if (!op || op.meeting || op.kind === "meeting" || op.dks) return false;
  if (op.dyn.length) return false;
  return op.fixed.length + op.support.length > 0;
}

/** Free seats (of one coalition, when given). */
export function freeSeats(op: OpData, st: SignupState, coal?: string | null): number {
  let n = 0;
  for (const f of op.fixed) if (!coal || f.coal === coal) n += f.size - st.rows.filter((r) => r.flight === f.id).length;
  for (const s of op.support) if (!coal || s.coal === coal) n += st.rows.some((r) => r.flight === `s:${s.id}`) ? 0 : 1;
  return Math.max(0, n);
}

/** Has said "Ci sono" and has no seat (a reserve is waiting for one: left alone). */
export const seatless = (r: { rsvp: string; flight: string | null; reserve: boolean }) => r.rsvp === "yes" && !r.flight && !r.reserve;

/** The deadline for one pilot (ms), or null: none set / switched off / not this kind of event. */
export function seatDeadline(op: OpData | undefined, startIso: string, yesAt: string | number): number | null {
  if (!seatExpected(op) || !op!.seatBy || op!.seatBy.off) return null;
  const { after, before } = op!.seatBy, start = Date.parse(startIso), yes = typeof yesAt === "number" ? yesAt : Date.parse(yesAt);
  const c = [after != null ? yes + after * 3600_000 : null, before != null ? start - before * 3600_000 : null].filter((x): x is number => x != null && Number.isFinite(x));
  return c.length ? Math.min(...c, start) : null;
}

/** Hour of the day in Italy (reminders only from 8:00 to midnight). */
export const romeHour = (t: number) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hourCycle: "h23" }).format(t));

export type NudgeState = { last?: string; final?: boolean };
/** Which reminder is due now: every 24 h from the "Ci sono" (the last one sent), plus the last one 3 h before the deadline.
 *  Never at night (00–08 Italian time: it waits for 8:00), never after the deadline. */
export function nudgeDue(now: number, yesAt: number, deadline: number | null, s: NudgeState = {}): "day" | "final" | null {
  if (deadline == null || now >= deadline) return null;
  if (romeHour(now) < 8) return null;
  if (!s.final && now >= deadline - 3 * 3600_000) return "final";
  const from = s.last ? Date.parse(s.last) : yesAt;
  return now - from >= 24 * 3600_000 && deadline - now > 3 * 3600_000 ? "day" : null;
}
