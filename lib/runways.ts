// Runways for the Landing Board (Tommy 8/12/2026). The Tacview doesn't have them. The geometry
// (threshold, course, length, width) of every map is in runways-data.ts: the real runways
// projected into DCS's flat x/z, the same as the Tacview's V/U. The aiming points come from the
// statics Tommy puts on them in a .miz (runways-aim.ts, written by scripts/miz-aim.ts), because
// not every DCS runway is painted where ICAO puts the marks: until then the ICAO distance by
// length is used. A runway that isn't here: its landings are graded without touchdown point and
// centreline ("pista non rilevata").
//
// thr = centre of the threshold of this landing direction; hdg = course of the landing on the DCS
// grid; aim = measured distance from the threshold to the start of the aiming point (m).

import { AIRBASE_DATA } from "./airbases-data.ts";
import { RUNWAY_DATA } from "./runways-data.ts";
import { RUNWAY_AIM, RUNWAY_NEW } from "./runways-aim.ts";
import { RUNWAY_DCS } from "./runways-dcs.ts";
import { aimCentre } from "./runway-marks.ts";

export type Runway = { map: string; ab: string; name: string; thr: { x: number; z: number }; hdg: number; len: number; wid: number; lat?: number; lon?: number; aim?: number; tdz?: number };

export const runwayKey = (r: Pick<Runway, "map" | "ab" | "name">) => `${r.map}|${r.ab}|${r.name}`;

/** The table's runway on DCS's own axis (Tommy 19/12, Runway Export): the real runway projected into DCS can be some
 *  metres off the one DCS draws (Incirlik 23: ~9 m), and the centreline must be DCS's. The DCS runway that runs within
 *  4° of the course and 60 m of the threshold: the threshold slides onto its line (same distance along it), the course
 *  becomes its course. Without an export for that map the table stays as it is. */
function onDcsAxis(map: string, x: number, z: number, hdg: number): { x: number; z: number; hdg: number } {
  for (const [m, , ax, az, bx, bz] of RUNWAY_DCS) {
    if (m !== map) continue;
    let c = (Math.atan2(bz - az, bx - ax) * 180) / Math.PI;
    const d = (((hdg - c) % 360) + 540) % 360 - 180;
    if (Math.abs(d) > 176) c += 180; else if (Math.abs(d) > 4) continue;
    const h = (c * Math.PI) / 180, ux = Math.cos(h), uz = Math.sin(h);
    const along = (x - ax) * ux + (z - az) * uz, cross = (z - az) * ux - (x - ax) * uz;
    if (Math.abs(cross) > 60) continue;
    return { x: ax + along * ux, z: az + along * uz, hdg: Math.round((((c % 360) + 360) % 360) * 100) / 100 };
  }
  return { x, z, hdg };
}

export const RUNWAYS: Runway[] = RUNWAY_DATA.map(([map, ab, name, x0, z0, hdg0, len, wid, lat, lon]) => {
  const { x, z, hdg } = onDcsAxis(map, x0, z0, hdg0);
  const r: Runway = { map, ab, name, thr: { x, z }, hdg, len, wid, lat, lon };
  const m = RUNWAY_AIM[runwayKey(r)];
  if (m) Object.assign(r, m);
  return r;
}).concat(RUNWAY_NEW);

/** Centre of the aiming point from the threshold: measured (r.aim = start of its stripes) or the
 *  one of the runway's length class (runway-marks.ts, Tommy 9/12: on the 150 m steps, 450 m on long runways). */
export const aimDist = (r: Pick<Runway, "len" | "aim">) => aimCentre(r.len, r.aim);

/** Where (u, v) is from the threshold of r: metres along the course and to its right. */
export function onAxis(r: Runway, u: number, v: number) {
  const h = (r.hdg * Math.PI) / 180, dz = u - r.thr.z, dx = v - r.thr.x;
  return { along: dz * Math.sin(h) + dx * Math.cos(h), cross: dz * Math.cos(h) - dx * Math.sin(h) };
}

/** The runway of a touchdown at (u, v) rolling out on `axis`: on it (or within 300 m of it) and
 *  within 25° of its course. Every map has its own x/z, so with the place (lat, lon) only the
 *  runways near it count. */
export function runwayFor(u: number, v: number, axis: number, list: Runway[] = RUNWAYS, ll?: [number, number]): Runway | undefined {
  let best: Runway | undefined, bd = Infinity;
  for (const r of list) {
    if (ll && r.lat !== undefined && r.lon !== undefined && (Math.abs(ll[0] - r.lat) > 0.3 || Math.abs(ll[1] - r.lon) > 0.3)) continue;
    const d = Math.abs(((axis - r.hdg + 540) % 360) - 180);
    if (d > 25) continue;
    const { along, cross } = onAxis(r, u, v);
    if (along < -300 || along > r.len + 300 || Math.abs(cross) > r.wid / 2 + 300) continue;
    const s = Math.abs(cross) + Math.max(0, -along, along - r.len);
    if (s < bd) { bd = s; best = r; }
  }
  return best;
}

/** Whether (u, v) is within `m` metres of a runway of the table (an airport: runway, taxiways, aprons), whatever the course. */
export function nearRunway(u: number, v: number, m: number, list: Runway[] = RUNWAYS, ll?: [number, number]): boolean {
  return list.some((r) => {
    if (ll && r.lat !== undefined && r.lon !== undefined && (Math.abs(ll[0] - r.lat) > 0.3 || Math.abs(ll[1] - r.lon) > 0.3)) return false;
    const { along, cross } = onAxis(r, u, v);
    return Math.hypot(Math.max(0, -along, along - r.len), Math.max(0, Math.abs(cross) - r.wid / 2)) <= m;
  });
}

/** Whether (u, v) is within `m` metres of the reference point of a DCS airbase (every map's
 *  airports, also those not yet in the runway table): told apart from a stop in the open. */
export function nearAirbase(u: number, v: number, m = 4500, ll?: [number, number]): boolean {
  return AIRBASE_DATA.some(([, , x, z, lat, lon]) => (!ll || (Math.abs(ll[0] - lat) <= 0.3 && Math.abs(ll[1] - lon) <= 0.3)) && Math.hypot(u - z, v - x) <= m);
}
