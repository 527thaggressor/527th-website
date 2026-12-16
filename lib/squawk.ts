// IFF codes of an event (Tommy, 16/12/2026; scheme from the thread "Studiare i codici squawk").
// Mode 3/A (the squawk): one code per aircraft, P·VV·N, octal digits:
//   P  = the package (0-7). Two packages share a digit: the first uses flights 01-37, the second 41-77.
//   VV = the flight inside the package (01-37 or 41-77), N = the position in the formation (1-7).
// Codes that must never come out: emergencies, VFR/IFR conspicuity, national use. With VV ≥ 01 and
// N ≥ 1, xx00, 0000, 1000, 2000 and 7000 never appear; the ranges below are skipped by hand.
// Mode 1: two octal digits from the primary task (same task = same code), see MODE1.
import type { Coal, OpData, OpFlight } from "./ops.ts";

/** Package slots in the order they're handed out: every digit's lower half, then the upper halves (7 has none). */
const SLOTS: { p: number; hi: boolean }[] = [
  ...[1, 2, 3, 4, 5, 6, 7, 0].map((p) => ({ p, hi: false })),
  ...[1, 2, 3, 4, 5, 6, 0].map((p) => ({ p, hi: true })),
];
/** Flight numbers (octal, two digits) a package slot may use. */
export function flightCodes(p: number, hi: boolean): string[] {
  const out: string[] = [];
  for (let a = hi ? 4 : 0; a <= (hi ? 7 : 3); a++) for (let b = 0; b <= 7; b++) {
    if (a === (hi ? 4 : 0) && b === 0) continue;                 // 00 and 40 are not flights
    const vv = a * 8 + b, code = `${a}${b}`;
    if (p === 0 && vv >= 0o01 && vv <= 0o07) continue;            // 0001-0077: SAR, police, ships
    if (p === 1 && vv >= 0o20 && vv <= 0o27) continue;            // 1200-1277: VFR (USA)
    if (p === 4 && vv >= 0o40 && vv <= 0o47) continue;            // 4400-4477: reserved (USA)
    if (p === 7 && vv >= 0o40) continue;                          // 7400-7777: UAV, emergencies, radar test
    out.push(code);
  }
  return out;
}
const isOct2 = (s?: string) => !!s && /^[0-7]{2}$/.test(s) && s !== "00";

/** The flights of the event in squawk order: fixed ones as the editor listed them, then the opened ones in order. */
type Fl = { key: string; coal: Coal; pack?: string; sq?: string };
export type SquawkMap = {
  /** First digit of each package ("_blue"/"_red" = the flights outside any package). */
  pack: Record<string, string>;
  /** "P VV" of each flight (the position digit is the seat). */
  flight: Record<string, string>;
};
export const packKey = (pack: string | undefined, coal: Coal) => pack || `_${coal}`;

export function squawks(op: Pick<OpData, "fixed" | "packs" | "coals">, opened: { key: string; coal?: string; pack?: string }[] = []): SquawkMap {
  const fl: Fl[] = [
    ...op.fixed.map((f: OpFlight) => ({ key: f.id, coal: f.coal, pack: f.pack, sq: f.sq })),
    ...opened.map((f) => ({ key: f.key, coal: (f.coal === "red" ? "red" : "blue") as Coal, pack: f.pack })),
  ];
  const packs = op.packs ?? [];
  // Groups in order: each coalition's packages, then its flights outside packages (only when there are some).
  const groups: { key: string; p?: number }[] = [];
  for (const c of op.coals) {
    for (const k of packs.filter((x) => x.coal === c)) groups.push({ key: k.id, p: k.p });
    if (fl.some((f) => f.coal === c && (!f.pack || !packs.some((k) => k.id === f.pack)))) groups.push({ key: `_${c}` });
  }
  const used = new Set<number>();
  const slotOf: Record<string, { p: number; hi: boolean }> = {};
  // Hand-picked digits first (the first free half of that digit), then the others in order.
  for (const g of groups) if (g.p != null && g.p >= 0 && g.p <= 7) {
    const i = SLOTS.findIndex((s, j) => s.p === g.p && !used.has(j));
    const j = i >= 0 ? i : SLOTS.findIndex((s) => s.p === g.p);
    used.add(j); slotOf[g.key] = SLOTS[j];
  }
  for (const g of groups) if (!slotOf[g.key]) {
    const j = SLOTS.findIndex((_, x) => !used.has(x));
    if (j < 0) continue;                                          // more than 15 packages: no code
    used.add(j); slotOf[g.key] = SLOTS[j];
  }
  const out: SquawkMap = { pack: {}, flight: {} };
  for (const g of groups) {
    const s = slotOf[g.key]; if (!s) continue;
    out.pack[g.key] = String(s.p);
    const mine = fl.filter((f) => packKey(f.pack && packs.some((k) => k.id === f.pack) ? f.pack : undefined, f.coal) === g.key);
    const codes = flightCodes(s.p, s.hi);
    const taken = new Set(mine.filter((f) => isOct2(f.sq)).map((f) => f.sq!));
    for (const f of mine) if (isOct2(f.sq)) out.flight[f.key] = `${s.p}${f.sq}`;
    const free = codes.filter((c) => !taken.has(c));
    for (const f of mine) if (!isOct2(f.sq)) { const c = free.shift(); if (c) out.flight[f.key] = `${s.p}${c}`; }
  }
  return out;
}
/** The squawk of one seat: "1011"; empty when the flight has no code or the position is past 7. */
export const seatSquawk = (m: SquawkMap, flight: string, slot: number) => (m.flight[flight] && slot >= 0 && slot < 7 ? `${m.flight[flight]}${slot + 1}` : "");
/** What the pages show for a flight and a package: "101X", "1XXX". */
export const flightMask = (m: SquawkMap, flight: string) => (m.flight[flight] ? `${m.flight[flight]}X` : "");
export const packMask = (m: SquawkMap, key: string) => (m.pack[key] != null ? `${m.pack[key]}XXX` : "");

