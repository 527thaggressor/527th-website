// Files moved from the FTP to Google Drive (Tommy, 17/12/2026: Vercel's free traffic). The old
// FTP paths saved in events and items become "drive:<id>" with src "drive"; the rest is untouched.
import { DRIVE_PATH } from "./drive-links.ts";

const clean = (p: string) => p.replace(/^\/+/, "");

/** Rewrites every file object { src: "ftp", path } found in the map; returns the new value and how many changed. */
export function moveToDrive(v: unknown, map: Record<string, string>): { value: unknown; n: number } {
  let n = 0;
  const walk = (x: unknown): unknown => {
    if (Array.isArray(x)) return x.map(walk);
    if (!x || typeof x !== "object") return x;
    const o = x as Record<string, unknown>;
    if (o.src === "ftp" && typeof o.path === "string" && map[clean(o.path)]) { n++; return { ...o, src: "drive", path: DRIVE_PATH + map[clean(o.path)] }; }
    return Object.fromEntries(Object.entries(o).map(([k, y]) => [k, walk(y)]));
  };
  const value = walk(v);
  return { value, n };
}
