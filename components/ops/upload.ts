"use client";
// Uploads a file to the Hangar FTP through the site, in 3.5 MB pieces (the hosting's
// body limit), creating the folder first. Used by Crea evento, debrief and meetings.
const CHUNK = 3_500_000;
const api = (op: string, dir: string, name: string, extra = "") => `/api/zone/admin/ftp?op=${op}&dir=${encodeURIComponent(dir)}&name=${encodeURIComponent(name)}${extra}`;
export const cleanName = (n: string) => n.replace(/[\\/\x00-\x1f]+/g, "_").slice(0, 180) || "file";

export async function ensureDir(dir: string) {
  const parts = dir.split("/").filter(Boolean);
  if (!parts.length) return;
  await fetch(api("mkdir", parts.slice(0, -1).join("/"), parts[parts.length - 1]), { method: "POST" }).catch(() => null);
}

/** Returns the FTP path, or throws "forbidden" | "off" | "failed". */
export async function uploadFile(dir: string, f: File, onProgress?: (done: number) => void): Promise<string> {
  await ensureDir(dir);
  const name = cleanName(f.name);
  let off = 0;
  do {
    const body = f.slice(off, Math.min(f.size, off + CHUNK));
    const extra = `&offset=${off}${off + body.size >= f.size ? "&last=1&replace=1" : ""}`;
    let r = await fetch(api("chunk", dir, name, extra), { method: "POST", body }).catch(() => null);
    if (r?.status === 403) throw new Error("forbidden");
    if (r?.status === 503) throw new Error("off");
    if (!r || !r.ok) r = await fetch(api("chunk", dir, name, extra), { method: "POST", body }).catch(() => null);
    if (!r || !r.ok) throw new Error("failed");
    off = (await r.json()).size;
    onProgress?.(off);
  } while (off < f.size);
  return `${dir}/${name}`;
}
