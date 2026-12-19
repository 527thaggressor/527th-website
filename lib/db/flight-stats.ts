// Statistics in the database (Tommy 8/12/2026): one "stats" item per mission with
// what the Tacview(s) gave and the corrections of the editor and the admins, the
// "Standard e parametri" in event "-", and the squadron's flight log built from
// all the missions that count (published, not cancelled, not a test).
import { unstable_cache, revalidateTag } from "next/cache";
import { after } from "next/server";
import { items, addItem, updateItem, type Item } from "./items.ts";
import type { MissionStats } from "../tacstats.ts";
import type { TacMap, Debrief } from "../debrief.ts";
import type { StoredParams, Params } from "../stats-params.ts";
import { buildLog, type FlightLog, type MissionInput, type LogPilot } from "../flight-log.ts";

export const STATS_TAG = "flight-stats";
/** Something that counts for the statistics changed: the pages refresh, and the squadron's flight
 *  log is built again at the next read (see flightLog). */
export const touchStats = () => {
  try { revalidateTag(STATS_TAG); } catch { /* outside a request */ }
  try { after(markStats); } catch { void markStats(); }   // outside a request (scripts): at once
};
const LOG = "flight.log", LOG_V = "flight.log.v", LOG_BUILT = "flight.log.built";
async function markStats() {
  try { await (await import("./snapshots.ts")).saveSnapshot(LOG_V, new Date().toISOString()); } catch { /* database down: the day-old rule rebuilds it */ }
}

export async function statsItem(event: string): Promise<Item<MissionStats> | null> {
  return (await items<MissionStats>(event, ["stats"]))[0] ?? null;
}
/** One mission's statistics for the pages that only read them (Greenie popup, mission tab): kept
 *  until a change (touchStats), so a click doesn't read the whole mission again (17/12/2026). */
export const cachedStats = (event: string) =>
  unstable_cache(async () => (await statsItem(event))?.data ?? null, ["stats-item", event], { revalidate: 86400, tags: [STATS_TAG] })();
export async function saveStats(event: string, stats: MissionStats) {
  const it = await statsItem(event);
  if (it) await updateItem(it.id, stats); else await addItem(event, "stats", null, stats);
  touchStats();
}

export async function readParams(): Promise<StoredParams> {
  const it = (await items<StoredParams>("-", ["params"]))[0];
  return { values: it?.data.values ?? {}, log: it?.data.log ?? [] };
}
export async function writeParams(p: StoredParams) {
  const it = (await items<StoredParams>("-", ["params"]))[0];
  if (it) await updateItem(it.id, p); else await addItem("-", "params", null, p);
  touchStats();
}
/** "Modalità testing" (Tommy 8/12): on = test events count and demo statistics fill every page, to show the site; off = only the real missions. */
export type TestMode = { on: boolean; by?: string; at?: string };
export async function readTestMode(): Promise<TestMode> {
  const it = (await items<TestMode>("-", ["testmode"]))[0];
  return { on: !!it?.data.on, by: it?.data.by, at: it?.data.at };
}
export async function writeTestMode(t: TestMode) {
  const it = (await items<TestMode>("-", ["testmode"]))[0];
  if (it) await updateItem(it.id, t); else await addItem("-", "testmode", null, t);
  touchStats();
}
export const testMode = unstable_cache(readTestMode, ["test-mode"], { revalidate: 3600, tags: [STATS_TAG] });

export const params = unstable_cache(async (): Promise<Params> => (await readParams()).values, ["stats-params"], { revalidate: 3600, tags: [STATS_TAG] });

