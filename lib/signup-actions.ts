// One sign-up action (attendance, take a seat, leave, reserve, open a flight)
// applied to an event made on the site. Shared by the site (/api/zone/signup)
// and the Discord buttons (/api/discord/interactions), so the rules are the same.
import type { SquadEvent } from "./data.ts";
import type { SignupRow, ExtraFlight } from "./db/signups.ts";
import { newId } from "./db/index.ts";

export type SignupAction = { act?: string; rsvp?: string; flight?: string; slot?: number; aircraft?: string; reserve?: boolean; create?: { name?: string; number?: number; aircraft?: string; task?: string; size?: number; pos?: number } };
export type SignupResult = { ok: true } | { ok: false; error: "bad" | "taken" | "closed" };
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\x00-\x1f]/g, "").trim().slice(0, n) : "");

export async function applySignup(ev: SquadEvent, who: { id: string; name: string }, b: SignupAction): Promise<SignupResult> {
  if (ev.dksOp || ev.cancelled) return { ok: false, error: "closed" };
  const m = await import("./db/signups.ts");
  const state = await m.readSignups(ev.id);
  const mine: SignupRow = state.rows.find((r) => r.id === who.id) ?? { id: who.id, name: who.name, rsvp: "", reserve: false, flight: null, slot: null, aircraft: null };
  const row: SignupRow = { ...mine, name: who.name };
  // Slots: the event's own flights ("b0", "b1"...) and the ones opened on the site.
  const sizeOf = (key: string) => (/^b\d+$/.test(key) ? ev.flights[+key.slice(1)]?.size : state.flights.find((f) => f.key === key)?.size);
  const presetTaken = (key: string, slot: number) => {
    const p = /^b\d+$/.test(key) ? ev.flights[+key.slice(1)]?.pilots[slot] : undefined;
    return !!p && !state.rows.some((r) => r.name.toLowerCase() === p.toLowerCase());
  };
  const rowTaken = (key: string, slot: number) => state.rows.some((r) => r.id !== who.id && r.flight === key && r.slot === slot);
  let flight: ExtraFlight | undefined;
  switch (b.act) {
    case "rsvp":
      if (!["yes", "maybe", "no"].includes(b.rsvp ?? "")) return { ok: false, error: "bad" };
      row.rsvp = b.rsvp!;
      if (row.rsvp === "no") Object.assign(row, { flight: null, slot: null, aircraft: null, reserve: false });
      break;
    case "take": {
      const key = clip(b.flight, 64), slot = Number(b.slot), size = sizeOf(key);
      if (!size || !Number.isInteger(slot) || slot < 0 || slot >= size || presetTaken(key, slot) || rowTaken(key, slot)) return { ok: false, error: "taken" };
      Object.assign(row, { flight: key, slot, aircraft: clip(b.aircraft, 40) || null, rsvp: "yes", reserve: false });
      break;
    }
    case "leave":
      Object.assign(row, { flight: null, slot: null, aircraft: null });
      break;
    case "reserve":
      row.reserve = b.reserve === true;
      if (row.reserve) Object.assign(row, { flight: null, slot: null, aircraft: null });
      break;
    case "create": {
      const c = b.create ?? {};
      const size = Math.min(4, Math.max(1, Math.floor(Number(c.size) || 0))), pos = Math.floor(Number(c.pos) || 1) - 1;
      const name = clip(c.name, 40), aircraft = clip(c.aircraft, 40), task = clip(c.task, 40), number = Math.floor(Number(c.number) || 0);
      if (ev.mode !== "dynamic" || !name || !aircraft || !task || number < 1 || number > 9 || pos < 0 || pos >= size) return { ok: false, error: "bad" };
      if (state.flights.some((f) => f.name === name && f.number === number) || ev.flights.some((f) => f.name === name && f.number === number)) return { ok: false, error: "taken" };
      flight = { key: newId(), name, number, aircraft, task, size, by: who.id };
      Object.assign(row, { flight: flight.key, slot: pos, aircraft: null, rsvp: "yes", reserve: false });
      break;
    }
    default:
      return { ok: false, error: "bad" };
  }
  try { await m.writeSignup(ev.id, row, flight); }
  catch { return { ok: false, error: "taken" }; }
  return { ok: true };
}
