// Where each member flies from, for the members' map in the Roster only (Tommy 11/12/2026).
// Members write it themselves in the Ops desk; the site finds the place (Open-Meteo
// geocoding, free, no key) and keeps it rounded to ~10 km so the map is never precise.
// Aggressors and cadets wait for an officer or warrant; officers and warrants save at once.

export type Place = { name: string; area?: string; country?: string; lat: number; lon: number };
export type LocEntry = { place?: Place; at?: string; pending?: Place & { at: string } };
export type LocState = Record<string, LocEntry>;

/** ~0.1° (about 10 km): enough for a map that cannot be zoomed, never a street. */
export const roundCoord = (v: number) => Math.round(v * 10) / 10;
export const STAFF = ["officer", "warrant"];
export const isStaff = (level: string | undefined) => STAFF.includes(level ?? "");

const clean = (s: unknown, n: number) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n);

/** A place as sent by the browser, checked and rounded; null when not valid. */
export function toPlace(p: unknown): Place | null {
  const o = (p ?? {}) as Record<string, unknown>;
  const name = clean(o.name, 80), lat = Number(o.lat), lon = Number(o.lon);
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const area = clean(o.area, 80), country = clean(o.country, 60);
  return { name, ...(area ? { area } : {}), ...(country ? { country } : {}), lat: roundCoord(lat), lon: roundCoord(lon) };
}

/** Open-Meteo's search answer as our places (towns only, rounded). */
export function fromGeocoding(json: unknown): Place[] {
  const rs = ((json ?? {}) as { results?: Record<string, unknown>[] }).results ?? [];
  const out: Place[] = [];
  for (const r of rs) {
    const p = toPlace({ name: r.name, area: r.admin1, country: r.country, lat: r.latitude, lon: r.longitude });
    if (p && !out.some((x) => x.name === p.name && x.area === p.area && x.country === p.country)) out.push(p);
  }
  return out.slice(0, 6);
}

/** "Milano, Lombardia, Italia". */
export const placeLabel = (p: Place) => [p.name, p.area !== p.name ? p.area : undefined, p.country].filter(Boolean).join(", ");

/** The member sets a place: staff at once, the others wait for a confirmation. */
export function setOwn(s: LocState, id: string, place: Place, level: string, at: string): LocState {
  const e = s[id] ?? {};
  return { ...s, [id]: isStaff(level) ? { place, at } : { ...e, pending: { ...place, at } } };
}
/** An officer or warrant sets (or corrects) someone's place: saved at once. */
export const setBy = (s: LocState, id: string, place: Place, at: string): LocState => ({ ...s, [id]: { place, at } });
export function approve(s: LocState, id: string, at: string): LocState {
  const p = s[id]?.pending; if (!p) return s;
  const { at: _a, ...place } = p; void _a;
  return { ...s, [id]: { place, at } };
}
export function dropPending(s: LocState, id: string): LocState {
  const e = s[id]; if (!e?.pending) return s;
  const { pending: _p, ...rest } = e; void _p;
  return rest.place ? { ...s, [id]: rest } : without(s, id);
}
export function remove(s: LocState, id: string): LocState {
  const e = s[id]; if (!e) return s;
  return e.pending ? { ...s, [id]: { pending: e.pending } } : without(s, id);
}
const without = (s: LocState, id: string) => { const n = { ...s }; delete n[id]; return n; };

/** The map's city string ("Name (lat, lon)", read by lib/cities.ts locate()). */
export const mapCity = (p: Place) => `${p.name} (${p.lat}, ${p.lon})`;

/** Showcase viewers (Tommy 14/12/2026): the place name hidden, the position kept. */
export const MASK = "••••••";
const maskPlace = <T extends Place>(p: T): T => ({ ...p, name: MASK, area: p.area ? MASK : undefined, country: p.country ? MASK : undefined });
export const maskLocations = (st: LocState): LocState =>
  Object.fromEntries(Object.entries(st).map(([id, e]) => [id, { ...e, ...(e.place ? { place: maskPlace(e.place) } : {}), ...(e.pending ? { pending: maskPlace(e.pending) } : {}) }]));
