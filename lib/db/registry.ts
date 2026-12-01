// The file register (owners, delete requests, log) in the database. Same shape
// as the JSON it replaces (lib/file-registry.ts), so the routes don't change.
import type { Registry, DelRequest, LogRow } from "../file-registry.ts";
import { db, newId } from "./index.ts";

export async function readRegistryDb(): Promise<Registry> {
  const k = await db();
  const [owners, requests, log] = await Promise.all([
    k.selectFrom("file_owners").selectAll().execute(),
    k.selectFrom("file_requests").selectAll().orderBy("at").execute(),
    k.selectFrom("file_log").selectAll().orderBy("at", "desc").orderBy("id", "desc").limit(1000).execute(),
  ]);
  return {
    owners: Object.fromEntries(owners.map((o) => [o.path, { id: o.owner_id, name: o.owner_name, at: o.at }])),
    requests: requests.map((r): DelRequest => ({
      id: r.id, path: r.path, by: { id: r.by_id, name: r.by_name }, at: r.at, state: r.state as DelRequest["state"],
      ...(r.who_id ? { who: { id: r.who_id, name: r.who_name ?? "" } } : {}), ...(r.done_at ? { when: r.done_at } : {}),
    })),
    log: log.reverse().map((l): LogRow => ({ at: l.at, who: { id: l.who_id, name: l.who_name }, act: l.act as LogRow["act"], path: l.path, ...(l.to_path ? { to: l.to_path } : {}) })),
  };
}

/** Writes what changed between the register as read and as changed by the caller. */
export async function writeRegistryDb(before: Registry, after: Registry, newLog: LogRow[]) {
  const k = await db();
  await k.transaction().execute(async (t) => {
    for (const path of Object.keys(before.owners)) if (!after.owners[path]) await t.deleteFrom("file_owners").where("path", "=", path).execute();
    for (const [path, o] of Object.entries(after.owners)) {
      const b = before.owners[path];
      if (b && b.id === o.id && b.name === o.name && b.at === o.at) continue;
      await t.deleteFrom("file_owners").where("path", "=", path).execute();
      await t.insertInto("file_owners").values({ path, owner_id: o.id, owner_name: o.name, at: o.at }).execute();
    }
    const keep = new Set(after.requests.map((r) => r.id));
    for (const r of before.requests) if (!keep.has(r.id)) await t.deleteFrom("file_requests").where("id", "=", r.id).execute();
    for (const r of after.requests) {
      const b = before.requests.find((x) => x.id === r.id);
      if (b && JSON.stringify(b) === JSON.stringify(r)) continue;
      await t.deleteFrom("file_requests").where("id", "=", r.id).execute();
      await t.insertInto("file_requests").values({ id: r.id, path: r.path, by_id: r.by.id, by_name: r.by.name, at: r.at, state: r.state, who_id: r.who?.id ?? null, who_name: r.who?.name ?? null, done_at: r.when ?? null }).execute();
    }
    for (const l of newLog) await t.insertInto("file_log").values({ id: newId(), at: l.at, who_id: l.who.id, who_name: l.who.name, act: l.act, path: l.path, to_path: l.to ?? null }).execute();
  });
}

/** One-time import of the JSON register kept on the FTP before the database. */
export async function importRegistry(r: Registry): Promise<number> {
  const k = await db();
  const has = await k.selectFrom("file_log").select("id").limit(1).executeTakeFirst()
    ?? await k.selectFrom("file_owners").select("path").limit(1).executeTakeFirst();
  if (has) return 0;
  await writeRegistryDb({ owners: {}, requests: [], log: [] }, r, r.log);
  return Object.keys(r.owners).length + r.requests.length + r.log.length;
}
