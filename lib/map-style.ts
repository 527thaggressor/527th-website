// Colours of the base map (Tommy 19/12/2026, preview mappa-chiara-v1): grey by default, sand or green,
// with a slider that darkens it up to the original dark map. The sea is blue (19/12).
import type { MapStyle } from "./intel-map.ts";

type RGB = [number, number, number];
/** lo / hi: land at sea level and on the mountains; sea; line colour of borders and the grid. */
type Pal = { lo: RGB; hi: RGB; sea: RGB };
/** Tommy 19/12 (mappa-colori-v4, mappa-mare-v1): Grigio 1, Sabbia 3, Verde 2; the sea always the same
 *  turquoise blue, a little less saturated than Blu 4. */
const SEA: RGB = [44, 118, 160];
const PAL: Record<MapStyle, Pal> = {
  grey: { lo: [124, 128, 134], hi: [172, 175, 180], sea: SEA },
  sand: { lo: [156, 118, 66], hi: [198, 162, 108], sea: SEA },
  green: { lo: [60, 80, 46], hi: [110, 128, 88], sea: SEA },
};
/** The original dark map (before 19/12). */
const DARK: Pal = { lo: [37, 39, 44], hi: [62, 65, 72], sea: [19, 36, 58] };
const mix = (a: RGB, b: RGB, k: number): RGB => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k)) as RGB;
export const hex = (c: RGB) => "#" + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0")).join("");

export type MapLook = { style?: MapStyle; dark?: number };
export function palette(l: MapLook = {}): Pal & { light: boolean } {
  const p = PAL[l.style ?? "grey"] ?? PAL.grey, k = Math.max(0, Math.min(1, l.dark ?? 0));
  return { lo: mix(p.lo, DARK.lo, k), hi: mix(p.hi, DARK.hi, k), sea: mix(p.sea, DARK.sea, k), light: k < 0.5 };
}
/** feComponentTransfer values that turn the dark relief images (made for the dark map) into the palette:
 *  a linear map per channel fitted on the land (low and high). */
export function reliefFilter(l: MapLook = {}): { slope: number; intercept: number }[] {
  const p = palette(l);
  return [0, 1, 2].map((i) => { const a = (p.hi[i] - p.lo[i]) / (DARK.hi[i] - DARK.lo[i]); return { slope: a, intercept: (p.lo[i] - a * DARK.lo[i]) / 255 }; });
}
