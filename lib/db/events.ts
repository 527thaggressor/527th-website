// Events made with the "Nuovo evento" wizard. The row keeps the wizard's draft
// (to edit it again) and the event as the pages show it; only published ones
// reach the calendar.
import type { SquadEvent } from "../data.ts";
import { db, now, json, parse } from "./index.ts";
import { STORED_IMAGE } from "../event-image.ts";
import { markStored, prepareSave, putEls } from "./event-maps.ts";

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
  /** A copy made by "Ripeti" in Crea evento: announced on Discord only 2 weeks ahead (Tommy 19/12). */
  series?: boolean;
  /** Made from an old Tacview in the admin panel ("Importa Tacview"): never announced. */
  imported?: boolean;
  /** "Posto da scegliere" (Tommy 11/12): DM reminders sent, per pilot. */
  seatDm?: Record<string, import("../seat-nudge.ts").NudgeState> };
export type StoredEvent = { id: string; published: boolean; draft: Record<string, unknown>; event: SquadEvent; meta: EventMeta; by: string | null; at: string };
type Data = { published?: boolean; draft?: Record<string, unknown>; event?: SquadEvent; meta?: EventMeta };

const fromRow = (r: { id: string; data: string; created_by: string | null; updated_at: string }): StoredEvent => {
  const d = parse<Data>(r.data, {});
  markStored(d.draft);
  markStored(d.event?.op as Record<string, unknown> | undefined);
  return { id: r.id, published: !!d.published, draft: d.draft ?? {}, event: { ...(d.event as SquadEvent), id: r.id, ...(d.meta?.test ? { test: true } : {}) }, meta: d.meta ?? {}, by: r.created_by, at: r.updated_at };
};

export { STORED_IMAGE, hasSiteImage } from "../event-image.ts";

/** The picture (data: URL) of an event, or null. */
export async function eventImage(id: string): Promise<string | null> {
  const k = await db();
  return (await k.selectFrom("event_images").select("data").where("event_id", "=", id).executeTakeFirst())?.data ?? null;
}

/** Every event, without the picture and the Intel map elements. `since` (a date, YYYY-MM-DD):
 *  only the events that start from that day on. */
export async function listEvents(opts: { since?: string } = {}): Promise<StoredEvent[]> {
  const k = await db();
  let q = k.selectFrom("events").selectAll();
  if (opts.since) q = q.where("starts_at", ">=", opts.since);
  return (await q.orderBy("starts_at").execute()).map(fromRow);
}

// The list for the pages, the calendars and the sign-ups, kept in memory (Supabase egress, 21/12/2026):
// read again only when an event was saved (count and last change of the table), at most every 15 s,
// and in any case after 10 minutes (Discord links and reminders change the row without a new date).
let memo: { ver: string; checked: number; read: number; list: StoredEvent[] } | null = null;
export async function listEventsCached(): Promise<StoredEvent[]> {
  const t = Date.now();
  if (memo && t - memo.checked < 15_000 && t - memo.read < 600_000) return memo.list;
  const k = await db();
  const v = await k.selectFrom("events").select([(e) => e.fn.countAll().as("n"), (e) => e.fn.max("updated_at").as("at")]).executeTakeFirst();
  const ver = `${v?.n ?? 0}|${v?.at ?? ""}`;
  if (memo && memo.ver === ver && t - memo.read < 600_000) { memo.checked = t; return memo.list; }
  const list = await listEvents();
  memo = { ver, checked: t, read: t, list };
  return list;
}
const forget = () => { memo = null; };

/** One event; `image` puts the picture back in the draft (only the wizard needs it); `maps` the Intel map
 *  elements, of the draft and the event (true) or of the event only ("op"). */
export async function getEvent(id: string, opts: { image?: boolean; maps?: boolean | "op" } = {}): Promise<StoredEvent | null> {
  const k = await db();
  const r = await k.selectFrom("events").selectAll().where("id", "=", id).executeTakeFirst();
  if (!r) return null;
  const e = fromRow(r);
  if (opts.image && e.draft.image === STORED_IMAGE) e.draft = { ...e.draft, image: (await eventImage(id)) ?? "" };
  if (opts.maps) await loadMaps(e, opts.maps === "op");
  return e;
}

