"use client";
// A picture goes from the browser straight to the 527th Google Drive (Tommy 21/12/2026, revisione
// del sito n. 17), like the Hangar: the site only checks the details and asks Google for an upload
// address (app/api/zone/media, op "start"), then lists the picture (op "done"). Nothing passes
// through Vercel, so the original is sent as it is.

export type Pic = { blob: Blob; width: number; height: number; preview: string };

/** The picture as it is, with its size and a preview. */
export async function readPic(f: File): Promise<Pic> {
  const bmp = await createImageBitmap(f);
  const p = { blob: f, width: bmp.width, height: bmp.height, preview: URL.createObjectURL(f) };
  bmp.close();
  return p;
}

/** fields: kind, module, livery, map, event, authorId, author, caption, featured, source; or replace = the upload to give a new file. */
export async function sendPic(fields: Record<string, string | boolean>, p: Pic): Promise<boolean> {
  const mime = p.blob.type || "image/png";
  const r = await fetch("/api/zone/media", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op: "start", ...fields, mime, size: p.blob.size, width: p.width, height: p.height }) }).catch(() => null);
  const j = r?.ok ? ((await r.json().catch(() => null)) as { url?: string; token?: string } | null) : null;
  if (!j?.url || !j.token) return false;
  const drive = await new Promise<string | null>((done) => {
    const x = new XMLHttpRequest();
    x.open("PUT", j.url!);
    x.setRequestHeader("Content-Type", mime);
    x.onload = () => { try { const k = JSON.parse(x.responseText) as { id?: string }; done(x.status < 300 && k.id ? k.id : null); } catch { done(null); } };
    x.onerror = () => done(null);
    x.send(p.blob);
  });
  if (!drive) return false;
  const d = await fetch("/api/zone/media", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "done", token: j.token, drive }) }).catch(() => null);
  return !!d?.ok;
}
