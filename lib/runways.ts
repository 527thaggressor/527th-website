// Runways for the Landing Board (Tommy 8/12/2026). The Tacview doesn't have them: they come
// from DCS once per map (Airbase:getRunways(): centre, true course, length and width, in DCS's
// flat x/z, the same as the Tacview's V/U) and from the statics Tommy puts on each aiming point
// in a .miz, because not every DCS runway is painted where ICAO puts the marks. Until a runway
// is here, its landings are graded without touchdown point and centreline ("pista non rilevata").
//
// thr = centre of the threshold of this landing direction; hdg = true course of the landing;
// aim = measured distance from the threshold to the start of the aiming point (m), when known.

export type Runway = { map: string; ab: string; name: string; thr: { x: number; z: number }; hdg: number; len: number; wid: number; aim?: number; tdz?: number };

export const RUNWAYS: Runway[] = [];

/** ICAO (Annex 14): aiming point by landing distance available. */
export const aimDist = (r: Pick<Runway, "len" | "aim">) => r.aim ?? (r.len < 800 ? 150 : r.len < 1200 ? 250 : r.len < 2400 ? 300 : 400);

/** The runway of a touchdown at (u, v) rolling out on `axis`: on it (or within 300 m of it) and within 25° of its course. */
export function runwayFor(u: number, v: number, axis: number, list: Runway[] = RUNWAYS): Runway | undefined {
  let best: Runway | undefined, bd = Infinity;
  for (const r of list) {
    const d = Math.abs(((axis - r.hdg + 540) % 360) - 180);
    if (d > 25) continue;
    const h = (r.hdg * Math.PI) / 180, dz = u - r.thr.z, dx = v - r.thr.x;
    const along = dz * Math.sin(h) + dx * Math.cos(h), cross = dz * Math.cos(h) - dx * Math.sin(h);
    if (along < -300 || along > r.len + 300 || Math.abs(cross) > r.wid / 2 + 300) continue;
    const s = Math.abs(cross) + Math.max(0, -along, along - r.len);
    if (s < bd) { bd = s; best = r; }
  }
  return best;
}
