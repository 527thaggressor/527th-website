// Registro dei Tacview (Tommy 10/12/2026): every Tacview loaded on the site leaves a record
// (item "tacfile" of its event, ref = SHA-256 of the file), so the Pannello admin lists them
// all and loading the very same file again asks before overwriting. "Identical" means the same
// bytes, whatever the name; Tacviews loaded before the registry existed (no fingerprint) are
// recognised by name and size.

export type TacOrigin = "panel" | "post" | "dks" | "extra";
export const TAC_ORIGINS: TacOrigin[] = ["panel", "post", "dks", "extra"];
/** What is saved for each file. */
export type TacFile = { sha: string; name: string; size: number; pilots?: number; dur?: number; origin: TacOrigin; byName?: string };
/** One row of the registry / one match of the duplicate check. */
export type TacRow = TacFile & { event: string; title: string; date: string; at: string; test?: boolean; legacy?: boolean; official?: boolean; fileId?: string; imported?: boolean; att?: number };

/** SHA-256 of the file, in hex (the browser does it, the file never travels for this). */
export async function tacSha(f: Blob): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Pilots (human slots) and length in seconds, from the ACMI text: for the registry. */
export function tacFacts(text: string): { pilots: number; dur: number } {
  const times = [...text.slice(-300_000).matchAll(/\n#([\d.]+)/g)];
  const dur = times.length ? Math.round(Number(times[times.length - 1][1])) : 0;
  const pilots = new Set([...text.matchAll(/Type=[^,\n]*Air[^\n]*?Pilot=([^,\n]+)/g)].map((m) => m[1].trim())).size;
  return { pilots, dur };
}
