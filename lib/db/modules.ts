// Module ticks (who owns which DCS module) in the database: one row per pilot and
// module, keyed by Discord id. Everyone ticks their own from the profile; officers
// and warrants can change anyone's (Tommy, 1/12/2026).
import { db, now } from "./index.ts";

export async function readChecks(): Promise<Record<string, string[]>> {
  const k = await db();
  const out: Record<string, string[]> = {};
  for (const r of await k.selectFrom("module_checks").select(["discord_id", "module"]).execute()) (out[r.discord_id] ??= []).push(r.module);
  return out;
}

export async function checksOf(id: string): Promise<string[]> {
  const k = await db();
  return (await k.selectFrom("module_checks").select("module").where("discord_id", "=", id).execute()).map((r) => r.module);
}

/** Replaces one pilot's ticks. */
export async function writeChecks(id: string, modules: string[], by: string | null) {
  const k = await db();
  const at = now();
  await k.transaction().execute(async (t) => {
    await t.deleteFrom("module_checks").where("discord_id", "=", id).execute();
    if (modules.length) await t.insertInto("module_checks").values(modules.map((module) => ({ discord_id: id, module, by_name: by, updated_at: at }))).execute();
  });
}
