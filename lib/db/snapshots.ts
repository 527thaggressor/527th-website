// The last copy of each outside service. A connector saves what it fetched; the
// site reads it back if the service is down.
import { db, now } from "./index.ts";

export async function saveSnapshot(source: string, data: string) {
  const k = await db();
  const at = now();
  await k.transaction().execute(async (t) => {
    await t.deleteFrom("snapshots").where("source", "=", source).execute();
    await t.insertInto("snapshots").values({ source, data, fetched_at: at }).execute();
  });
}

export async function readSnapshot(source: string): Promise<{ data: string; fetched_at: string } | null> {
  const k = await db();
  return (await k.selectFrom("snapshots").select(["data", "fetched_at"]).where("source", "=", source).executeTakeFirst()) ?? null;
}
