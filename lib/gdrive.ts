import { createSign } from "node:crypto";
import type { HangarFile } from "./ftp.ts";
// Hangar archive from the squadron's Google Drive folder, read with a Google
// service account that the folder is shared with (as Viewer): the folder never
// has to be public. Env: GOOGLE_SA_EMAIL, GOOGLE_SA_KEY (the private key from
// the account's JSON, newlines as \n) and DRIVE_FOLDER_ID (from the folder link).
export const driveReady = () => !!(process.env.GOOGLE_SA_EMAIL && process.env.GOOGLE_SA_KEY && process.env.DRIVE_FOLDER_ID);

/** The private key as pasted on Vercel: just the key (with real or "\\n" line breaks,
 *  with or without quotes) or the whole JSON file of the service account. */
export function saKey(raw: string): string {
  let k = raw.trim();
  if (k.startsWith("{")) { try { k = (JSON.parse(k) as { private_key?: string }).private_key ?? k; } catch { /* not JSON */ } }
  k = k.replace(/^["']|["'],?$/g, "").replace(/\\n/g, "\n").replace(/\r/g, "");
  // Pasted on one line with spaces instead of line breaks: rebuild the PEM.
  const m = /-----BEGIN PRIVATE KEY-----([\s\S]*?)-----END PRIVATE KEY-----/.exec(k);
  if (m) k = `-----BEGIN PRIVATE KEY-----\n${m[1].replace(/\s+/g, "").match(/.{1,64}/g)!.join("\n")}\n-----END PRIVATE KEY-----\n`;
  return k;
}

const toks = new Map<string, { v: string; exp: number }>();
const token = () => googleToken("https://www.googleapis.com/auth/drive.readonly");
/** Access token of the service account for one scope (Drive read, Sheets write…). */
export async function googleToken(scope: string) {
  const tok = toks.get(scope);
  if (tok && tok.exp > Date.now() + 60e3) return tok.v;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iss: process.env.GOOGLE_SA_EMAIL, scope, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
  const sig = createSign("RSA-SHA256").update(head).sign(saKey(process.env.GOOGLE_SA_KEY!), "base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${sig}` }) });
  if (!r.ok) throw new Error("google auth");
  const j = (await r.json()) as { access_token: string; expires_in: number };
  toks.set(scope, { v: j.access_token, exp: Date.now() + j.expires_in * 1000 });
  return j.access_token;
}
type DFile = { id: string; name: string; mimeType: string; size?: string; modifiedTime?: string };
const FOLDER = "application/vnd.google-apps.folder";
// Google Docs, Sheets and Slides have no file of their own: they download as PDF.
const FORM = "application/vnd.google-apps.form";
export const isGoogleDoc = (mime: string) => mime.startsWith("application/vnd.google-apps.") && mime !== FOLDER;

async function children(id: string, t: string): Promise<DFile[]> {
  const out: DFile[] = [];
  let page = "";
  do {
    const q = new URLSearchParams({ q: `'${id}' in parents and trashed = false`, fields: "nextPageToken, files(id,name,mimeType,size,modifiedTime)", pageSize: "1000", supportsAllDrives: "true", includeItemsFromAllDrives: "true", ...(page ? { pageToken: page } : {}) });
    const r = await fetch(`https://www.googleapis.com/drive/v3/files?${q}`, { headers: { Authorization: `Bearer ${t}` } });
    if (!r.ok) throw new Error("drive list");
    const j = (await r.json()) as { files: DFile[]; nextPageToken?: string };
    out.push(...j.files); page = j.nextPageToken ?? "";
  } while (page);
  return out;
}

/** How deep the Hangar folder is read. The squadron Drive goes 4 folders deep
 *  (Mission repository/Campagne/JATF Siria/Op. ...): this leaves room to spare and
 *  only stops a runaway walk. */
export const DRIVE_DEPTH = 10;

/** Every file in the folder and its subfolders, with the folder path. Sibling
 *  folders are read in parallel, so a deep tree costs one round trip per level. */
export async function listDrive(depth = DRIVE_DEPTH): Promise<HangarFile[]> {
  const t = await token();
  const out: HangarFile[] = [];
  const walk = async (id: string, dir: string, d: number): Promise<void> => {
    const sub: Promise<void>[] = [];
    for (const f of await children(id, t)) {
      // Hangar › Pubblicazioni has its own section of the site (lib/pubs.ts): not in the file browser.
      if (f.mimeType === FOLDER) { if (d > 0 && !(dir === "" && isPubsFolder(f.name))) sub.push(walk(f.id, dir ? `${dir}/${f.name}` : f.name, d - 1)); }
      // Google Forms can't be exported: they open on Google, as a link.
      else if (f.mimeType === FORM) out.push({ path: f.id, name: f.name, dir, size: 0, date: f.modifiedTime, source: "drive", url: `https://docs.google.com/forms/d/${f.id}/viewform` });
      else out.push({ path: f.id, name: isGoogleDoc(f.mimeType) ? `${f.name}.pdf` : f.name, dir, size: +(f.size ?? 0), date: f.modifiedTime, source: "drive" });
    }
    await Promise.all(sub);
  };
  await walk(process.env.DRIVE_FOLDER_ID!, "", depth);
  return out.sort((a, b) => a.dir.localeCompare(b.dir) || a.name.localeCompare(b.name));
}

export const PUBS_FOLDER = "Pubblicazioni";
export const isPubsFolder = (name: string) => name.trim().toLowerCase() === PUBS_FOLDER.toLowerCase();

/** Hangar › Pubblicazioni: its id, every file (dir relative to it) and every folder, empty ones too.
 *  null when the folder isn't there yet. */
export async function listPubs(): Promise<{ id: string; files: HangarFile[]; dirs: string[]; dirIds: Record<string, string> } | null> {
  const t = await token();
  const root = (await children(process.env.DRIVE_FOLDER_ID!, t)).find((f) => f.mimeType === FOLDER && isPubsFolder(f.name));
  if (!root) return null;
  const files: HangarFile[] = [], dirs: string[] = [], dirIds: Record<string, string> = {};
  const walk = async (id: string, dir: string, d: number): Promise<void> => {
    const sub: Promise<void>[] = [];
    for (const f of await children(id, t)) {
      const path = dir ? `${dir}/${f.name}` : f.name;
      if (f.mimeType === FOLDER) { dirs.push(path); dirIds[path] = f.id; if (d > 0) sub.push(walk(f.id, path, d - 1)); }
      else if (f.mimeType === FORM) files.push({ path: f.id, name: f.name, dir, size: 0, date: f.modifiedTime, source: "drive", url: `https://docs.google.com/forms/d/${f.id}/viewform` });
      else files.push({ path: f.id, name: isGoogleDoc(f.mimeType) ? `${f.name}.pdf` : f.name, dir, size: +(f.size ?? 0), date: f.modifiedTime, source: "drive" });
    }
    await Promise.all(sub);
  };
  await walk(root.id, "", DRIVE_DEPTH);
  return { id: root.id, files: files.sort((a, b) => a.dir.localeCompare(b.dir) || a.name.localeCompare(b.name)), dirs: dirs.sort(), dirIds };
}

/** The PDF next to a Word manual (same folder), for "Scarica il PDF completo": the one whose
 *  name starts like the manual's code, or the only PDF there. */
export async function siblingPdf(id: string, code: string): Promise<string | null> {
  if (!/^[\w-]+$/.test(id)) return null;
  const t = await token();
  const m = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=parents&supportsAllDrives=true`, { headers: { Authorization: `Bearer ${t}` } });
  const parent = m.ok ? ((await m.json()) as { parents?: string[] }).parents?.[0] : undefined;
  if (!parent) return null;
  const pdfs = (await children(parent, t)).filter((f) => /\.pdf$/i.test(f.name));
  const c = code.toLowerCase();
  const hit = c ? pdfs.find((f) => f.name.toLowerCase().startsWith(c)) : undefined;
  return hit?.id ?? (pdfs.length === 1 ? pdfs[0].id : null);
}

/** A file's bytes by id, for files the site itself reads (e.g. the module sheet); never for visitors. */
export async function driveDownload(id: string): Promise<Buffer | null> {
  if (!/^[\w-]+$/.test(id)) return null;
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media&supportsAllDrives=true`, { headers: { Authorization: `Bearer ${await token()}` } });
  return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
}

/** The picture Drive makes of a file (pictures, first page of PDFs and Word files), `px` on the long side.
 *  Drive may still be making it right after an upload: then null. Never for visitors. */
export async function driveThumb(id: string, px = 800): Promise<Buffer | null> {
  if (!/^[\w-]+$/.test(id)) return null;
  const t = await token();
  const m = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=thumbnailLink&supportsAllDrives=true`, { headers: { Authorization: `Bearer ${t}` } });
  const link = m.ok ? ((await m.json()) as { thumbnailLink?: string }).thumbnailLink : undefined;
  if (!link) return null;
  const r = await fetch(link.replace(/=s\d+$/, `=s${px}`), { headers: { Authorization: `Bearer ${t}` } }).catch(() => null);
  return r?.ok ? Buffer.from(await r.arrayBuffer()) : null;
}

/** A file's name and type, only if it sits under the Hangar folder and `allow` lets its folders through. */
export async function driveCheck(id: string, allow: (dirs: string[]) => boolean | Promise<boolean> = () => true): Promise<{ name: string; mimeType: string } | null> {
  if (!/^[\w-]+$/.test(id)) return null;
  const t = await token();
  const m = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=name,mimeType,parents&supportsAllDrives=true`, { headers: { Authorization: `Bearer ${t}` } });
  if (!m.ok) return null;
  const meta = (await m.json()) as { name: string; mimeType: string; parents?: string[] };
  // walk up to the Hangar root (as deep as listDrive reads)
  let p = meta.parents?.[0], ok = false;
  const dirs: string[] = [];
  for (let i = 0; p && i <= DRIVE_DEPTH + 1; i++) {
    if (p === process.env.DRIVE_FOLDER_ID) { ok = true; break; }
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${p}?fields=name,parents&supportsAllDrives=true`, { headers: { Authorization: `Bearer ${t}` } });
    const f = r.ok ? ((await r.json()) as { name?: string; parents?: string[] }) : {};
    if (f.name) dirs.unshift(f.name);
    p = f.parents?.[0];
  }
  // folders reserved to some levels (lib/hangar.ts)
  if (!ok || !(await allow(dirs))) return null;
  return { name: meta.name, mimeType: meta.mimeType };
}

/** Download a file, only if it sits under the Hangar folder. */
export async function driveFile(id: string, allow: (dirs: string[]) => boolean | Promise<boolean> = () => true): Promise<{ body: ReadableStream; name: string } | null> {
  const meta = await driveCheck(id, allow);
  if (!meta) return null;
  const t = await token();
  const url = isGoogleDoc(meta.mimeType)
    ? `https://www.googleapis.com/drive/v3/files/${id}/export?mimeType=application/pdf`
    : `https://www.googleapis.com/drive/v3/files/${id}?alt=media&supportsAllDrives=true`;
  const r = await fetch(url, { headers: { Authorization: `Bearer ${t}` } });
  if (!r.ok || !r.body) return null;
  return { body: r.body, name: isGoogleDoc(meta.mimeType) ? `${meta.name}.pdf` : meta.name };
}
