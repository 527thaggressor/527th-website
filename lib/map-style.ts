// Colours of the base map (Tommy 19/12/2026, preview mappa-chiara-v1): light grey by default, sand or green,
// with a slider that darkens it up to the original dark map. The sea is a light greyish blue.
import type { MapStyle } from "./intel-map.ts";

type RGB = [number, number, number];
/** lo / hi: land at sea level and on the mountains; sea; line colour of borders and the grid. */
type Pal = { lo: RGB; hi: RGB; sea: RGB };
const PAL: Record<MapStyle, Pal> = {
  grey: { lo: [196, 199, 203], hi: [232, 233, 235], sea: [148, 166, 184] },
  sand: { lo: [205, 190, 158], hi: [236, 226, 204], sea: [146, 168, 186] },
  green: { lo: [170, 186, 152], hi: [220, 228, 206], sea: [146, 168, 186] },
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
