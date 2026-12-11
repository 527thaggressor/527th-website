// Events made with the "Nuovo evento" wizard. The row keeps the wizard's draft
// (to edit it again) and the event as the pages show it; only published ones
// reach the calendar.
import type { SquadEvent } from "../data.ts";
import { db, now, json, parse } from "./index.ts";

/** Where the event lives on Discord: the announcement, the server event, the reminder already sent. */
export type EventMeta = { channel?: string; message?: string; guildEvent?: string; reminded?: string; closed?: string; dm15?: string; dm3h?: string; debriefDm?: string;
  /** The announcement was deleted by hand on Discord: never posted again by itself, only with "Ripubblica" (Tommy 6/12). */
  removed?: boolean;
  /** One announcement per channel (Tommy 7/12): channel id → message, or removed by hand. `channel`/`message`/`removed` above are the first one, kept for older events. */
  posts?: Record<string, { message?: string; removed?: boolean; thread?: string }>;
  /** Title at the last Discord update (to rename the threads). */
  title?: string;
  /** Test event (Tommy 8/12): stays on the site, never counts for statistics, attendance, medals. Kept here so an edit never loses it. */
  test?: boolean;
  /** Made from an old Tacview in the admin panel ("Importa Tacview"): never announced. */
  imported?: boolean;
  /** "Posto da scegliere" (Tommy 11/12): DM reminders sent, per pilot. */
  seatDm?: Record<string, import("../seat-nudge.ts").NudgeState> };
export type StoredEvent = { id: string; published: boolean; draft: Record<string, unknown>; event: SquadEvent; meta: EventMeta; by: string | null; at: string };
type Data = { published?: boolean; draft?: Record<string, unknown>; event?: SquadEvent; meta?: EventMeta };

const fromRow = (r: { id: string; data: string; created_by: string | null; updated_at: string }): StoredEvent => {
  const d = parse<Data>(r.data, {});
  return { id: r.id, published: !!d.published, draft: d.draft ?? {}, event: { ...(d.event as SquadEvent), id: r.id, ...(d.meta?.test ? { test: true } : {}) }, meta: d.meta ?? {}, by: r.created_by, at: r.updated_at };
};

export async function listEvents(): Promise<StoredEvent[]> {
  const k = await db();
  return (await k.selectFrom("events").selectAll().orderBy("starts_at").execute()).map(fromRow);
}

export async function getEvent(id: string): Promise<StoredEvent | null> {
  const k = await db();
  const r = await k.selectFrom("events").selectAll().where("id", "=", id).executeTakeFirst();
  return r ? fromRow(r) : null;
}

export async function saveEvent(e: { id: string; published: boolean; draft: Record<string, unknown>; event: SquadEvent }, by: string) {
  const k = await db();
  const old = await k.selectFrom("events").select(["created_by", "data"]).where("id", "=", e.id).executeTakeFirst();
  const meta = parse<Data>(old?.data, {}).meta;   // the Discord links survive an edit
  const row = { id: e.id, starts_at: e.event.date, title: e.event.title.slice(0, 200), data: json({ published: e.published, draft: e.draft, event: { ...e.event, id: e.id, test: undefined }, meta }), created_by: old?.created_by ?? by, updated_at: now() };
  await k.transaction().execute(async (t) => {
    await t.deleteFrom("events").where("id", "=", e.id).execute();
    await t.insertInto("events").values(row).execute();
  });
}

export async function deleteEvent(id: string) {
  const k = await db();
  await k.transaction().execute(async (t) => {
    for (const tb of ["event_signups", "event_flights", "event_files"] as const) await t.deleteFrom(tb).where("event_id", "=", id).execute();
    await t.deleteFrom("events").where("id", "=", id).execute();
  });
}

/** Updates the Discord links of an event without touching the rest. */
export async function setEventMeta(id: string, patch: EventMeta) {
  const k = await db();
  const r = await k.selectFrom("events").select("data").where("id", "=", id).executeTakeFirst();
  if (!r) return;
  const d = parse<Data>(r.data, {});
  await k.updateTable("events").set({ data: json({ ...d, meta: { ...d.meta, ...patch } }) }).where("id", "=", id).execute();
}
