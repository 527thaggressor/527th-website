// Pubblicazioni in the database (Tommy 8/12/2026): the switches of each published file
// (read receipts, visible to cadets), the Word manuals split into pages, their pictures,
// and who read which page. The files themselves stay on Drive (Hangar › Pubblicazioni).
import { sql } from "kysely";
import { db, now, json, parse, newId } from "./index.ts";
import type { Book, PubRev } from "../pubs-convert.ts";

export type PubMeta = { title?: string; code?: string; named?: boolean; rev?: string; date?: string; revs?: (PubRev & { by?: string; at?: string })[]; file?: string; dir?: string; upBy?: string; upAt?: string; classified?: boolean; hidden?: boolean };
export type PubRow = { key: string; driveId: string; kind: "book" | "file" | "dir"; receipts: boolean; cadets: boolean; meta: PubMeta; by: string | null; at: string };

const row = (r: { key: string; drive_id: string; kind: string; receipts: number; cadets: number; data: string; by_name: string | null; updated_at: string }): PubRow =>
  ({ key: r.key, driveId: r.drive_id, kind: r.kind as PubRow["kind"], receipts: !!r.receipts, cadets: !!r.cadets, meta: parse<PubMeta>(r.data, {}), by: r.by_name, at: r.updated_at });

export async function allPubs(): Promise<PubRow[]> {
  return (await (await db()).selectFrom("pubs").selectAll().execute()).map(row);
}

/** A switch of a file or folder ("dir:<path>"): receipts (books only) or cadets. */
export async function setFlag(driveId: string, kind: PubRow["kind"], flag: "receipts" | "cadets", on: boolean, by: string) {
  const d = await db();
  const r = await d.selectFrom("pubs").select("key").where("drive_id", "=", driveId).executeTakeFirst();
  if (r) await d.updateTable("pubs").set({ [flag]: on ? 1 : 0, by_name: by, updated_at: now() }).where("key", "=", r.key).execute();
  else await d.insertInto("pubs").values({ key: newId(), drive_id: driveId, kind, receipts: flag === "receipts" && on ? 1 : 0, cadets: flag === "cadets" && on ? 1 : 0, data: json({}), by_name: by, updated_at: now() }).execute();
}

/** CLASSIFIED (Tommy 14/12/2026): a file marked by hand or found by the site when uploaded. It
 *  sits in the meta, so it follows the file into a new revision like the other switches. */
export async function setClassified(driveId: string, kind: PubRow["kind"], on: boolean, by: string) {
  return setMetaFlag(driveId, kind, "classified", on, by);
}

/** A yes/no kept in the meta (CLASSIFIED, hidden from the readers): it follows the file into a new revision. */
export async function setMetaFlag(driveId: string, kind: PubRow["kind"], flag: "classified" | "hidden", on: boolean, by: string) {
  const d = await db();
  const r = await d.selectFrom("pubs").select(["key", "data"]).where("drive_id", "=", driveId).executeTakeFirst();
  if (r) await d.updateTable("pubs").set({ data: json({ ...parse<PubMeta>(r.data, {}), [flag]: on }), by_name: by, updated_at: now() }).where("key", "=", r.key).execute();
  else if (on) await d.insertInto("pubs").values({ key: newId(), drive_id: driveId, kind, receipts: 0, cadets: 0, data: json({ [flag]: true }), by_name: by, updated_at: now() }).execute();
}

/** Title and code of a manual, written by hand: a new revision keeps them. */
export async function setNames(key: string, title: string, code: string, by: string) {
  const d = await db();
  const r = await d.selectFrom("pubs").select("data").where("key", "=", key).executeTakeFirst();
  if (!r) return false;
  const meta = { ...parse<PubMeta>(r.data, {}), title, code, named: true };
  await d.updateTable("pubs").set({ data: json(meta), by_name: by, updated_at: now() }).where("key", "=", key).execute();
  return true;
}

