// Captions of the Drive pictures, written from the admin panel.
import { db, now } from "./index.ts";

export type Caption = { caption: string | null; featured: boolean };

export async function readCaptions(): Promise<Record<string, Caption>> {
  const k = await db();
  return Object.fromEntries((await k.selectFrom("media_captions").selectAll().execute()).map((r) => [r.file_id, { caption: r.caption, featured: Number(r.featured) === 1 }]));
}

export async function writeCaption(id: string, c: Caption, by: string) {
  const k = await db();
  await k.transaction().execute(async (t) => {
    await t.deleteFrom("media_captions").where("file_id", "=", id).execute();
    if (c.caption || c.featured) await t.insertInto("media_captions").values({ file_id: id, caption: c.caption, featured: c.featured ? 1 : 0, by_name: by, updated_at: now() }).execute();
  });
}
