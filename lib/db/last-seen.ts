// Last visit of every signed-in member (Tommy, 7/12/2026): shown only to officers
// in Pannello admin > Membri. Written at most once every 5 minutes per person.
import { db, dbReady } from "./index.ts";

export const SEEN_EVERY = 5 * 60e3;
const recent = new Map<string, number>();   // per server instance: skips the database between writes
const counted = new Map<string, string>();  // per server instance: the last day already noted for each person

/** Notes that this member is on the site now. Never throws. */
export async function touchLastSeen(id: string, t = Date.now()): Promise<void> {
  if (!dbReady() || !id || t - (recent.get(id) ?? 0) < SEEN_EVERY) return;
  recent.set(id, t);
  const at = new Date(t).toISOString(), cutoff = new Date(t - SEEN_EVERY).toISOString();
  try {
    const k = await db();
    // "Giorni sul sito" (8/12/2026): one row per day with a visit; a second insert the same day fails, fine.
    const day = at.slice(0, 10);
    if (counted.get(id) !== day) { counted.set(id, day); await k.insertInto("visit_days").values({ discord_id: id, day }).execute().catch(() => {}); }
    const r = await k.updateTable("last_seen").set({ at }).where("discord_id", "=", id).where("at", "<", cutoff).executeTakeFirst();
    if (Number(r.numUpdatedRows) > 0) return;
    // No row updated: either first visit (insert) or written less than 5 minutes ago (insert fails, fine).
    await k.insertInto("last_seen").values({ discord_id: id, at }).execute().catch(() => {});
  } catch { recent.delete(id); }
}

/** discord id → ISO time of the last visit. */
export async function readLastSeen(): Promise<Record<string, string>> {
  if (!dbReady()) return {};
  const k = await db();
  return Object.fromEntries((await k.selectFrom("last_seen").selectAll().execute()).map((r) => [r.discord_id, r.at]));
}

export type Visits = { first: string; days: number };
/** discord id → first day on the site and number of days with a visit. */
export async function readVisits(): Promise<Record<string, Visits>> {
  if (!dbReady()) return {};
  const k = await db();
  const rows = await k.selectFrom("visit_days").select(["discord_id", (e) => e.fn.min("day").as("first"), (e) => e.fn.countAll().as("n")]).groupBy("discord_id").execute();
  return Object.fromEntries(rows.map((r) => [r.discord_id, { first: String(r.first), days: Number(r.n) }]));
}
