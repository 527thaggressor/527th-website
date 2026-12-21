// The Intel map elements of an event live in event_maps, not in the events row (Supabase egress,
// Tommy 21/12/2026: a campaign Day with its map weighed 197 KB, read whole by every list of events).
// The row keeps the map without "els". A read without the elements marks the map "stored": saving it
// back as it is keeps the elements already in event_maps, as "stored" does for the picture.
import type { OpMap } from "../intel-map.ts";

type Obj = Record<string, unknown>;
type MapLike = Obj & { els?: unknown; stored?: boolean; ids?: unknown };

const mapOf = (o: Obj | undefined): MapLike | undefined => (o?.map && typeof o.map === "object" ? (o.map as MapLike) : undefined);
const visibleIds = (els: unknown) => (Array.isArray(els) ? (els as { id?: unknown; hid?: unknown }[]).filter((e) => e && !e.hid && typeof e.id === "string").map((e) => e.id as string) : []);

/** Takes the elements out of the draft's and the event's map (changing them in place) and returns them
 *  as JSON for event_maps; null when neither map has elements. The event's map keeps the ids of its
 *  visible elements, for "Assegna target". */
export function splitMaps(draft: Obj | undefined, op: Obj | undefined): { draft: string | null; op: string | null } | null {
  const dm = mapOf(draft), om = mapOf(op);
  if (!Array.isArray(dm?.els) && !Array.isArray(om?.els)) return null;
  const out = { draft: Array.isArray(dm?.els) ? JSON.stringify(dm!.els) : null, op: Array.isArray(om?.els) ? JSON.stringify(om!.els) : null };
  if (dm && Array.isArray(dm.els)) delete dm.els;
  if (om && Array.isArray(om.els)) { om.ids = visibleIds(om.els); delete om.els; }
  return out;
}

/** What a save writes: the row's draft and op without elements, and for each map the elements to store
 *  (JSON), null when it has none, or undefined to keep those already stored (a map read "stored"). */
export function prepareSave(draft: Obj, op: Obj | undefined): { draft: Obj; op: Obj | undefined; draftEls: string | null | undefined; opEls: string | null | undefined } {
  const d: Obj = { ...draft }, o: Obj | undefined = op ? { ...op } : undefined;
  const one = (holder: Obj | undefined, isOp: boolean): string | null | undefined => {
    const m = mapOf(holder);
    if (!m) return null;
    const { els, stored, ...rest } = m;
    if (stored) { holder!.map = rest; return undefined; }
    holder!.map = isOp ? { ...rest, ids: visibleIds(els) } : rest;
    return Array.isArray(els) ? JSON.stringify(els) : null;
  };
  const draftEls = one(d, false), opEls = one(o, true);
  return { draft: d, op: o, draftEls, opEls };
}

/** After reading a row: a map without elements gets an empty list and the "stored" mark. */
export function markStored(holder: Obj | undefined) {
  const m = mapOf(holder);
  if (m && !Array.isArray(m.els)) holder!.map = { ...m, els: [], stored: true };
}

/** Puts the stored elements back in a map read "stored". */
export function putEls(holder: Obj | undefined, json: string | null | undefined) {
  const m = mapOf(holder);
  if (!m?.stored) return;
  const { stored: _s, ...rest } = m;
  let els: unknown = [];
  try { els = json ? JSON.parse(json) : []; } catch { els = []; }
  holder!.map = { ...rest, els: Array.isArray(els) ? els : [] };
}

/** The visible element ids of an event's map, with or without its elements loaded. */
export const mapIds = (m: OpMap | undefined): string[] =>
  !m ? [] : m.stored ? (m.ids ?? []) : m.els.filter((e) => !e.hid).map((e) => e.id);
