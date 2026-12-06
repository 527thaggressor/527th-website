// Module ticks (who owns which DCS module) in the database: one row per pilot and
// module, keyed by Discord id. Everyone ticks their own from the profile; officers
// and warrants can change anyone's (Tommy, 1/12/2026).
import { db, now } from "./index.ts";

/** Row kept when someone unticks everything, so the Drive sheet doesn't fill it again. */
const NONE = "-";

/** Who last changed each pilot's ticks: "Drive" for the sheet copy, a name, or null (the pilot). */
export async function checkSources(): Promise<Map<string, (string | null)[]>> {
  const k = await db();
  const out = new Map<string, (string | null)[]>();
  for (const r of await k.selectFrom("module_checks").select(["discord_id", "by_name"]).execute()) out.set(r.discord_id, [...(out.get(r.discord_id) ?? []), r.by_name]);
  return out;
}

export async function readChecks(): Promise<Record<string, string[]>> {
  const k = await db();
  const out: Record<string, string[]> = {};
  for (const r of await k.selectFrom("module_checks").select(["discord_id", "module"]).execute()) {
    out[r.discord_id] ??= [];
    if (r.module !== NONE) out[r.discord_id].push(r.module);
  }
  return out;
}

export async function checksOf(id: string): Promise<string[]> {
  const k = await db();
  return (await k.selectFrom("module_checks").select("module").where("discord_id", "=", id).execute()).map((r) => r.module).filter((m) => m !== NONE);
}

/** Replaces one pilot's ticks. */
export async function writeChecks(id: string, modules: string[], by: string | null) {
  const k = await db();
  const at = now();
  await k.transaction().execute(async (t) => {
    await t.deleteFrom("module_checks").where("discord_id", "=", id).execute();
    const rows = (modules.length ? modules : [NONE]).map((module) => ({ discord_id: id, module, by_name: by, updated_at: at }));
    await t.insertInto("module_checks").values(rows).execute();
  });
}
