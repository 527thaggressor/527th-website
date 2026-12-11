// Members' positions for the Roster map (lib/locations-core.ts): kept in the "snapshots"
// table under "locations" as { discordId: { place, at, pending } }.
import { unstable_cache } from "next/cache";
import { fromGeocoding, type LocState, type Place } from "./locations-core.ts";

export const LOC_TAG = "locations";
const SNAP = "locations";

export async function readLocations(): Promise<LocState> {
  const { readSnapshot } = await import("./db/snapshots.ts");
  const s = await readSnapshot(SNAP);
  return s ? (JSON.parse(s.data) as LocState) : {};
}
export async function writeLocations(s: LocState) {
  await (await import("./db/snapshots.ts")).saveSnapshot(SNAP, JSON.stringify(s));
  try { (await import("next/cache")).revalidateTag(LOC_TAG); } catch { /* outside a request */ }
}

/** Confirmed places only, for the map: { discordId: place }. Empty without the database. */
export const mapPlaces = unstable_cache(async (): Promise<Record<string, Place>> => {
  if (!process.env.DATABASE_URL) return {};
  try {
    const s = await readLocations();
    return Object.fromEntries(Object.entries(s).flatMap(([id, e]) => (e.place ? [[id, e.place]] : [])));
  } catch { return {}; }
}, ["locations"], { revalidate: 3600, tags: [LOC_TAG] });

/** Towns matching what the member wrote (Open-Meteo geocoding: free, no key, worldwide). */
export async function geocode(q: string, lang: string): Promise<Place[]> {
  const u = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=${lang === "en" ? "en" : "it"}&format=json`;
  const r = await fetch(u, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`geocoding ${r.status}`);
  return fromGeocoding(await r.json());
}
