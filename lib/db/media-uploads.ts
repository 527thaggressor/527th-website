// Pictures uploaded from the site (Tommy, 8/12/2026): the row says what the picture is
// (module, map, mission, who took it); the file is on the 527's Drive (drive_id).
import { db, now } from "./index.ts";
import type { MediaUploadsTable } from "./types.ts";

export type Upload = MediaUploadsTable;
export type UploadInput = Pick<Upload, "drive_id" | "kind" | "module" | "livery" | "map" | "event_id" | "event_title" | "shot_on" | "author_id" | "author_name" | "source" | "by_id" | "by_name" | "width" | "height" | "bytes">;
export type UploadEdit = Partial<Pick<Upload, "module" | "livery" | "map" | "event_id" | "event_title" | "shot_on" | "author_id" | "author_name">>;

export const uploadSrc = (id: string) => `/api/media/${id}`;
export const uploadIdOf = (src: string) => /^\/api\/media\/([\w-]+)$/.exec(src)?.[1] ?? null;

export async function listUploads(): Promise<Upload[]> {
  return (await db()).selectFrom("media_uploads").selectAll().orderBy("created_at", "desc").execute() as Promise<Upload[]>;
}

export async function getUpload(id: string): Promise<Upload | undefined> {
  return (await db()).selectFrom("media_uploads").selectAll().where("id", "=", id).executeTakeFirst() as Promise<Upload | undefined>;
}

export async function addUpload(id: string, u: UploadInput) {
  // An admin's own upload needs no review: only the members' ones wait for "Vista".
  const seen = u.source === "admin" ? { seen_by: u.by_name, seen_at: now() } : { seen_by: null, seen_at: null };
  await (await db()).insertInto("media_uploads").values({ id, ...u, ...seen, created_at: now() }).execute();
}

export async function editUpload(id: string, e: UploadEdit) {
  if (!Object.keys(e).length) return;
  await (await db()).updateTable("media_uploads").set(e).where("id", "=", id).execute();
}

export async function markSeen(id: string, by: string) {
  await (await db()).updateTable("media_uploads").set({ seen_by: by, seen_at: now() }).where("id", "=", id).execute();
}

/** Removes the row and its caption (the file on Drive goes separately). */
export async function removeUpload(id: string) {
  const k = await db();
  await k.transaction().execute(async (t) => {
    await t.deleteFrom("media_captions").where("file_id", "=", `/api/media/${id}`).execute();
    await t.deleteFrom("media_uploads").where("id", "=", id).execute();
  });
}

/** A new file for the same picture (11/12/2026): it gets a new id, so no browser or CDN keeps
 *  showing the old one (the address is cached for a year); caption and "featured" follow it. */
export async function replaceUpload(id: string, newId: string, f: Pick<Upload, "drive_id" | "width" | "height" | "bytes">) {
  const k = await db();
  await k.transaction().execute(async (t) => {
    await t.updateTable("media_uploads").set({ id: newId, ...f }).where("id", "=", id).execute();
    await t.updateTable("media_captions").set({ file_id: uploadSrc(newId) }).where("file_id", "=", uploadSrc(id)).execute();
  });
}
