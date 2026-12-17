// Registro dei Tacview (Tommy 10/12/2026): every Tacview loaded on the site leaves a record
// (item "tacfile" of its event, ref = SHA-256 of the file), so the Pannello admin lists them
// all and loading the very same file again asks before overwriting. "Identical" means the same
// bytes, whatever the name; Tacviews loaded before the registry existed (no fingerprint) are
// recognised by name and size.

import { tacviewPilots } from "./debrief.ts";

export type TacOrigin = "panel" | "post" | "dks" | "extra";
export const TAC_ORIGINS: TacOrigin[] = ["panel", "post", "dks", "extra"];
/** What is saved for each file. */
export type TacFile = { sha: string; name: string; size: number; pilots?: number; dur?: number; origin: TacOrigin; byName?: string; author?: string; rec?: string;
  /** pilots counts clients only (Tommy 17/12/2026); older records counted the AI too. */
  cl?: true };
/** One row of the registry / one match of the duplicate check. */
export type TacRow = TacFile & { event: string; title: string; date: string; at: string;
  /** Who recorded it, as a 527th name when the Author is matched to a member, otherwise the Author itself. */
  recBy?: string; test?: boolean; legacy?: boolean; official?: boolean; fileId?: string; imported?: boolean; att?: number };

/** SHA-256 of the file, in hex (the browser does it, the file never travels for this). */
export async function tacSha(f: Blob): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Tacview from a server with a recording delay (Tommy 17/12/2026: Foothold 5/5, Pretense 29/4): the
 *  header has PlaybackDelay and every moving object's position is encrypted (only the altitude is in
 *  clear), so no launch, kill or landing can be read. Tacview decodes it: the copy saved with
 *  File › Save As has the positions in clear (but not the last 10 minutes, the delay). */
export function tacDelayed(head: string): boolean {
  const d = Number(/(?:^|\n)0,PlaybackDelay=([\d.]+)/.exec(head.slice(0, 20_000))?.[1] ?? 0);
  return d > 0;
}

/** The first `max` characters of a Tacview (plain .acmi or zipped), without reading the whole file. */
export async function acmiHead(f: Blob, max = 3_000_000): Promise<string> {
  const buf = new Uint8Array(await f.slice(0, 4096).arrayBuffer());
  if (buf[0] !== 0x50 || buf[1] !== 0x4b) return new TextDecoder().decode(new Uint8Array(await f.slice(0, max).arrayBuffer()));
  const dv = new DataView(buf.buffer);
  const method = dv.getUint16(8, true), csize = dv.getUint32(18, true), nlen = dv.getUint16(26, true), xlen = dv.getUint16(28, true);
  const start = 30 + nlen + xlen;
  const data = f.slice(start, csize ? start + csize : undefined);
  if (method === 0) return new TextDecoder().decode(new Uint8Array(await data.slice(0, max).arrayBuffer()));
  const rd = data.stream().pipeThrough(new DecompressionStream("deflate-raw")).pipeThrough(new TextDecoderStream()).getReader();
  let out = "";
  while (out.length < max) { const { done, value } = await rd.read(); if (done) break; out += value; }
  await rd.cancel().catch(() => undefined);
  return out.slice(0, max);
}

/** Pilots (clients only, AI left out), length in seconds, who recorded it (header Author) and when (RecordingTime, UTC). */
export function tacFacts(text: string): { pilots: number; dur: number; author?: string; rec?: string; cl: true } {
  const times = [...text.slice(-300_000).matchAll(/\n#([\d.]+)/g)];
  const dur = times.length ? Math.round(Number(times[times.length - 1][1])) : 0;
  const pilots = tacviewPilots(text).length;
  const head = text.slice(0, 20_000);
  const get = (k: string) => new RegExp(`(?:^|\\n)0,${k}=([^\\n]*)`).exec(head)?.[1]?.trim() ?? "";
  const author = get("Author").slice(0, 100), rec = get("RecordingTime");
  return { pilots, dur, ...(author ? { author } : {}), ...(Date.parse(rec) ? { rec } : {}), cl: true };
}

// Who recorded a Tacview (Tommy 17/12/2026): the file name carries the local time of the PC that
// recorded it ("Tacview-20261102-004755-…"), the header the same moment in UTC: the difference is
// that PC's time zone (Italy +1 in winter, +2 in summer).
/** UTC offset of the recording PC in minutes, or null when the name has no time or the gap is not a zone. */
export function tacZone(name: string, rec?: string): number | null {
  const m = /Tacview-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/.exec(name);
  const t = rec ? Date.parse(rec) : NaN;
  if (!m || !Number.isFinite(t)) return null;
  const local = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  const off = Math.round((local - t) / 900_000) * 15;
  return Math.abs(off) <= 14 * 60 ? off : null;
}
/** "UTC+1", "UTC-5", "UTC+5:30", "UTC". */
export function zoneLabel(min: number): string {
  if (!min) return "UTC";
  const a = Math.abs(min);
  return `UTC${min < 0 ? "-" : "+"}${Math.floor(a / 60)}${a % 60 ? `:${String(a % 60).padStart(2, "0")}` : ""}`;
}
