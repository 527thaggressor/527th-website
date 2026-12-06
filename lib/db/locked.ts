// Coalition-only files of events not over yet: hidden in the Hangar too (Tommy 6/12:
// the other coalition's files are classified until the end of the mission).
import { unstable_cache } from "next/cache";

async function read(): Promise<string[]> {
  if (!process.env.DATABASE_URL) return [];
  const [{ listEvents }, { isOver }] = await Promise.all([import("./events.ts"), import("../ops.ts")]);
  return (await listEvents()).flatMap((e) => (e.event.op && !isOver(e.event.date, e.event.op.hours) ? e.event.op.files.filter((f) => f.vis !== "all").map((f) => f.path) : []));
}
const cached = unstable_cache(read, ["locked-paths"], { revalidate: 60 });
/** FTP paths a non-staff member can't see in the Hangar now. */
export async function lockedPaths(level: string): Promise<Set<string>> {
  if (["officer", "warrant"].includes(level)) return new Set();
  try { return new Set(await cached()); } catch { return new Set(); }
}
