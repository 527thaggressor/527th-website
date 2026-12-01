// Pilot profile choices (motto, 3 favourite modules) in the database.
import type { Profile } from "../profiles.ts";
import { db, now, json, parse } from "./index.ts";

const toProfile = (r: { motto: string | null; top: string | null; by_name: string | null; updated_at: string }): Profile => {
  const top = r.top === "auto" ? "auto" : parse<string[] | undefined>(r.top, undefined);
  return { ...(r.motto ? { motto: r.motto } : {}), ...(top ? { top } : {}), ...(r.by_name ? { by: r.by_name } : {}), at: r.updated_at };
};

export async function readProfilesDb(): Promise<Record<string, Profile>> {
  const k = await db();
  return Object.fromEntries((await k.selectFrom("profiles").selectAll().execute()).map((r) => [r.discord_id, toProfile(r)]));
}

export async function writeProfileDb(id: string, p: Profile) {
  const k = await db();
  const row = { discord_id: id, motto: p.motto ?? null, top: p.top === "auto" ? "auto" : p.top ? json(p.top) : null, by_name: p.by ?? null, updated_at: p.at ?? now() };
  await k.transaction().execute(async (t) => {
    await t.deleteFrom("profiles").where("discord_id", "=", id).execute();
    await t.insertInto("profiles").values(row).execute();
  });
}

/** One-time import of the JSON kept on the FTP before the database. */
export async function importProfiles(all: Record<string, Profile>): Promise<number> {
  const k = await db();
  if (await k.selectFrom("profiles").select("discord_id").limit(1).executeTakeFirst()) return 0;
  for (const [id, p] of Object.entries(all)) await writeProfileDb(id, p);
  return Object.keys(all).length;
}
