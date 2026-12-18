// Database reads for the pages, cached like the sheet fetch was. The sync
// refreshes the tag as soon as it has written new data.
// One hour as a safety net: every change already refreshes the tag (Vercel ISR Writes, 18/12/2026: the
// shortest cache of a page sets how often the whole page is rebuilt).
import { unstable_cache } from "next/cache";
import { readPilots } from "./pilots.ts";

export const PILOTS_TAG = "pilots";
export const cachedPilots = unstable_cache(readPilots, ["db-pilots"], { revalidate: 3600, tags: [PILOTS_TAG] });
