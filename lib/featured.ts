// Pure helper (no Next imports) so the tests can load it.
export type Ranked = Record<string, { rank: number }>;

/** "In evidenza" (Tommy, 6/12/2026): the ticked pictures first, in the order set in the
 *  admin panel, then every other one in the usual order. Never only the ticked ones. */
export function featuredFirst<T>(list: T[], src: (x: T) => string, c: Ranked): T[] {
  const r = (x: T) => c[src(x)]?.rank ?? 0;
  return [...list.filter((x) => r(x) > 0).sort((a, b) => r(a) - r(b)), ...list.filter((x) => !r(x))];
}
