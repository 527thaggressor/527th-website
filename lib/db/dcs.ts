// Stats DCS in the database (Tommy 14/12/2026). Per mission: "dcs" = the sequence loaded from
// the <Mission>_Stats.json and the answers of «Da verificare»; "tacraw" = the Tacview statistics
// as computed, before the merge (to merge again when an answer or a file changes); "stats" = the
// merged statistics every page reads. For all missions: "ucids" (event "-") = UCID → Discord id.
import { items, addItem, updateItem, deleteItems } from "./items.ts";
import { statsItem, saveStats } from "./flight-stats.ts";
import type { MissionStats } from "../tacstats.ts";
import type { TacMap } from "../debrief.ts";
import type { DcsSubset } from "../dcsstats.ts";
import { mergeDcs, carryEdits, type Decisions } from "../dcs-merge.ts";

export type DcsItem = { sub: DcsSubset; dec: Decisions; by: string; at: string };

export async function ucidMap(): Promise<Record<string, string>> {
  return (await items<Record<string, string>>("-", ["ucids"]))[0]?.data ?? {};
}
/** Remember who each UCID is ("" forgets it). */
export async function saveUcids(add: Record<string, string>) {
  const it = (await items<Record<string, string>>("-", ["ucids"]))[0];
  const map = { ...(it?.data ?? {}) };
  let changed = false;
  for (const [u, id] of Object.entries(add)) { if (!/^[0-9a-f]{20,40}$/i.test(u)) continue; if (id) { if (map[u] !== id) { map[u] = id; changed = true; } } else if (map[u]) { delete map[u]; changed = true; } }
  if (!changed) return map;
  if (it) await updateItem(it.id, map); else await addItem("-", "ucids", null, map);
  return map;
}

export async function dcsItem(event: string) { return (await items<DcsItem>(event, ["dcs"]))[0] ?? null; }
export async function tacRaw(event: string) { return (await items<MissionStats>(event, ["tacraw"]))[0] ?? null; }
async function setTacRaw(event: string, st: MissionStats | null) {
  const it = await tacRaw(event);
  if (!st) { if (it) await deleteItems(event, ["tacraw"]); return; }
  if (it) await updateItem(it.id, st); else await addItem(event, "tacraw", null, st);
}

/** Merge again from the saved pieces: Tacview (as computed) + Stats DCS + answers; the edits on the old statistics stay. */
export async function remerge(event: string, opts: { tac?: MissionStats | null; dcs?: DcsItem | null; by: string }) {
  const cur = await statsItem(event);
  const raw = await tacRaw(event);
  const tac = opts.tac !== undefined ? opts.tac : raw?.data ?? (cur && !cur.data.dcs ? cur.data : null);
  const di = opts.dcs !== undefined ? opts.dcs : (await dcsItem(event))?.data ?? null;
  if (!di) {
    // No DCS any more: back to the Tacview alone.
    await setTacRaw(event, null);
    if (tac) await saveStats(event, carryEdits(cur?.data, { ...tac, dcs: undefined, review: undefined }));
    return { stats: tac, people: [], crew: {} };
  }
  await setTacRaw(event, tac);
  const tm = (await items<TacMap>(event, ["tacmap"]))[0]?.data;
  const ucids = await ucidMap();
  const r = mergeDcs(tac, di.sub, { tac: (n) => tm?.map[n] ?? "", ucid: (u) => ucids[u] ?? "" }, di.dec, { by: di.by, at: di.at });
  await saveStats(event, carryEdits(cur?.data, r.stats));
  void opts.by;
  return r;
}

export async function saveDcs(event: string, d: DcsItem) {
  const it = await dcsItem(event);
  if (it) await updateItem(it.id, d); else await addItem(event, "dcs", null, d);
}
export async function dropDcs(event: string) { await deleteItems(event, ["dcs"]); }
