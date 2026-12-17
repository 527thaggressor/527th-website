"use client";
// Uploads a file straight from the browser to the 527th Google Drive (Tommy, 17/12/2026): the site
// only asks Google for an upload address (app/api/zone/drive/upload), the file itself never passes
// through Vercel. The folder (e.g. Operazioni/<evento>/File) is created under the Hangar if missing.
// Used by Crea evento, debrief, post-mission and meetings. Returns "drive:<id>" (lib/drive-links.ts).
export const cleanName = (n: string) => n.replace(/[\\/\x00-\x1f]+/g, "_").slice(0, 180) || "file";

/** Returns the stored path ("drive:<id>"), or throws "forbidden" | "off" | "failed". */
export async function uploadFile(dir: string, f: File, onProgress?: (done: number) => void): Promise<string> {
  const name = cleanName(f.name);
  const r = await fetch("/api/zone/drive/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dir, name, mime: f.type || "application/octet-stream", size: f.size }) }).catch(() => null);
  if (r?.status === 401 || r?.status === 403) throw new Error("forbidden");
  if (r?.status === 503) throw new Error("off");
  const url = r?.ok ? ((await r.json()) as { url?: string }).url : undefined;
  if (!url) throw new Error("failed");
  const id = await new Promise<string>((done, fail) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("Content-Type", f.type || "application/octet-stream");
    x.upload.onprogress = (e) => onProgress?.(e.loaded);
    x.onload = () => { try { const j = JSON.parse(x.responseText) as { id?: string }; if (x.status < 300 && j.id) done(j.id); else fail(new Error("failed")); } catch { fail(new Error("failed")); } };
    x.onerror = () => fail(new Error("failed"));
    x.send(f);
  });
  onProgress?.(f.size);
  return `drive:${id}`;
}
