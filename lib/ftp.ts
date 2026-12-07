import { Client, FileType } from "basic-ftp";
import { PassThrough, Readable } from "node:stream";
// Hangar archive: the files uploaded by FTP to the squadron server, read live.
// Env: FTP_HOST, FTP_USER, FTP_PASSWORD, optional FTP_PORT, FTP_DIR (root folder) and FTP_SECURE=1 for FTPS.
export type HangarFile = { path: string; name: string; dir: string; size: number; date?: string; source?: "ftp" | "drive"; /** Opened on its own site (Google Forms), not downloaded. */ url?: string };
const ROOT = () => (process.env.FTP_DIR ?? "/").replace(/\/+$/, "") || "";
export const ftpReady = () => !!(process.env.FTP_HOST && process.env.FTP_USER && process.env.FTP_PASSWORD);

async function connect() {
  const c = new Client(20000);
  await c.access({ host: process.env.FTP_HOST!, port: +(process.env.FTP_PORT ?? 21), user: process.env.FTP_USER!, password: process.env.FTP_PASSWORD!, secure: process.env.FTP_SECURE === "1" });
  return c;
}
/** Only paths inside the archive root; no "..". */
export const safePath = (p: string) => (/(^|\/)\.\.(\/|$)/.test(p) ? null : `${ROOT()}/${p.replace(/^\/+/, "")}`);

/** Every file under the root, two folder levels deep (e.g. Livree/F-16C/x.zip). */
export async function listFiles(depth = 3): Promise<HangarFile[]> {
  const c = await connect();
  const out: HangarFile[] = [];
  try {
    const walk = async (rel: string, d: number) => {
      for (const f of await c.list(`${ROOT()}/${rel}`)) {
        if (f.name.startsWith(".")) continue; // ".527th" keeps the site's file register
        const r = rel ? `${rel}/${f.name}` : f.name;
        if (f.type === FileType.Directory && d > 0) await walk(r, d - 1);
        else if (f.type === FileType.File) out.push({ path: r, name: f.name, dir: rel, size: f.size, date: f.modifiedAt?.toISOString() ?? f.rawModifiedAt, source: "ftp" });
      }
    };
    await walk("", depth);
  } finally { c.close(); }
  return out.sort((a, b) => a.dir.localeCompare(b.dir) || a.name.localeCompare(b.name));
}

/** A file as a web stream, closing the connection when done. */
export async function fileStream(path: string): Promise<ReadableStream> {
  const c = await connect();
  const pass = new PassThrough();
  c.downloadTo(pass, path).catch((e) => pass.destroy(e)).finally(() => c.close());
  return Readable.toWeb(pass) as ReadableStream;
}

// ---------- admin file manager (Pannello admin > File FTP) ----------
export type FtpEntry = { name: string; dir: boolean; size: number; date?: string };
/** Valid name for a new file or folder: no slashes, no "..", no control characters. */
export const safeName = (n: string) => !!n && n.length <= 200 && !/[\\/\x00-\x1f]/.test(n) && n !== "." && n !== "..";

/** One folder (relative to the archive root): folders first, then files. */
export async function listDir(rel: string): Promise<FtpEntry[]> {
  const p = safePath(rel);
  if (!p) throw new Error("bad path");
  const c = await connect();
  try {
    return (await c.list(p))
      .filter((f) => !f.name.startsWith(".") && (f.type === FileType.Directory || f.type === FileType.File))
      .map((f) => ({ name: f.name, dir: f.type === FileType.Directory, size: f.size, date: f.modifiedAt?.toISOString() ?? f.rawModifiedAt }))
      .sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name));
  } finally { c.close(); }
}

export async function makeDir(rel: string) {
  const p = safePath(rel);
  if (!p) throw new Error("bad path");
  const c = await connect();
  try { await c.ensureDir(p); } finally { c.close(); }
}

/** Uploads one piece of a file: the first piece creates (or replaces) it, the next
 *  ones are appended, only if the file on the server is exactly `offset` bytes long.
 *  Pieces keep each request under the hosting's body limit, so big liveries work too. */
export async function uploadChunk(rel: string, data: Uint8Array, offset: number): Promise<number> {
  const p = safePath(rel);
  if (!p) throw new Error("bad path");
  const c = await connect();
  try {
    const src = Readable.from(Buffer.from(data));
    if (offset === 0) await c.uploadFrom(src, p);
    else {
      const have = await c.size(p);
      if (have !== offset) throw new Error(`offset ${have}`);
      await c.appendFrom(src, p);
    }
    return await c.size(p);
  } finally { c.close(); }
}

// ---------- small helpers for the file register and the members' file manager ----------
/** Text file under the archive root, or null if it doesn't exist. */
export async function readText(rel: string): Promise<string | null> {
  const p = safePath(rel);
  if (!p) throw new Error("bad path");
  const c = await connect();
  try {
    const chunks: Buffer[] = [];
    const pass = new PassThrough();
    pass.on("data", (b: Buffer) => chunks.push(b));
    await c.downloadTo(pass, p);
    return Buffer.concat(chunks).toString("utf8");
  } catch { return null; } finally { c.close(); }
}
export async function writeText(rel: string, text: string) {
  const p = safePath(rel);
  if (!p) throw new Error("bad path");
  const c = await connect();
  try { await c.ensureDir(p.split("/").slice(0, -1).join("/") || "/"); await c.uploadFrom(Readable.from(Buffer.from(text)), p); } finally { c.close(); }
}
/** Size of a file, or -1 if it isn't there. */
export async function sizeOf(rel: string): Promise<number> {
  const p = safePath(rel);
  if (!p) throw new Error("bad path");
  const c = await connect();
  try { return await c.size(p); } catch { return -1; } finally { c.close(); }
}
export async function removeFile(rel: string) {
  const p = safePath(rel);
  if (!p) throw new Error("bad path");
  const c = await connect();
  try { await c.remove(p); } finally { c.close(); }
}
export async function renameFile(rel: string, to: string) {
  const a = safePath(rel), b = safePath(to);
  if (!a || !b) throw new Error("bad path");
  const c = await connect();
  try { await c.rename(a, b); } finally { c.close(); }
}
