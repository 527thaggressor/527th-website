// Captions of the site's pictures and the "In evidenza" ones, written from the admin panel.
// The column "featured" holds the place in the featured list: 0 = not featured,
// 1 = shown first, 2 = second… (Tommy, 6/12/2026: featured first, in his order, then all the rest).
import { db, now } from "./index.ts";

export type Caption = { caption: string | null; rank: number };

export async function readCaptions(): Promise<Record<string, Caption>> {
  const k = await db();
  return Object.fromEntries((await k.selectFrom("media_captions").selectAll().execute()).map((r) => [r.file_id, { caption: r.caption, rank: Number(r.featured) || 0 }]));
}

/** Saves a caption and the tick. A newly ticked picture goes to the end of its list
 *  (`group`: the photos, or the liveries); `only`: pictures that lose the tick when
 *  this one gets it (the other images of the same livery: one cover per livery). */
export async function writeCaption(id: string, c: { caption: string | null; featured: boolean }, by: string, group: string[], only: string[] = []) {
  const k = await db();
  await k.transaction().execute(async (t) => {
    const old = await t.selectFrom("media_captions").select("featured").where("file_id", "=", id).executeTakeFirst();
    let rank = 0;
    if (c.featured) {
      rank = Number(old?.featured) || 0;
      if (!rank) {
        const top = group.length ? await t.selectFrom("media_captions").select((e) => e.fn.max("featured").as("m")).where("file_id", "in", group).executeTakeFirst() : undefined;
        rank = (Number(top?.m) || 0) + 1;
      }
      const others = only.filter((x) => x !== id);
      if (others.length) {
        await t.updateTable("media_captions").set({ featured: 0 }).where("file_id", "in", others).execute();
        await t.deleteFrom("media_captions").where("file_id", "in", others).where("caption", "is", null).execute();
      }
    }
    await t.deleteFrom("media_captions").where("file_id", "=", id).execute();
    if (c.caption || rank) await t.insertInto("media_captions").values({ file_id: id, caption: c.caption, featured: rank, by_name: by, updated_at: now() }).execute();
  });
}

/** New order of the featured pictures of one list: 1, 2, 3… in the order given. */
export async function writeOrder(ids: string[]) {
  const k = await db();
  await k.transaction().execute(async (t) => {
    for (const [i, id] of ids.entries()) await t.updateTable("media_captions").set({ featured: i + 1, updated_at: now() }).where("file_id", "=", id).where("featured", ">", 0).execute();
  });
}
