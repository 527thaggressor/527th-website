// Coalition-only files of events not over yet: hidden in the Hangar too (Tommy 6/12:
// the other coalition's files are classified until the end of the mission).
import { unstable_cache } from "next/cache";

type Locked = { paths: string[]; pvp: boolean; op: { editor?: string; seeAll?: import("../ops.ts").SeeAll } };
async function read(): Promise<Locked[]> {
  if (!process.env.DATABASE_URL) return [];
  const [{ listEvents }, { isOver }] = await Promise.all([import("./events.ts"), import("../ops.ts")]);
  return (await listEvents()).flatMap((e) => (e.event.op && !isOver(e.event.date, e.event.op.hours)
    ? [{ paths: e.event.op.files.filter((f) => f.vis !== "all").map((f) => f.path), pvp: e.event.op.coals.length > 1, op: { editor: e.event.op.editor, seeAll: e.event.op.seeAll } }] : []));
}
const cached = unstable_cache(read, ["locked-paths-v2"], { revalidate: 60 });
/** FTP paths a member can't see in the Hangar now. Officers and warrants: only the PvP ones they don't see all of (Tommy 7/12). */
export async function lockedPaths(level: string, id = ""): Promise<Set<string>> {
  try {
    const list = await cached();
    if (!["officer", "warrant"].includes(level)) return new Set(list.flatMap((x) => x.paths));
    const { seesAll } = await import("../ops.ts");
    return new Set(list.filter((x) => x.pvp && !seesAll(x.op, { id, level })).flatMap((x) => x.paths));
  } catch { return new Set(); }
}