/** The mission type each pilot flew: their debrief's (if the flight changed it), else the flight's (Tommy 8/12). */
async function tasksOf(event: string, op: NonNullable<import("../data.ts").SquadEvent["op"]>, tm: TacMap | undefined) {
  const { readOpState } = await import("./op.ts");
  const st = await readOpState(event).catch(() => ({ rows: [], flights: [] }) as unknown as Awaited<ReturnType<typeof readOpState>>);
  const debs = await items<Debrief>(event, ["debrief"]);
  const flightTask = (key: string) => debs.find((d) => d.ref === key)?.data.task || op.fixed.find((f) => f.id === key)?.task || st.flights.find((f) => f.key === key)?.task || tm?.made?.[key]?.task || "";
  return (id: string) => {
    const key = st.rows.find((r) => r.id === id && r.flight && !r.flight.startsWith("s:"))?.flight ?? tm?.flights?.[id];
    return key ? flightTask(key) : "";
  };
}

async function readLog(): Promise<FlightLog> {
  const { listEvents } = await import("./events.ts");
  const { pilots } = await import("../data.ts");
  const { itemsOf } = await import("./items.ts");
  const mode = await readTestMode().catch(() => ({ on: false }));
  const evs = (await listEvents()).filter((e) => e.published && !e.event.cancelled && (mode.on || !e.meta.test) && e.event.op);
  const all = await itemsOf<MissionStats | TacMap>(evs.map((e) => e.id), ["stats", "tacmap"]);
  const ps = await pilots().catch(() => []);
  const members: LogPilot[] = ps.map((p) => ({ id: p.discordId, name: p.callsign, modex: p.modex ?? undefined, slug: p.slug, avatar: p.avatar, cadet: p.level === "cadet" }));
  const inputs: MissionInput[] = [];
  for (const e of evs) {
    const st = all.find((i) => i.event === e.id && i.kind === "stats")?.data as MissionStats | undefined;
    if (!st?.sorties) continue;
    const tm = all.find((i) => i.event === e.id && i.kind === "tacmap")?.data as TacMap | undefined;
    const op = e.event.op!;
    inputs.push({ event: { id: e.id, title: e.event.title, date: e.event.date, kind: op.kind, campaign: op.campaign?.name, day: op.campaign?.day }, stats: st, map: tm?.map ?? {}, crew: tm?.crew, task: await tasksOf(e.id, op, tm) });
  }
  if (mode.on) inputs.push(...(await import("../demo-stats.ts")).demoMissions(members));
  inputs.sort((a, b) => Date.parse(a.event.date) - Date.parse(b.event.date));
  return buildLog(inputs, members, (await readParams().catch(() => ({ values: {} }))).values);
}
// The squadron's flight log (Supabase egress, Tommy 17/12/2026): building it reads every mission's
// statistics (100–600 KB each), so it is built only when a Tacview or a correction changes them
// (touchStats), or once a day at most, and saved; each server keeps it in memory between reads.
let mem: { v: string; log: FlightLog } | null = null;
const DAY = 864e5;
export async function flightLog(): Promise<FlightLog> {
  const k = await (await import("./index.ts")).db();
  const marks = await k.selectFrom("snapshots").select(["source", "data", "fetched_at"]).where("source", "in", [LOG_V, LOG_BUILT]).execute();
  const v = marks.find((m) => m.source === LOG_V)?.data ?? "0";
  const built = marks.find((m) => m.source === LOG_BUILT);
  const fresh = built?.data === v && Date.now() - Date.parse(built.fetched_at) < DAY;
  if (fresh && mem?.v === `${v}|${built!.fetched_at}`) return mem.log;
  const snaps = await import("./snapshots.ts");
  if (fresh) {
    const s = await snaps.readSnapshot(LOG).catch(() => null);
    if (s) { const log = JSON.parse(s.data) as FlightLog; mem = { v: `${v}|${built!.fetched_at}`, log }; return log; }
  }
  const log = await readLog();
  try {
    await snaps.saveSnapshot(LOG, JSON.stringify(log));
    await snaps.saveSnapshot(LOG_BUILT, v);
    const b = await snaps.readSnapshot(LOG_BUILT);
    mem = { v: `${v}|${b?.fetched_at ?? ""}`, log };
  } catch { /* not saved: built again next time */ }
  return log;
}
