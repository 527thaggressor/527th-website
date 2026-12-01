// Hand-made changes to what Discord says (Tommy, 1/12/2026): a level that wins over
// the Discord roles, or a member blocked from the members' area.
import { db, now } from "./index.ts";

export type Permission = { level: string | null; blocked: boolean; note: string | null; by: string | null; at: string };

export async function readPermissionsDb(): Promise<Record<string, Permission>> {
  const k = await db();
  return Object.fromEntries((await k.selectFrom("permissions").selectAll().execute()).map((r) => [r.discord_id, { level: r.level, blocked: Number(r.blocked) === 1, note: r.note, by: r.by_name, at: r.updated_at }]));
}

/** Saves an override; with no level, no block and no note the row goes away (back to Discord). */
export async function writePermissionDb(id: string, p: { level: string | null; blocked: boolean; note: string | null }, by: string) {
  const k = await db();
  await k.transaction().execute(async (t) => {
    await t.deleteFrom("permissions").where("discord_id", "=", id).execute();
    if (p.level || p.blocked || p.note) await t.insertInto("permissions").values({ discord_id: id, level: p.level, blocked: p.blocked ? 1 : 0, note: p.note, by_name: by, updated_at: now() }).execute();
  });
}
