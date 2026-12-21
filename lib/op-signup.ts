// Sign-ups for v2 events (Tommy, 6/12/2026). Seats: a fixed flight ("f…"), a flight a
// pilot opened ("o…", dynamic), a support role ("s:<id>"). In PvP the coalition is
// chosen once and never changed. Reserves go on one or more flights/roles; when a
// seat frees up the first reserve gets it held for the event's hold time (2 h by
// default, at most until 15 minutes before the start), then it's free for all.
import type { SquadEvent } from "./data.ts";
import type { SignupRow, SignupState, ExtraFlight } from "./db/signups.ts";
import type { Coal, OpData, OpFlight } from "./ops.ts";
import { fitsSeat } from "./allies.ts";
import { ruleOf } from "./ops.ts";

export type Hold = { target: string; slot: number; user: string; until: string };
export type OpState = SignupState & { reserves: { target: string; user: string; name: string; at: string }[]; holds: Hold[] };
export type OpAction = { act?: string; rsvp?: string; coal?: string; flight?: string; slot?: number; target?: string; on?: boolean;
  open?: { aircraft?: string; name?: string; number?: number; size?: number; task?: string; task2?: string; objective?: string; pos?: number; pack?: string } };
export type OpResult = { ok: true; freed?: { target: string; slot: number; label: string } } | { ok: false; error: "bad" | "taken" | "closed" | "coal" | "held" | "access" | "full" | "reserved" | "dks" };

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\x00-\x1f]/g, "").trim().slice(0, n) : "");
export const supportKey = (id: string) => `s:${id}`;

/** Every seat of the event: fixed flights, opened flights, support roles; size and coalition. */
export function seatsOf(op: OpData, st: SignupState) {
  const out: { key: string; coal: Coal; size: number; label: string; for?: string }[] = [];
  for (const f of op.fixed) out.push({ key: f.id, coal: f.coal, size: f.size, label: `${f.name} ${f.number}`, for: f.for });
  for (const f of st.flights) { const c = (f.coal as Coal) ?? "blue"; out.push({ key: f.key, coal: c, size: f.size, label: `${f.name} ${f.number}`, for: (ruleOf(op, c, f.pack) ?? op.dyn.find((r) => r.coal === c))?.for }); }
  for (const s of op.support) out.push({ key: supportKey(s.id), coal: s.coal, size: 1, label: `${s.role} ${s.callsign}${s.number ? ` ${s.number}` : ""}`.trim(), for: s.for });
  return out;
}

/** Holds still running (they expire on their own: nothing to clean). */
export const liveHolds = (h: Hold[], now = Date.now()) => h.filter((x) => Date.parse(x.until) > now);
/** Until when a freed seat waits for the first reserve: hold time, but never past 15 minutes before the start. */
export function holdUntil(op: OpData, startIso: string, now = Date.now()) {
  const until = Math.min(now + op.holdMin * 60_000, Date.parse(startIso) - 15 * 60_000);
  return until > now ? new Date(until).toISOString() : null;
}

/** Who may sign up: the roles of the event ([] = squadron only, "all" in the wizard = anyone with a role).
 *  `roles`: the person's roles in our server plus the allied group they came in through (lib/allies-store whoIs).
 *  Guests only for the events opened to one of their groups (Tommy 8/12: before, a guest could join anything). */
export function mayJoin(ev: SquadEvent, level: string, roles: string[] = []) {
  const access = ev.access ?? [];
  if (!access.length) return level !== "guest" && !!level;          // "Tutti": anyone with a level (role)
  const AGG = "978783760608804894", CDT = "978788184618061904";
  if (["officer", "warrant", "aggressor"].includes(level)) return access.includes(AGG) || roles.some((r) => access.includes(r));
  if (level === "cadet") return access.includes(CDT) || roles.some((r) => access.includes(r));
  return !!level && roles.some((r) => access.includes(r));
}

