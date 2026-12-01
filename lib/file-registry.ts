import { readText, writeText } from "@/lib/ftp";
import { dbReady } from "@/lib/db";
// The file register: who uploaded each file, the delete requests and a log of what
// was done. In the database when DATABASE_URL is set (lib/db/registry.ts); before
// that, a small JSON file on the FTP itself (".527th/registro.json", hidden from the Hangar).
export type Who = { id: string; name: string };
export type DelRequest = { id: string; path: string; by: Who; at: string; state: "pending" | "approved" | "denied"; who?: Who; when?: string };
export type LogRow = { at: string; who: Who; act: "upload" | "replace" | "rename" | "delete" | "mkdir" | "request" | "approve" | "deny"; path: string; to?: string };
export type Registry = { owners: Record<string, Who & { at: string }>; requests: DelRequest[]; log: LogRow[] };

export const REGISTRY_FILE = ".527th/registro.json";
const empty = (): Registry => ({ owners: {}, requests: [], log: [] });

/** The JSON register on the FTP (also read once by the sync, to import it). */
export async function readRegistryFtp(): Promise<Registry> {
  const t = await readText(REGISTRY_FILE);
  if (!t) return empty();
  try { return { ...empty(), ...(JSON.parse(t) as Partial<Registry>) }; } catch { return empty(); }
}

export async function readRegistry(): Promise<Registry> {
  if (dbReady()) return (await import("@/lib/db/registry")).readRegistryDb();
  return readRegistryFtp();
}

/** Read, change and write back. The log keeps the last 1000 rows (all of them in the database). */
export async function updateRegistry<T>(fn: (r: Registry) => T): Promise<T> {
  const r = await readRegistry();
  if (dbReady()) {
    const before: Registry = structuredClone(r);
    const out = fn(r);
    await (await import("@/lib/db/registry")).writeRegistryDb(before, r, r.log.slice(before.log.length));
    return out;
  }
  const out = fn(r);
  r.log = r.log.slice(-1000);
  await writeText(REGISTRY_FILE, JSON.stringify(r));
  return out;
}

export const logRow = (r: Registry, who: Who, act: LogRow["act"], path: string, to?: string) => r.log.push({ at: new Date().toISOString(), who, act, path, ...(to ? { to } : {}) });
