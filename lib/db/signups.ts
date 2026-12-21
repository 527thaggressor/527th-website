// Event sign-ups made on the site: attendance, reserve, the slot taken in a flight,
// and the flights members open in dynamic-slot events.
import { db, now } from "./index.ts";

export type SignupRow = { id: string; name: string; rsvp: string; reserve: boolean; flight: string | null; slot: number | null; aircraft: string | null; coal?: string | null; /** Squadron level from the Discord roles, only in the Discord announcement. */ lvl?: string; /** Last change of the row (the "Ci sono" for who has no seat). */ at?: string };
export type ExtraFlight = { key: string; name: string; number: number; aircraft: string; task: string; size: number; by: string; coal?: string; objective?: string; pack?: string; task2?: string };
export type SignupState = { rows: SignupRow[]; flights: ExtraFlight[] };

export async function readSignups(event: string): Promise<SignupState> {
  const k = await db();
  const [rows, flights] = await Promise.all([
    k.selectFrom("event_signups").selectAll().where("event_id", "=", event).orderBy("updated_at").execute(),
    k.selectFrom("event_flights").selectAll().where("event_id", "=", event).orderBy("at").execute(),
  ]);
  return {
    rows: rows.map((r) => ({ id: r.discord_id, name: r.name, rsvp: r.rsvp, reserve: Number(r.reserve) === 1, flight: r.flight, slot: r.slot == null ? null : Number(r.slot), aircraft: r.aircraft, coal: r.coal ?? null, at: new Date(r.updated_at as string).toISOString() })),
    flights: flights.map((f) => ({ key: f.fkey, name: f.name, number: Number(f.number), aircraft: f.aircraft, task: f.task, size: Number(f.size), by: f.by_id, coal: f.coal ?? undefined, objective: f.objective ?? undefined, pack: (f as { pack?: string | null }).pack ?? undefined, task2: (f as { task2?: string | null }).task2 ?? undefined })),
  };
}

/** Writes one pilot's row (a slot already taken makes the database refuse it). */
export async function writeSignup(event: string, r: SignupRow, flight?: ExtraFlight) {
  const k = await db();
  const at = now();
  await k.transaction().execute(async (t) => {
    if (flight) await t.insertInto("event_flights").values({ event_id: event, fkey: flight.key, name: flight.name, number: flight.number, aircraft: flight.aircraft, task: flight.task, size: flight.size, by_id: flight.by, at, coal: flight.coal ?? null, objective: flight.objective ?? null, ...(flight.pack ? { pack: flight.pack } : {}), ...(flight.task2 ? { task2: flight.task2 } : {}) }).execute();
    await t.deleteFrom("event_signups").where("event_id", "=", event).where("discord_id", "=", r.id).execute();
    await t.insertInto("event_signups").values({ event_id: event, discord_id: r.id, name: r.name, rsvp: r.rsvp, reserve: r.reserve ? 1 : 0, flight: r.flight, slot: r.slot, aircraft: r.aircraft, coal: r.coal ?? null, updated_at: at }).execute();
    // A flight opened on the site and now empty goes away.
    const mine = await t.selectFrom("event_flights").select("fkey").where("event_id", "=", event).execute();
    for (const f of mine) {
      const used = await t.selectFrom("event_signups").select("discord_id").where("event_id", "=", event).where("flight", "=", f.fkey).limit(1).executeTakeFirst();
      if (!used) await t.deleteFrom("event_flights").where("event_id", "=", event).where("fkey", "=", f.fkey).execute();
    }
  });
}

/** "Modifica volo" (Tommy 14/12): changes a flight opened on the site. */
export async function updateFlight(event: string, key: string, p: Partial<ExtraFlight>) {
  const set: Record<string, string | number | null> = {};
  for (const k of ["name", "number", "aircraft", "task", "size"] as const) if (p[k] !== undefined) set[k] = p[k] as string | number;
  if (p.objective !== undefined) set.objective = p.objective || null;
  if (p.task2 !== undefined) set.task2 = p.task2 || null;
  if (!Object.keys(set).length) return;
  const k = await db();
  await k.updateTable("event_flights").set(set).where("event_id", "=", event).where("fkey", "=", key).execute();
}

/** How many pilots said "yes" to each event (for the archive of past events). */
export async function yesCounts(events: string[]): Promise<Record<string, number>> {
  if (!events.length) return {};
  const k = await db();
  const rows = await k.selectFrom("event_signups").select(["event_id"]).select((eb) => eb.fn.countAll<number>().as("n"))
    .where("event_id", "in", events).where("rsvp", "=", "yes").groupBy("event_id").execute();
  return Object.fromEntries(rows.map((r) => [r.event_id, Number(r.n)]));
}

/** Events someone said "yes" to (site and Discord sign-ups). */
export async function myYes(discordId: string): Promise<string[]> {
  const k = await db();
  return (await k.selectFrom("event_signups").select("event_id").where("discord_id", "=", discordId).where("rsvp", "=", "yes").execute()).map((r) => r.event_id);
}
