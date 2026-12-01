// Events made with the "Nuovo evento" wizard. The row keeps the wizard's draft
// (to edit it again) and the event as the pages show it; only published ones
// reach the calendar.
import type { SquadEvent } from "../data.ts";
import { db, now, json, parse } from "./index.ts";

export type StoredEvent = { id: string; published: boolean; draft: Record<string, unknown>; event: SquadEvent; by: string | null; at: string };
type Data = { published?: boolean; draft?: Record<string, unknown>; event?: SquadEvent };

const fromRow = (r: { id: string; data: string; created_by: string | null; updated_at: string }): StoredEvent => {
  const d = parse<Data>(r.data, {});
  return { id: r.id, published: !!d.published, draft: d.draft ?? {}, event: { ...(d.event as SquadEvent), id: r.id }, by: r.created_by, at: r.updated_at };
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
  const old = await k.selectFrom("events").select("created_by").where("id", "=", e.id).executeTakeFirst();
  const row = { id: e.id, starts_at: e.event.date, title: e.event.title.slice(0, 200), data: json({ published: e.published, draft: e.draft, event: { ...e.event, id: e.id } }), created_by: old?.created_by ?? by, updated_at: now() };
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
