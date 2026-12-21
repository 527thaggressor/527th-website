import type { Intel } from "./debrief.ts";
import type { Session } from "./session.ts";

type Day = { id: string; event: { date: string; op?: { coals: unknown[]; hours?: number | null } & Record<string, unknown> } };

/** The Intel of a campaign that this person may read. PvP: each coalition's Intel is classified
 *  for the other one until the whole campaign is over (Tommy 6/12); both sides only for an editor
 *  of the campaign or who is on a day's "Vede tutto" list, officers and warrants included (Tommy 7/12). */
export async function visibleIntel(days: Day[], s: Session) {
  const [{ isOver }, it, { readSignups }, { viewer }] = await Promise.all([import("./ops.ts"), import("./db/items.ts"), import("./db/signups.ts"), import("./see-all.ts")]);
  const pvp = days.some((d) => (d.event.op?.coals.length ?? 0) > 1);
  const ended = days.every((d) => isOver(d.event.date, d.event.op?.hours));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const seeAll = pvp && !ended ? (await Promise.all(days.map((d) => viewer(d.event.op as any, s)))).some((v) => v.all) : true;
  let mine: string | null = null;
  if (pvp && !ended && !seeAll) for (const d of days) { const r = (await readSignups(d.id)).rows.find((x) => x.id === s.id && x.coal); if (r) { mine = r.coal!; break; } }
  const all = (await it.itemsOf<Intel>(days.map((d) => d.id), ["intel"])).map((i) => ({ id: i.id, at: i.at, ...i.data }));
  const intel = all.filter((x) => !pvp || ended || seeAll || x.coal === mine);
  return { pvp, ended, intel, hidden: all.length - intel.length };
}

type Sess = { id: string; name?: string; level: string };
/** An event's Intel map as this person sees it (the same rules as the event page): in PvP, until the mission is
 *  over, only the shared elements and those of his coalition; the editor and "Vede tutto" see everything. */
export async function mapAs(e: import("./db/events.ts").StoredEvent, s: Sess) {
  const [{ isOver }, { mapFor }, { readSignups }, { viewer }] = await Promise.all([import("./ops.ts"), import("./intel-map.ts"), import("./db/signups.ts"), import("./see-all.ts")]);
  const op = e.event.op;
  if (!op?.map?.on) return undefined;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const v = await viewer(op as any, s as any);
  const all = op.coals.length < 2 || isOver(e.event.date, op.hours) || v.all;
  const row = all ? undefined : (await readSignups(e.id)).rows.find((r) => r.id === s.id);
  const coal = row?.coal === "red" || row?.coal === "blue" ? row.coal : op.coals.length < 2 ? op.coals[0] : null;
  return mapFor(op.map, coal, all);
}
