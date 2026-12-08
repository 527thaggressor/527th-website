// Writing to the 527's Google Drive goes through an Apps Script web app run as the
// 527thaggressor account (the service account can only read: a Gmail Drive gives it no
// space). Script: project-files/527th-sito/debrief-drive/Codice.gs, set up by Tommy.
// Env: DRIVE_SCRIPT_URL (the web app's /exec address), DRIVE_SCRIPT_SECRET.
export const driveWriteReady = () => !!(process.env.DRIVE_SCRIPT_URL && process.env.DRIVE_SCRIPT_SECRET);

type Reply = { ok: boolean; id?: string; url?: string; error?: string };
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
