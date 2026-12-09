// Runway marks and touchdown bands by runway length (Tommy 9/12/2026, "Taratura pista ICAO").
// ICAO Annex 14 classes of landing distance available; the marks are the ones Tommy set on the
// preview, measured on real runways (Dubai 30L: aiming point centred at 450 m, ~50 m long, touchdown
// zone stripes ~25 m). Our rule: the centre of the aiming point sits on one of the 150 m steps of the
// touchdown zone pairs and takes that pair's place; the pairs keep their fixed positions (150 … 900 m,
// 3-3-2-2-1-1 stripes) and are centred on their step.

export type RwClass = "a" | "b" | "c" | "d";
export const rwClass = (len: number): RwClass => (len < 800 ? "a" : len < 1200 ? "b" : len < 2400 ? "c" : "d");

/** pat: ICAO touchdown zone pattern (A one 3 m bar a side, B groups of 1,8 m stripes); aim: centre of
 *  the aiming point from the threshold; aL/aW: its stripes' length and width; aS: space between their
 *  inner sides (the touchdown zone pairs too); tL: touchdown zone stripe length; thL: threshold stripe
 *  length; cS/cG: centreline stripe and gap; all in metres. */
export type Marks = { pat: "A" | "B"; aim: number; aL: number; aW: number; aS: number; tL: number; thL: number; cS: number; cG: number };

export const MARKS: Record<RwClass, Marks> = {
  a: { pat: "A", aim: 150, aL: 30, aW: 4, aS: 6, tL: 22.5, thL: 30, cS: 30, cG: 20 },
  b: { pat: "A", aim: 300, aL: 30, aW: 6, aS: 9, tL: 22.5, thL: 30, cS: 30, cG: 20 },
  c: { pat: "B", aim: 300, aL: 45, aW: 6, aS: 18, tL: 25, thL: 30, cS: 30, cG: 20 },
  d: { pat: "B", aim: 450, aL: 50, aW: 8, aS: 18, tL: 25, thL: 30, cS: 30, cG: 20 },
};
export const marksOf = (len: number) => MARKS[rwClass(len)];

/** Centre of the aiming point from the threshold: measured in DCS (a static on the start of its
 *  stripes, runways-aim.ts) or the one of the runway's class. */
export const aimCentre = (len: number, measuredStart?: number) => (measuredStart !== undefined ? measuredStart + marksOf(len).aL / 2 : marksOf(len).aim);

/** ICAO number of touchdown zone pairs by landing distance available. */
export const tdzPairsN = (len: number) => (len < 900 ? 1 : len < 1200 ? 2 : len < 1500 ? 3 : len < 2400 ? 4 : 6);

/** The touchdown zone pairs drawn: start of the stripes (m from the threshold) and how many stripes
 *  a side. Fixed steps of 150 m up to the ICAO number and half the runway; the step under the aiming
 *  point stays empty (it doesn't push the others further). */
export function tdzPairs(len: number, aim: number): { at: number; n: number }[] {
  const m = marksOf(len), STR = [3, 3, 2, 2, 1, 1], out: { at: number; n: number }[] = [];
  const a0 = aim - m.aL / 2, a1 = aim + m.aL / 2;
  for (let k = 0; k < tdzPairsN(len); k++) {
    const step = 150 * (k + 1), at = step - m.tL / 2;
    if (step >= len / 2) break;
    if (Math.abs(step - aim) < 1 || (at + m.tL > a0 - 10 && at < a1 + 10)) continue;
    out.push({ at, n: m.pat === "A" ? 1 : STR[k] });
  }
  return out;
}

/** Threshold stripes a side by runway width (ICAO: 18 m 4, 23 m 6, 30 m 8, 45 m 12, 60 m 16 in all). */
export const thrStripes = (wid: number) => (wid >= 60 ? 8 : wid >= 45 ? 6 : wid >= 30 ? 4 : wid >= 23 ? 3 : 2);
