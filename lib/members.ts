// Who is in the squadron right now, from the copy of the Discord member list
// that the sync saves every 10 minutes (Tommy, 6/12/2026). A role given or
// taken away on Discord counts on the site within 10 minutes, also for members
// already signed in: their cookie keeps the level of the sign-in, so every
// request checks it again here.
import { unstable_cache } from "next/cache";
import type { Member } from "./discord.ts";
import { levelOf } from "./departures.ts";
export { levelOf, nameOf, departures, type Departure } from "./departures.ts";

export const MEMBERS_TAG = "discord-members";

/** id → level, from the last saved copy; null when there is no copy (no database, first run). */
async function read(): Promise<Record<string, string> | null> {
  if (!process.env.DATABASE_URL) return null;
  const s = await (await import("./db/snapshots.ts")).readSnapshot("discord.members");
  if (!s) return null;
  const out: Record<string, string> = {};
  for (const m of JSON.parse(s.data) as Member[]) { const l = levelOf(m); if (l) out[m.user.id] = l; }
  return out;
}
const cached = unstable_cache(read, ["discord-levels"], { revalidate: 120, tags: [MEMBERS_TAG] });

/** id → Discord level of everyone with one now (null when unknown). */
export async function currentLevels(): Promise<Record<string, string> | null> {
  try { return await cached(); } catch { return null; }
}

/** The Discord level of a member now: a string, "" if they have none any more,
 *  or undefined when it can't be known (then the level of the sign-in stays). */
export async function discordLevel(id: string): Promise<string | undefined> {
  try {
    const all = await cached();
    return all ? all[id] ?? "" : undefined;
  } catch { return undefined; }   // database down: keep what the cookie says
}

