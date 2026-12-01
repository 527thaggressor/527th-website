// Database reads for the pages, cached like the sheet fetch was. The sync
// refreshes the tag as soon as it has written new data.
import { unstable_cache } from "next/cache";
import { readPilots } from "./pilots.ts";

export const PILOTS_TAG = "pilots";
export const cachedPilots = unstable_cache(readPilots, ["db-pilots"], { revalidate: 600, tags: [PILOTS_TAG] });
