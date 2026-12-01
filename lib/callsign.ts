// Flight callsigns for dynamic-slot events.
// Rules decided by the squadron:
//   6 = event commander, 7 = instructors / training, 8 = helicopters / CSAR,
//   9 = reserved (never drawn), 1-5 = drawn at random.
// The same name + number is never used twice in one event.

export type FlightKind = "standard" | "commander" | "instructor" | "rotary";

export const RESERVED_NUMBER: Record<Exclude<FlightKind, "standard">, number> = {
  commander: 6,
  instructor: 7,
  rotary: 8,
};

export const RANDOM_NUMBERS = [1, 2, 3, 4, 5] as const;

export type Taken = { name: string; number: number };

/** Random integer in [0, n). Injectable so tests are deterministic. */
export type Rng = (n: number) => number;
const defaultRng: Rng = (n) => Math.floor(Math.random() * n);

/**
 * Picks a flight callsign that is not already used in the event.
 * `preferredName` is the editor's fixed name; otherwise one is drawn from `names`.
 * Returns null when every combination is taken.
 */
export function pickCallsign(
  kind: FlightKind,
  names: string[],
  taken: Taken[],
  opts: { preferredName?: string; rng?: Rng } = {},
): Taken | null {
  const rng = opts.rng ?? defaultRng;
  const numbers = kind === "standard" ? [...RANDOM_NUMBERS] : [RESERVED_NUMBER[kind]];
  const pool = opts.preferredName ? [opts.preferredName] : names;
  const used = new Set(taken.map((t) => `${t.name.toLowerCase()}#${t.number}`));
  const free: Taken[] = [];
  for (const name of pool) {
    for (const number of numbers) {
      if (!used.has(`${name.toLowerCase()}#${number}`)) free.push({ name, number });
    }
  }
  if (free.length === 0) return null;
  return free[rng(free.length)];
}

/** "Colt", 3, 2 -> "Colt 3-2" */
export function formatPosition(name: string, number: number, position: number): string {
  return `${name} ${number}-${position}`;
}