/** The flight digits still free in a package, for the manual menu (the flight's own value included). */
export function freeFlightCodes(op: Pick<OpData, "fixed" | "packs" | "coals">, flightId: string): string[] {
  const f = op.fixed.find((x) => x.id === flightId); if (!f) return [];
  const m = squawks(op);
  const key = packKey(f.pack && op.packs?.some((k) => k.id === f.pack) ? f.pack : undefined, f.coal);
  const p = m.pack[key]; if (p == null) return [];
  const slot = SLOTS.filter((s) => String(s.p) === p);
  const others = new Set(op.fixed.filter((x) => x.id !== flightId && isOct2(x.sq) && packKey(x.pack, x.coal) === key).map((x) => x.sq!));
  // Both halves of the digit may be the package's: offer the half its automatic code is in.
  const auto = m.flight[flightId]?.slice(1) ?? "";
  const hi = auto ? Number(auto[0]) >= 4 : false;
  const s = slot.find((x) => x.hi === hi) ?? slot[0];
  return flightCodes(s.p, s.hi).filter((c) => !others.has(c));
}

// ——— Mode 1 (Tommy 16/12): from the primary task; same task, same code ———
export const MODE1: Record<string, string> = {
  "training": "01", "bfm/acm": "01", "ferry": "01",
  "red air": "02",
  "barcap": "10", "dca": "10", "havcap": "10", "tarcap": "10", "rescap": "10", "ambushcap": "10", "cap": "10",
  "sweep": "11", "escort": "12", "intercept": "13",
  "strike": "20", "oca": "20", "runway attack": "20",
  "sead": "21", "dead": "21",
  "cas": "22", "bai": "22", "scar": "22",
  "anti-ship": "23", "tasmo": "23",
  "recon": "30", "fac(a)": "31",
  "tanker": "40",
  "transport": "42", "air assault": "42",
  "csar": "43", "medevac": "43",
};
const FALLBACK = "03";
/** Codes for the tasks typed by hand ("Altro…"): the first free one, the same name keeps its code; then 03. */
const SPARE = ["60", "61", "62", "63", "70", "71", "72", "73"];
/** Mode 1 of every flight of the event (fixed and opened), by key. Typed tasks get the spare codes in order of appearance. */
export function modes1(op: Pick<OpData, "fixed">, opened: { key: string; task: string }[] = [], known: (t: string) => boolean = () => false): Record<string, string> {
  const spare = new Map<string, string>();
  const out: Record<string, string> = {};
  for (const f of [...op.fixed.map((x) => ({ key: x.id, task: x.task })), ...opened]) {
    const t = f.task.trim().toLowerCase();
    if (MODE1[t]) { out[f.key] = MODE1[t]; continue; }
    if (known(f.task)) { out[f.key] = FALLBACK; continue; }      // a listed task without a family (e.g. AWACS)
    if (!spare.has(t)) spare.set(t, SPARE[spare.size] ?? FALLBACK);
    out[f.key] = spare.get(t)!;
  }
  return out;
}
