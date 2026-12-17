// Writing to the 527's Google Drive goes through an Apps Script web app run as the
// 527thaggressor account (the service account can only read: a Gmail Drive gives it no
// space). Script: project-files/527th-sito/debrief-drive/Codice.gs, set up by Tommy.
// Env: DRIVE_SCRIPT_URL (the web app's /exec address), DRIVE_SCRIPT_SECRET.
export const driveWriteReady = () => !!(process.env.DRIVE_SCRIPT_URL && process.env.DRIVE_SCRIPT_SECRET);

type Reply = { ok: boolean; id?: string; url?: string; error?: string };
const ORIGIN = "https://527th.it";
async function call(body: Record<string, unknown>): Promise<Reply> {
  if (!driveWriteReady()) return { ok: false, error: "off" };
  // Apps Script answers with a redirect to the result: fetch follows it.
  const r = await fetch(process.env.DRIVE_SCRIPT_URL!, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ ...body, secret: process.env.DRIVE_SCRIPT_SECRET }), redirect: "follow" }).catch(() => null);
  if (!r?.ok) return { ok: false, error: `http ${r?.status ?? "-"}` };
  return ((await r.json().catch(() => null)) as Reply | null) ?? { ok: false, error: "reply" };
}

/** A file in Hangar/<path…> (the folders are created if missing). Returns the Drive id. */
export async function driveSave(path: string[], name: string, mime: string, bytes: Buffer): Promise<string> {
  const r = await call({ action: "file", path, name, mime, base64: bytes.toString("base64") });
  if (!r.ok || !r.id) throw new Error(r.error ?? "drive");
  return r.id;
}

/** To the bin (only files under the Hangar folder: the script checks). */
export async function driveTrash(id: string): Promise<boolean> {
  return (await call({ action: "trash", id })).ok;
}

/** A Google Doc in Hangar/<path…> made from HTML; with the id of one made before, it is rewritten in place. */
export async function driveDoc(path: string[], name: string, html: string, id?: string): Promise<{ id: string; url: string }> {
  const r = await call({ action: "doc", path, name, html, ...(id ? { id } : {}) });
  if (!r.ok || !r.id) throw new Error(r.error ?? "drive");
  return { id: r.id, url: r.url ?? `https://docs.google.com/document/d/${r.id}/edit` };
}

/** Hangar/<path…> as a folder (created if missing). */
export async function driveFolder(path: string[]): Promise<{ id: string; url?: string }> {
  const r = await call({ action: "folder", path });
  if (!r.ok || !r.id) throw new Error(r.error ?? "drive");
  return { id: r.id, url: r.url };
}

// Gestisci pubblicazioni (Tommy 14/12/2026): rename, move, empty folders away. They need the
// script version of 14/12 (Codice.gs): an older one answers "action", reported as "script-old".
const done = (r: Reply) => (r.ok ? "ok" : r.error === "action" ? "script-old" : r.error === "not-empty" ? "not-empty" : "drive") as "ok" | "script-old" | "not-empty" | "drive";

/** A file or folder under the Hangar gets a new name. */
export async function driveRename(id: string, name: string) {
  return done(await call({ action: "rename", id, name }));
}

/** A file or folder goes into Hangar/<path…> (created if missing). */
export async function driveMove(id: string, path: string[]) {
  return done(await call({ action: "move", id, path }));
}

/** An empty folder to the bin (the script refuses one with something inside). */
export async function driveRmdir(id: string) {
  return done(await call({ action: "rmdir", id }));
}

/** An upload address on Google Drive for one file in Hangar/<path…> (Tommy, 17/12/2026): the browser
 *  sends the file there itself, so it never passes through Vercel. Valid about a week, for this file only. */
export async function driveUploadSession(path: string[], name: string, mime: string, size: number): Promise<string> {
  const r = await call({ action: "upload", path, name, mime, size, origin: (process.env.SITE_URL ?? ORIGIN).replace(/\/+$/, "") });
  if (!r.ok || !r.url) throw new Error(r.error ?? "drive");
  return r.url;
}