/** Applies one action; returns what to write. Pure: the route reads and writes the database. */
/** `admin`: the editor or an officer/warrant moving someone else (Tommy 6/12): may change coalition in PvP and ignores holds. */
/** `who.level`/`who.roles`: for the seats kept for the squadron or one group (Tommy 8/12); without them nothing is checked. */
/** `who.coal`: PvP campaign with "Coalizione nella campagna: Bloccata" (Tommy 15/12): the coalition picked on an earlier day. */
export function planOp(ev: SquadEvent, st: OpState, who: { id: string; name: string; level?: string; roles?: string[]; coal?: Coal }, b: OpAction, now = Date.now(), admin = false):
  | { ok: false; error: Exclude<OpResult, { ok: true }>["error"] }
  | { ok: true; row: SignupRow; flight?: ExtraFlight; reserve?: { target: string; on: boolean }; clearReserves?: boolean; freed?: { target: string; slot: number; label: string }; takeHold?: Hold } {
  const op = ev.op!;
  if (ev.cancelled) return { ok: false, error: "closed" };
  if (Date.parse(ev.date) + (op.hours ?? 6) * 3600_000 < now) return { ok: false, error: "closed" };
  // "Evento da DKS" (Tommy 8/12): seats are taken on DKS; the site only takes the answer (Ci sono / Forse / Non ci sono).
  if (op.dks && b.act !== "rsvp") return { ok: false, error: "dks" };
  const mine = st.rows.find((r) => r.id === who.id);
  const row: SignupRow = { id: who.id, name: who.name, rsvp: mine?.rsvp ?? "", reserve: false, flight: mine?.flight ?? null, slot: mine?.slot ?? null, aircraft: mine?.aircraft ?? null, coal: mine?.coal ?? null };
  const seats = seatsOf(op, st);
  const holds = liveHolds(st.holds, now);
  const taken = (key: string, slot: number) => st.rows.some((r) => r.id !== who.id && r.flight === key && r.slot === slot);
  const heldFor = (key: string, slot: number) => holds.find((h) => h.target === key && h.slot === slot);
  const pvp = op.coals.length > 1;
  // Leaving a seat with someone in reserve on it: the seat is held for them.
  const freeing = () => {
    if (!row.flight || row.slot == null) return undefined;
    const seat = seats.find((s) => s.key === row.flight);
    return seat && st.reserves.some((r) => r.target === row.flight && r.user !== who.id) ? { target: row.flight, slot: row.slot, label: seat.label } : undefined;
  };
  const fixedCoal = row.coal ?? (op.coalLock ? who.coal : undefined) ?? null;
  const coalOk = (c: Coal) => admin || !pvp || !fixedCoal || fixedCoal === c;
  const forOk = (f?: string) => admin || who.level === undefined || fitsSeat(f, who);
  switch (b.act) {
    case "rsvp": {
      if (!["yes", "maybe", "no"].includes(b.rsvp ?? "")) return { ok: false, error: "bad" };
      const freed = b.rsvp === "no" ? freeing() : undefined;
      row.rsvp = b.rsvp!;
      if (row.rsvp === "no") Object.assign(row, { flight: null, slot: null, aircraft: null });
      return { ok: true, row, freed, clearReserves: row.rsvp === "no" };
    }
    case "take": {
      const key = clip(b.flight, 64), slot = Number(b.slot);
      const seat = seats.find((s) => s.key === key);
      if (!seat || !Number.isInteger(slot) || slot < 0 || slot >= seat.size) return { ok: false, error: "bad" };
      if (!coalOk(seat.coal)) return { ok: false, error: "coal" };
      if (!forOk(seat.for)) return { ok: false, error: "reserved" };
      if (taken(key, slot)) return { ok: false, error: "taken" };
      const h = heldFor(key, slot);
      if (h && h.user !== who.id && !admin) return { ok: false, error: "held" };
      const freed = row.flight === key && row.slot === slot ? undefined : freeing();
      Object.assign(row, { flight: key, slot, rsvp: "yes", coal: pvp ? seat.coal : row.coal ?? seat.coal });
      return { ok: true, row, freed, takeHold: h && h.user === who.id ? h : undefined };
    }
    case "leave": {
      const freed = freeing();
      Object.assign(row, { flight: null, slot: null, aircraft: null });
      return { ok: true, row, freed };
    }
    case "reserve": {
      const key = clip(b.target, 64);
      const seat = seats.find((s) => s.key === key);
      if (!seat) return { ok: false, error: "bad" };
      if (b.on !== false && !coalOk(seat.coal)) return { ok: false, error: "coal" };
      if (b.on !== false && !forOk(seat.for)) return { ok: false, error: "reserved" };
      if (b.on !== false && pvp && !row.coal) row.coal = seat.coal;
      if (!row.rsvp || row.rsvp === "no") row.rsvp = "yes";
      return { ok: true, row, reserve: { target: key, on: b.on !== false } };
    }
    case "open": {
      const o = b.open ?? {};
      const coal = (b.coal === "red" ? "red" : "blue") as Coal;
      const pack = clip(o.pack, 40) || undefined;
      const rule = ruleOf(op, coal, pack);
      if (!rule) return { ok: false, error: "bad" };
      if (!coalOk(coal)) return { ok: false, error: "coal" };
      if (!forOk(rule.for)) return { ok: false, error: "reserved" };
      const opened = st.flights.filter((f) => (f.coal ?? "blue") === coal && (f.pack ?? "") === (pack ?? "")).length;
      if (rule.max != null && opened >= rule.max) return { ok: false, error: "full" };
      const aircraft = clip(o.aircraft, 40), name = clip(o.name, 40), task = clip(o.task, 40) || "Training", task2 = clip(o.task2, 40) || undefined, objective = clip(o.objective, 200) || undefined;
      const number = Math.floor(Number(o.number) || 0), size = Math.min(rule.perFlight, Math.max(1, Math.floor(Number(o.size) || rule.perFlight))), pos = Math.floor(Number(o.pos) || 1) - 1;
      if (!aircraft || !name || number < 1 || number > 9 || pos < 0 || pos >= size) return { ok: false, error: "bad" };
      if (rule.aircraft.length && !rule.aircraft.includes(aircraft)) return { ok: false, error: "bad" };
      const all: { name: string; number: number }[] = [...op.fixed, ...st.flights];
      if (all.some((f) => f.name.toLowerCase() === name.toLowerCase() && f.number === number)) return { ok: false, error: "taken" };
      const flight: ExtraFlight = { key: `o${Math.random().toString(36).slice(2, 9)}`, name, number, aircraft, task, size, by: who.id, coal, objective, pack, ...(task2 && task2 !== task ? { task2 } : {}) };
      const freed = freeing();
      Object.assign(row, { flight: flight.key, slot: pos, rsvp: "yes", coal: pvp ? coal : row.coal ?? coal });
      return { ok: true, row, flight, freed };
    }
    case "coal": {
      // PvP: the coalition is for good (only before any seat or reserve).
      const c = b.coal === "red" ? "red" : b.coal === "blue" ? "blue" : null;
      if (!c || !pvp || !op.coals.includes(c)) return { ok: false, error: "bad" };
      if (fixedCoal && fixedCoal !== c) return { ok: false, error: "coal" };
      row.coal = c;
      if (!row.rsvp) row.rsvp = "yes";
      return { ok: true, row };
    }
  }
  return { ok: false, error: "bad" };
}

/** The flight a fixed key or opened key points to (for labels). */
export const flightOf = (op: OpData, st: SignupState, key: string): (OpFlight | ExtraFlight) | undefined => op.fixed.find((f) => f.id === key) ?? st.flights.find((f) => f.key === key);
