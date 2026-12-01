// Reads the group's Google Sheet (shared "anyone with the link can view").
// With the database (DATABASE_URL) the site reads the copy the sync saves every
// 10 minutes (lib/sync.ts), so it keeps working if Google is down; without it,
// Next caches the fetch and refreshes it every 10 minutes. Either way a ribbon
// assigned in the sheet shows on the site within minutes, with no deploy.
import { parseCsv, parseSheet, type SheetPilot } from "./awards.ts";
import { SNAPSHOT_CSV } from "./awards-snapshot.ts";

// The sheet id stays out of the public code: MEDALS_SHEET_ID on Vercel. Without it
// the site uses the snapshot.
export const SHEET_ID = process.env.MEDALS_SHEET_ID ?? "";
export const SHEET_TAB = "Presenze";
export const REFRESH_SECONDS = 600;

// The gviz CSV types each column by its majority and blanks the cells that do
// not fit, so the "Modex"/"527th"/"JATF" header cells of numeric columns came
// back empty and attendance read as 0 on the live site. The plain CSV export
// keeps every cell as text; gviz stays as a fallback.
const URLS = [
  `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv${process.env.MEDALS_SHEET_GID ? `&gid=${process.env.MEDALS_SHEET_GID}` : ""}`,
  `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&headers=0&sheet=${encodeURIComponent(SHEET_TAB)}`,
];

/** Straight from Google, no cache: used by the sync. Also returns the CSV, kept as a copy. */
export async function fetchSheet(): Promise<{ pilots: SheetPilot[]; csv: string } | null> {
  if (!SHEET_ID) return null;
  for (const url of URLS) {
    try {
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10000) });
      if (!res.ok) continue;
      const csv = await res.text();
      const pilots = parseSheet(parseCsv(csv));
      if (pilots.length && pilots.some((p) => p.attendance.squadron > 0)) return { pilots, csv };
    } catch { /* try the next source */ }
  }
  return null;
}

export async function loadSheet(): Promise<{ pilots: SheetPilot[]; live: boolean }> {
  if (process.env.DATABASE_URL) {
    try {
      const pilots = await (await import("./db/cached.ts")).cachedPilots();
      if (pilots.length) return { pilots, live: true };
    } catch { /* database down or still empty: read the sheet */ }
  }
  for (const url of SHEET_ID ? URLS : []) {
    try {
      const res = await fetch(url, { next: { revalidate: REFRESH_SECONDS }, signal: AbortSignal.timeout(8000) });
      if (!res.ok) continue;
      const pilots = parseSheet(parseCsv(await res.text()));
      if (pilots.length && pilots.some((p) => p.attendance.squadron > 0)) return { pilots, live: true };
    } catch { /* try the next source */ }
  }
  return { pilots: parseSheet(parseCsv(SNAPSHOT_CSV)), live: false };
}
