// Data of the chart layers of the Intel map (airways, waypoints, airspaces). They are not in this
// repository, which is public: an officer loads them from Pannello admin › Integrazioni, they stay in the
// "snapshots" table (one row per file, compressed) and only who is signed in reads them (Tommy, 27/12/2026).
import { gunzipSync, gzipSync } from "node:zlib";
import { THEATRES } from "./dcs-maps.ts";

/** Every file: <theatre>/<chart|airspaces>, plus the 1985 ones of Germany. */
export const CHART_FILES = THEATRES.flatMap((t) => ["chart", "airspaces", ...(t.id === "germania" ? ["chart-1985", "airspaces-1985"] : [])].map((f) => `${t.id}/${f}`));
const PREFIX = "chart:";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const chartOk = (v: unknown) => isObj(v) && ["pts", "aw", "tp", "nv", "nav", "ss", "ap"].every((k) => isObj(v[k])) && Array.isArray(v.cp)
  && Object.values(v.aw as Record<string, unknown[][]>).every((l) => Array.isArray(l) && l.every((g) => Array.isArray(g) && (v.pts as Obj)[String(g[0])] && (v.pts as Obj)[String(g[1])]));
const airOk = (v: unknown) => Array.isArray(v) && v.every((o) => isObj(o) && typeof o.n === "string" && Array.isArray(o.p) && o.p.length >= 6);

/** The loaded file: gzip of { "<theatre>/<file>": contents }. Null if it is not that, or a file is wrong. */
export function readPack(buf: Uint8Array): Record<string, unknown> | null {
  try {
    const j = JSON.parse(gunzipSync(buf, { maxOutputLength: 40e6 }).toString("utf8")) as unknown;
    if (!isObj(j) || !Object.keys(j).length) return null;
    return Object.entries(j).every(([k, v]) => CHART_FILES.includes(k) && (k.includes("/chart") ? chartOk(v) : airOk(v))) ? j : null;
  } catch { return null; }
}

const mem = new Map<string, { at: number; gz: Buffer | null }>();
/** One file, compressed; null if it was never loaded. Kept in memory for ten minutes. */
export async function chartFile(name: string): Promise<Buffer | null> {
  const m = mem.get(name); if (m && Date.now() - m.at < 600e3) return m.gz;
  const row = await (await import("./db/snapshots.ts")).readSnapshot(PREFIX + name);
  const gz = row ? Buffer.from(row.data, "base64") : null;
  if (gz) mem.set(name, { at: Date.now(), gz });
  return gz;
}
export async function savePack(pack: Record<string, unknown>) {
  const { saveSnapshot } = await import("./db/snapshots.ts");
  for (const [k, v] of Object.entries(pack)) await saveSnapshot(PREFIX + k, gzipSync(JSON.stringify(v), { level: 9 }).toString("base64"));
  mem.clear();
}
/** How many files are loaded and when. */
export async function chartState(): Promise<{ files: number; of: number; at: string | null }> {
  const rows = await (await (await import("./db/index.ts")).db()).selectFrom("snapshots").select("fetched_at").where("source", "like", `${PREFIX}%`).execute();
  return { files: rows.length, of: CHART_FILES.length, at: rows.map((r) => String(r.fetched_at)).sort().at(-1) ?? null };
}
