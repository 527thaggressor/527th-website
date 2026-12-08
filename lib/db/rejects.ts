// Who tried "Accedi con Discord" and was sent back for lack of a role (Tommy, 8/12/2026):
// shown in Pannello admin > Membri e accessi > Respinti, where an officer can let
// them in as guests. A successful sign-in removes the row.
import { db, dbReady, now } from "./index.ts";

export type Reject = { id: string; name: string; inServer: boolean; tries: number; first: string; last: string; dismissed: boolean };

/** Notes a refused sign-in. Never throws. */
export async function noteReject(id: string, name: string, inServer: boolean): Promise<void> {
  if (!dbReady() || !id) return;
  try {
    const k = await db(), at = now();
    const old = await k.selectFrom("login_rejects").select("tries").where("discord_id", "=", id).executeTakeFirst();
    if (old) await k.updateTable("login_rejects").set({ name: name.slice(0, 100), in_server: inServer ? 1 : 0, tries: Number(old.tries) + 1, last_at: at, dismissed: 0 }).where("discord_id", "=", id).execute();
    else await k.insertInto("login_rejects").values({ discord_id: id, name: name.slice(0, 100), in_server: inServer ? 1 : 0, tries: 1, first_at: at, last_at: at, dismissed: 0 }).execute();
  } catch { /* the sign-in answer matters more than the list */ }
}

/** A sign-in that worked: no longer a reject. Never throws. */
export async function clearReject(id: string): Promise<void> {
  if (!dbReady() || !id) return;
  try { await (await db()).deleteFrom("login_rejects").where("discord_id", "=", id).execute(); } catch {}
}

/** "Ignora": hidden until the next try. */
export async function dismissReject(id: string): Promise<void> {
  await (await db()).updateTable("login_rejects").set({ dismissed: 1 }).where("discord_id", "=", id).execute();
}

export async function readRejects(): Promise<Reject[]> {
  if (!dbReady()) return [];
  const rows = await (await db()).selectFrom("login_rejects").selectAll().orderBy("last_at", "desc").execute();
  return rows.map((r) => ({ id: r.discord_id, name: r.name, inServer: Number(r.in_server) === 1, tries: Number(r.tries), first: r.first_at, last: r.last_at, dismissed: Number(r.dismissed) === 1 }));
}

/** discord id → number of events they signed up to (any answer). */
export async function signupCounts(): Promise<Record<string, number>> {
  if (!dbReady()) return {};
  const rows = await (await db()).selectFrom("event_signups").select(["discord_id", (e) => e.fn.countAll().as("n")]).groupBy("discord_id").execute();
  return Object.fromEntries(rows.map((r) => [r.discord_id, Number(r.n)]));
}