/** Puts the Intel map elements back in an event read without them. */
export async function loadMaps(e: StoredEvent, opOnly = false) {
  const op = e.event.op as unknown as Record<string, unknown> | undefined;
  const need = !!(op?.map as { stored?: boolean } | undefined)?.stored || (!opOnly && !!(e.draft.map as { stored?: boolean } | undefined)?.stored);
  if (!need) return;
  await ready();
  const k = await db();
  const r = opOnly
    ? await k.selectFrom("event_maps").select(["op"]).where("event_id", "=", e.id).executeTakeFirst()
    : await k.selectFrom("event_maps").select(["draft", "op"]).where("event_id", "=", e.id).executeTakeFirst();
  putEls(op, r?.op);
  if (!opOnly) putEls(e.draft, (r as { draft?: string | null } | undefined)?.draft);
}

/** event_images comes with a migration the sync runs: right after a deploy it may not be there yet. */
let migrated = false;
async function ready() {
  if (migrated) return;
  await (await import("./migrations.ts")).migrate();
  migrated = true;
}

export async function saveEvent(e: { id: string; published: boolean; draft: Record<string, unknown>; event: SquadEvent }, by: string) {
  forget();
  await ready();
  const k = await db();
  const old = await k.selectFrom("events").select(["created_by", "data"]).where("id", "=", e.id).executeTakeFirst();
  const meta = parse<Data>(old?.data, {}).meta;   // the Discord links survive an edit
  // The picture goes to event_images; "stored" (an edit that didn't load it) keeps the one there.
  const img = e.draft.image;
  // The Intel map elements go to event_maps; a map read "stored" keeps the ones there.
  const sp = prepareSave(e.draft, e.event.op as unknown as Record<string, unknown> | undefined);
  const draft = typeof img === "string" && img.startsWith("data:") ? { ...sp.draft, image: STORED_IMAGE } : sp.draft;
  const event = { ...e.event, ...(sp.op ? { op: sp.op as unknown as SquadEvent["op"] } : {}), id: e.id, test: undefined };
  const at = now();
  const row = { id: e.id, starts_at: e.event.date, title: e.event.title.slice(0, 200), data: json({ published: e.published, draft, event, meta }), created_by: old?.created_by ?? by, updated_at: at };
  await k.transaction().execute(async (t) => {
    await t.deleteFrom("events").where("id", "=", e.id).execute();
    await t.insertInto("events").values(row).execute();
    if (sp.draftEls !== undefined || sp.opEls !== undefined) {
      const was = sp.draftEls === undefined || sp.opEls === undefined ? await t.selectFrom("event_maps").select(["draft", "op"]).where("event_id", "=", e.id).executeTakeFirst() : undefined;
      const m = { draft: sp.draftEls === undefined ? was?.draft ?? null : sp.draftEls, op: sp.opEls === undefined ? was?.op ?? null : sp.opEls };
      await t.deleteFrom("event_maps").where("event_id", "=", e.id).execute();
      if (m.draft || m.op) await t.insertInto("event_maps").values({ event_id: e.id, ...m, updated_at: at }).execute();
    }
    if (img === STORED_IMAGE) return;
    await t.deleteFrom("event_images").where("event_id", "=", e.id).execute();
    if (typeof img === "string" && img.startsWith("data:")) await t.insertInto("event_images").values({ event_id: e.id, data: img, updated_at: at }).execute();
  });
}

export async function deleteEvent(id: string) {
  forget();
  await ready();
  const k = await db();
  await k.transaction().execute(async (t) => {
    for (const tb of ["event_signups", "event_flights", "event_files", "event_images", "event_maps"] as const) await t.deleteFrom(tb).where("event_id", "=", id).execute();
    await t.deleteFrom("events").where("id", "=", id).execute();
  });
}

/** Updates the Discord links of an event without touching the rest. */
export async function setEventMeta(id: string, patch: EventMeta) {
  forget();
  const k = await db();
  const r = await k.selectFrom("events").select("data").where("id", "=", id).executeTakeFirst();
  if (!r) return;
  const d = parse<Data>(r.data, {});
  await k.updateTable("events").set({ data: json({ ...d, meta: { ...d.meta, ...patch } }) }).where("id", "=", id).execute();
}
