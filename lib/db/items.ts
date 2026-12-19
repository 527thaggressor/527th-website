// Items hanging off an event (table event_items): reserves, debriefs, Bravo Zulu,
// Intel, meeting proposals, polls, ideas, votes, Tacview matches, notification
// settings. One generic store; each feature reads its own kinds.
import { db, now, newId, json, parse } from "./index.ts";

export type ItemKind =
  | "reserve" | "hold" | "debrief" | "feedback" | "bz" | "intel" | "post" | "tacmap" | "attend"
  | "proposal" | "poll" | "vote" | "idea" | "ideavote" | "live" | "hand" | "decision" | "action" | "notes"
  | "prefs" | "notified" | "dchan" | "allies" | "drive"
  /** Tacview statistics of the mission (lib/tacstats.ts) and the "Standard e parametri" (event "-"). */
  | "stats" | "params" | "testmode"
  /** Registro dei Tacview (lib/tacfile.ts): one per file loaded, ref = its SHA-256. */
  | "tacfile"
  /** Stats DCS (lib/dcsstats.ts): the sequence loaded and the answers of «Da verificare» ("dcs"), the
   *  Tacview statistics before the merge ("tacraw"), UCID → Discord id for every mission ("ucids", event "-"). */
  | "dcs" | "tacraw" | "ucids"
  /** NOTAM of the Pubblicazioni (lib/notam.ts), event "-", ref = its number. */
  | "notam"
  /** "Modifica volo" (lib/flight-edit.ts): a change of aircraft/task waiting for the editor, ref = flight key. */
  | "flightreq"
  /** "Assegna target" (lib/db/targets.ts): an element of the Intel map given to a flight, ref = flight key. */
  | "tgt";
export type Item<D = Record<string, unknown>> = { id: string; event: string; kind: ItemKind; owner: string | null; ref: string | null; data: D; at: string };

const toItem = <D,>(r: { id: string; event_id: string; kind: string; owner: string | null; ref: string | null; data: string; at: string }): Item<D> =>
  ({ id: r.id, event: r.event_id, kind: r.kind as ItemKind, owner: r.owner, ref: r.ref, data: parse<D>(r.data, {} as D), at: r.at });

export async function items<D = Record<string, unknown>>(event: string, kinds: ItemKind[]): Promise<Item<D>[]> {
  const k = await db();
  return (await k.selectFrom("event_items").selectAll().where("event_id", "=", event).where("kind", "in", kinds).orderBy("at").execute()).map((r) => toItem<D>(r));
}
/** Items of some kinds for many events at once (lists, the debrief bar). */
export async function itemsOf<D = Record<string, unknown>>(events: string[], kinds: ItemKind[]): Promise<Item<D>[]> {
  if (!events.length) return [];
  const k = await db();
  return (await k.selectFrom("event_items").selectAll().where("event_id", "in", events).where("kind", "in", kinds).execute()).map((r) => toItem<D>(r));
}
/** Items of some kinds across every event (the Registro dei Tacview). */
export async function itemsOfKind<D = Record<string, unknown>>(kinds: ItemKind[], ref?: string): Promise<Item<D>[]> {
  const k = await db();
  let q = k.selectFrom("event_items").selectAll().where("kind", "in", kinds);
  if (ref) q = q.where("ref", "=", ref);
  return (await q.orderBy("at").execute()).map((r) => toItem<D>(r));
}
export async function itemsBy<D = Record<string, unknown>>(owner: string, kinds: ItemKind[]): Promise<Item<D>[]> {
  const k = await db();
  return (await k.selectFrom("event_items").selectAll().where("owner", "=", owner).where("kind", "in", kinds).orderBy("at").execute()).map((r) => toItem<D>(r));
}
export async function addItem<D>(event: string, kind: ItemKind, owner: string | null, data: D, ref: string | null = null, id = newId()): Promise<Item<D>> {
  const k = await db();
  const at = now();
  await k.insertInto("event_items").values({ id, event_id: event, kind, owner, ref, data: json(data), at }).execute();
  return { id, event, kind, owner, ref, data, at };
}
export async function updateItem<D>(id: string, data: D, ref?: string | null) {
  const k = await db();
  await k.updateTable("event_items").set({ data: json(data), ...(ref !== undefined ? { ref } : {}) }).where("id", "=", id).execute();
}
export async function deleteItem(id: string) {
  const k = await db();
  await k.deleteFrom("event_items").where("id", "=", id).execute();
}
export async function deleteItems(event: string, kinds: ItemKind[], owner?: string, ref?: string) {
  const k = await db();
  let q = k.deleteFrom("event_items").where("event_id", "=", event).where("kind", "in", kinds);
  if (owner) q = q.where("owner", "=", owner);
  if (ref) q = q.where("ref", "=", ref);
  await q.execute();
}
/** Everything of one event (a mission deleted whole from the Registro dei Tacview). */
export async function deleteAllItems(event: string) {
  if (!event || event === "-") return;
  const k = await db();
  await k.deleteFrom("event_items").where("event_id", "=", event).execute();
}
/** One item per owner and kind (settings, a vote): replaced on write. */
export async function putOwn<D>(event: string, kind: ItemKind, owner: string, data: D, ref: string | null = null) {
  const k = await db();
  await k.transaction().execute(async (t) => {
    let q = t.deleteFrom("event_items").where("event_id", "=", event).where("kind", "=", kind).where("owner", "=", owner);
    q = ref == null ? q.where("ref", "is", null) : q.where("ref", "=", ref);
    await q.execute();
    await t.insertInto("event_items").values({ id: newId(), event_id: event, kind, owner, ref, data: json(data), at: now() }).execute();
  });
}
export async function getItem<D = Record<string, unknown>>(id: string): Promise<Item<D> | null> {
  const k = await db();
  const r = await k.selectFrom("event_items").selectAll().where("id", "=", id).executeTakeFirst();
  return r ? toItem<D>(r) : null;
}

/** Notification settings of a member (event "-"), all on by default. */
export type Prefs = { remind3h: boolean; remind: boolean; /** "Posto da scegliere" (Tommy 11/12). */ seat: boolean; /** "Iscrizione confermata" with the ATO line (Tommy 16/12). */ confirm: boolean; freed: boolean; updated: boolean; cancelled: boolean; debrief: boolean; feedback: boolean; medalTag: boolean; lang?: "it" | "en" };
/** The kinds of DM a member switches on or off. */
export type DmKind = Exclude<keyof Prefs, "lang">;
export const DEFAULT_PREFS: Prefs = { remind3h: true, remind: true, seat: true, confirm: true, freed: true, updated: true, cancelled: true, debrief: true, feedback: true, medalTag: true };
export async function myPrefs(owner: string): Promise<Prefs> {
  const it = (await itemsBy<Partial<Prefs>>(owner, ["prefs"]))[0];
  return { ...DEFAULT_PREFS, ...(it?.data ?? {}) };
}
/** Settings of many members at once (for the DMs). */
export async function prefsOf(owners: string[]): Promise<Record<string, Prefs>> {
  if (!owners.length) return {};
  const k = await db();
  const rows = await k.selectFrom("event_items").selectAll().where("event_id", "=", "-").where("kind", "=", "prefs").where("owner", "in", owners).execute();
  return Object.fromEntries(owners.map((o) => [o, { ...DEFAULT_PREFS, ...parse<Partial<Prefs>>(rows.find((r) => r.owner === o)?.data, {}) }]));
}
export const setPrefs = (owner: string, p: Prefs) => putOwn("-", "prefs", owner, p);
