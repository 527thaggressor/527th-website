import { unstable_cache, revalidateTag } from "next/cache";
import { ftpReady, readText, writeText } from "@/lib/ftp";
import { dbReady } from "@/lib/db";
// Profile choices by Discord id: in the database when DATABASE_URL is set
// (lib/db/profiles.ts), before that a small JSON on the FTP (".527th/profili.json",
// hidden from the Hangar). Motto (pilot page quote) and the 3 favourite
// modules, or "auto" to take them from the statistics (DKS) once they're connected.
export type Profile = { motto?: string; top?: string[] | "auto"; by?: string; at?: string };
export const PROFILES_FILE = ".527th/profili.json";
const FILE = PROFILES_FILE;

/** The JSON on the FTP (also read once by the sync, to import it). */
export async function readProfilesFtp(): Promise<Record<string, Profile>> {
  if (!ftpReady()) return {};
  try { return JSON.parse((await readText(FILE)) ?? "{}"); } catch { return {}; }
}

async function read(): Promise<Record<string, Profile>> {
  if (dbReady()) {
    try { return await (await import("@/lib/db/profiles")).readProfilesDb(); } catch { /* database down: fall back to the FTP copy */ }
  }
  return readProfilesFtp();
}
/** For the pages: cached 5 minutes, refreshed at once when someone saves. */
export const profiles = unstable_cache(read, ["profiles"], { revalidate: 3600, tags: ["profiles"] });

export const cleanMotto = (m: unknown) => (typeof m === "string" ? m.replace(/[\x00-\x1f]/g, " ").trim().slice(0, 120) : undefined);
export const cleanTop = (t: unknown, known: string[]): Profile["top"] | undefined =>
  t === "auto" ? "auto" : Array.isArray(t) ? [...new Set(t.filter((x): x is string => typeof x === "string" && known.includes(x)))].slice(0, 3) : undefined;

export async function saveProfile(id: string, patch: Profile) {
  if (dbReady()) {
    const m = await import("@/lib/db/profiles");
    const p = { ...(await m.readProfilesDb())[id], ...patch, at: new Date().toISOString() };
    await m.writeProfileDb(id, p);
    revalidateTag("profiles");
    return p;
  }
  const all = await readProfilesFtp();
  all[id] = { ...all[id], ...patch, at: new Date().toISOString() };
  await writeText(FILE, JSON.stringify(all));
  revalidateTag("profiles");
  return all[id];
}