/** Pages of the manuals whose title or text holds the words (the search of Pubblicazioni). */
export async function search(keys: string[], q: string, max = 40) {
  if (!keys.length) return [];
  const like = `%${q.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await (await db()).selectFrom("pub_sections").select(["pub_key", "sid", "title", "html"]).where("pub_key", "in", keys)
    .where((e) => e.or([e(sql`lower(title)`, "like", like), e(sql`lower(html)`, "like", like)])).orderBy("pub_key").orderBy("pos").limit(max).execute();
  return rows;
}

/** Forget a file that left Drive. */
export async function dropPub(key: string) {
  const d = await db();
  await d.transaction().execute(async (t) => {
    for (const tb of ["pub_sections", "pub_images", "pub_reads"] as const) await t.deleteFrom(tb).where("pub_key", "=", key).execute();
    await t.deleteFrom("pubs").where("key", "=", key).execute();
  });
}

/** The whole text of a book's pages, to find what a new revision changes. */
export async function bookHtml(key: string): Promise<string> {
  const rows = await (await db()).selectFrom("pub_sections").select("html").where("pub_key", "=", key).execute();
  return rows.map((r) => r.html).join("\n");
}

/** Saves a converted Word manual: new pages and pictures replace the old ones, the switches and
 *  the reads stay (a page whose text changed counts as unread through its hash). */
export async function saveBook(o: { key?: string; driveId: string; meta: PubMeta; book: Book; by: string }): Promise<string> {
  const d = await db();
  const old = o.key ? await d.selectFrom("pubs").selectAll().where("key", "=", o.key).executeTakeFirst() : await d.selectFrom("pubs").selectAll().where("drive_id", "=", o.driveId).executeTakeFirst();
  const key = old?.key ?? newId();
  await d.transaction().execute(async (t) => {
    await t.deleteFrom("pub_sections").where("pub_key", "=", key).execute();
    await t.deleteFrom("pub_images").where("pub_key", "=", key).execute();
    const secs = o.book.sections.map((s, pos) => ({ pub_key: key, pos, sid: s.sid, depth: s.depth, parent: s.parent, title: s.title.slice(0, 300), html: s.html, hash: s.hash }));
    for (let i = 0; i < secs.length; i += 50) await t.insertInto("pub_sections").values(secs.slice(i, i + 50)).execute();
    for (const [n, im] of o.book.images.entries()) await t.insertInto("pub_images").values({ pub_key: key, n, mime: im.mime.slice(0, 40), data: im.data }).execute();
    const data = json(o.meta);
    if (old) await t.updateTable("pubs").set({ drive_id: o.driveId, kind: "book", data, by_name: o.by, updated_at: now() }).where("key", "=", key).execute();
    else await t.insertInto("pubs").values({ key, drive_id: o.driveId, kind: "book", receipts: 0, cadets: 0, data, by_name: o.by, updated_at: now() }).execute();
  });
  return key;
}

export type Toc = { sid: string; depth: number; parent: string | null; title: string; hash: string }[];
export async function toc(key: string): Promise<Toc> {
  return (await db()).selectFrom("pub_sections").select(["sid", "depth", "parent", "title", "hash"]).where("pub_key", "=", key).orderBy("pos").execute();
}
/** Every page of a manual in order, with its text (the search inside the manual). */
export async function sections(key: string) {
  return (await db()).selectFrom("pub_sections").select(["sid", "depth", "parent", "title", "html"]).where("pub_key", "=", key).orderBy("pos").execute();
}
export async function section(key: string, sid: string) {
  return (await db()).selectFrom("pub_sections").select(["sid", "title", "html", "hash"]).where("pub_key", "=", key).where("sid", "=", sid).executeTakeFirst();
}
export async function image(key: string, n: number) {
  return (await db()).selectFrom("pub_images").select(["mime", "data"]).where("pub_key", "=", key).where("n", "=", n).executeTakeFirst();
}

/** The pages of a manual with a red bar (changed in the last revision); none for a first upload. */
export async function changedSids(key: string): Promise<string[]> {
  const rows = await (await db()).selectFrom("pub_sections").select(["sid", "html"]).where("pub_key", "=", key).orderBy("pos").execute();
  return rows.filter((r) => r.html.includes('class="chg"')).map((r) => r.sid);
}

export async function markRead(key: string, sid: string, who: string, hash: string) {
  const d = await db();
  await d.transaction().execute(async (t) => {
    await t.deleteFrom("pub_reads").where("pub_key", "=", key).where("sid", "=", sid).where("discord_id", "=", who).execute();
    await t.insertInto("pub_reads").values({ pub_key: key, sid, discord_id: who, hash, at: now() }).execute();
  });
}
export async function reads(key: string, sid?: string) {
  let q = (await db()).selectFrom("pub_reads").select(["sid", "discord_id", "hash", "at"]).where("pub_key", "=", key);
  if (sid) q = q.where("sid", "=", sid);
  return q.execute();
}

// ---- uploads in pieces ----
export async function addPart(upload: string, n: number, by: string, data: Buffer) {
  const d = await db();
  // Pieces left behind by an upload that never finished: gone after a day.
  if (n === 0) await d.deleteFrom("pub_parts").where("at", "<", new Date(Date.now() - 864e5).toISOString()).execute();
  await d.deleteFrom("pub_parts").where("upload", "=", upload).where("n", "=", n).execute();
  await d.insertInto("pub_parts").values({ upload, n, by_id: by, data: data.toString("base64"), at: now() }).execute();
}
/** The pieces of an upload put back together (and removed); null if one is missing or someone else's. */
export async function takeParts(upload: string, by: string): Promise<Buffer | null> {
  const d = await db();
  const rows = await d.selectFrom("pub_parts").select(["n", "by_id", "data"]).where("upload", "=", upload).orderBy("n").execute();
  await d.deleteFrom("pub_parts").where("upload", "=", upload).execute();
  if (!rows.length || rows.some((r, i) => r.n !== i || r.by_id !== by)) return null;
  return Buffer.concat(rows.map((r) => Buffer.from(r.data, "base64")));
}

/** A file replaced by a new one (new revision): its switches follow it. */
export async function moveFlags(key: string, driveId: string) {
  await (await db()).updateTable("pubs").set({ drive_id: driveId, updated_at: now() }).where("key", "=", key).execute();
}

/** A folder renamed or moved on Drive (Tommy 14/12/2026): the switches of it and of the folders
 *  inside follow it ("dir:<path>"), and so does the folder kept with each manual. */
export async function renameDir(from: string, to: string) {
  const d = await db();
  const under = (p: string) => p === from || p.startsWith(`${from}/`);
  const moved = (p: string) => to + p.slice(from.length);
  for (const r of await d.selectFrom("pubs").selectAll().execute()) {
    const meta = parse<PubMeta>(r.data, {});
    if (r.drive_id.startsWith("dir:") && under(r.drive_id.slice(4))) await d.updateTable("pubs").set({ drive_id: `dir:${moved(r.drive_id.slice(4))}` }).where("key", "=", r.key).execute();
    else if (r.kind === "book" && meta.dir && under(meta.dir)) await d.updateTable("pubs").set({ data: json({ ...meta, dir: moved(meta.dir) }) }).where("key", "=", r.key).execute();
  }
}

/** A manual moved to another folder, or renamed: what the database keeps of it follows. */
export async function setBookFile(driveId: string, o: { dir?: string; file?: string }) {
  const d = await db();
  const r = await d.selectFrom("pubs").select(["key", "data"]).where("drive_id", "=", driveId).where("kind", "=", "book").executeTakeFirst();
  if (r) await d.updateTable("pubs").set({ data: json({ ...parse<PubMeta>(r.data, {}), ...o }) }).where("key", "=", r.key).execute();
}
