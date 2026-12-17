// Presenze e medaglie with the site as the reference (Tommy, 7/12/2026): the
// counters and the ribbons live in the database, the Google sheet of before is
// an archive and a new sheet gets a copy every night. The ribbons that the
// sheet computed with formulas are computed here the same way; the others are
// given by hand from the admin panel.
//
// The formulas of 527th_Database_PresenzeMedaglie (read from the .xlsx, 7/12):
//   Mesi = DATEDIF(Membro da; TODAY(); "M")      Anni = Mesi / 12
//   Cadetto       Mesi > 0          Aggressor     Mesi >= 6
//   Aggressor Yn  Anni >= n (n = 1…9, Y9+ from 9)
//   Presenza xN   527th >= N        JATF xN   JATF >= N   (N = 5, 10 … 50+)
//   Food Meets    Food >= 1         Food Meets xN   Food >= N (N = 2 … 10)
import { CATALOG, medalDef, wornRibbons, type SheetPilot } from "./awards.ts";

export type Col = "squadron" | "jatf" | "food";
export const COLS: Col[] = ["squadron", "jatf", "food"];

/** Series whose level the site computes: never ticked by hand. */
export const AUTO_SERIES = new Set(["aggressor", "presenza", "jatf-presenza", "food"]);
export const isAuto = (id: string) => AUTO_SERIES.has(medalDef(id)?.series ?? "");

/** The columns of the sheet, in its order (= the order of the rack), with the
 *  header that parseSheet recognises. The backup sheet is written with these. */
export const SHEET_COLUMNS: [string, string][] = [
  ["Founder", "founder"], ["Cadetto", "cadet-2"], ["Aggressor", "aggressor"],
  ...Array.from({ length: 8 }, (_, i): [string, string] => [`Aggressor Y${i + 1}`, `aggressor-year-${i + 1}`]), ["Aggressor Y9+", "aggressor-year-9"],
  ...Array.from({ length: 9 }, (_, i): [string, string] => [`Presenza x${(i + 1) * 5}`, `presenza-x${(i + 1) * 5}`]), ["Presenza x50+", "presenza-x50plus"],
  ["Food Meets", "food-meets"], ...Array.from({ length: 8 }, (_, i): [string, string] => [`Food Meets x${i + 2}`, `food-meets-x${i + 2}`]), ["Food Meets x10", "food-meets-x10plus"],
  ["Food Meets Host", "bordo-oro"], ["Shadow Medal", "shadow"],
  ["Croce di Cavaliere della Croce di Ferro con Fronde di Quercia in Oro, Spade e Diamanti", "iron-cross"],
  ["Abilitato JATF", "jatf"], ...Array.from({ length: 9 }, (_, i): [string, string] => [`JATF x${(i + 1) * 5}`, `jatf-x${(i + 1) * 5}`]), ["JATF x50+", "jatf-x50plus"],
  ["Joint FD-527", "fd-joint"], ["Op.Pussyspike", "pussyspike"], ["JATF 4th Year", "4th-jatf"], ["Chr. Dawn 2025", "jatf-christmasdawn"],
  ["Iniochos 2025", "iniochos2025"], ["Iniochos HON", "iniochos2025-honors"], ["Shadderstrike", "shadderstrike2026"], ["Shadder HON", "shadderstrike2026-honors"],
  ["Damascus Shield", "damascusshield2026"], ["Damascus Shield HON", "damascusshield2026-honors"],
  ["Editor", "editordoc"], ["Host/Tecnico", "server-tech"], ["Master AA", "master-aa"], ["Master AG", "master-ag"],
  ["Expert AF", "expert-airforce"], ["Instructor AF", "expert-airforce-instructor"], ["Expert Navy", "expert-navy"], ["Instructor Navy", "expert-navy-instructor"],
  ["Expert Helo", "expert-helo"], ["Instructor Helo", "expert-helo-instructor"], ["Expert RUS", "expert-russian-v2"], ["Expert NATO", "expert-nato"],
  ["Expert WWII", "expert-wwii"], ["Expert ColdWar", "expert-coldwar"],
];
const RANK = new Map(SHEET_COLUMNS.map(([, id], i) => [id, i]));
/** Rack order of the sheet: Founder always first (Tommy, 30/11/2026). */
export const rackRank = (id: string) => RANK.get(id) ?? 1000 + CATALOG.findIndex((m) => m.id === id);

const pad = (n: number) => String(n).padStart(2, "0");
export const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "YYYY-MM-DD" or "YYYY-MM" (day 1). */
function ymd(s: string): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(s ?? "");
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] ?? 1)] : null;
}

/** Whole months from `since` to `on`, as DATEDIF(…; "M"). */
export function monthsIn(since: string, on = today()): number {
  const a = ymd(since), b = ymd(on);
  if (!a || !b) return 0;
  const m = (b[0] - a[0]) * 12 + (b[1] - a[1]) - (b[2] < a[2] ? 1 : 0);
  return Math.max(0, m);
}

/** Every ribbon the formulas give (all levels, as the sheet ticks them). */
export function autoAwards(since: string, att: { squadron: number; jatf: number; food: number }, on = today()): string[] {
  // No "Membro da" = still a cadet (Tommy 17/12/2026): attendance counts, medals wait for the promotion.
  if (!ymd(since)) return [];
  const out: string[] = [];
  const mo = monthsIn(since, on);
  {
    // Cadetto from the day of the promotion, until Aggressor replaces it at six months.
    out.push("cadet-2");
    if (mo >= 6) out.push("aggressor");
    for (let y = 1; y <= 9; y++) if (mo / 12 >= y) out.push(`aggressor-year-${y}`);
  }
  for (let n = 5; n <= 50; n += 5) if (att.squadron >= n) out.push(n === 50 ? "presenza-x50plus" : `presenza-x${n}`);
  for (let n = 5; n <= 50; n += 5) if (att.jatf >= n) out.push(n === 50 ? "jatf-x50plus" : `jatf-x${n}`);
  if (att.food >= 1) out.push("food-meets");
  for (let n = 2; n <= 10; n++) if (att.food >= n) out.push(n === 10 ? "food-meets-x10plus" : `food-meets-x${n}`);
  return out;
}

/** Hand-given ribbons + the computed ones, collapsed to what is worn, in rack order. */
export function awardsFor(manual: string[], since: string, att: { squadron: number; jatf: number; food: number }, on = today()): string[] {
  const keep = manual.filter((id) => medalDef(id) && !isAuto(id) && !medalDef(id)!.overlay);
  return wornRibbons([...keep, ...autoAwards(since, att, on)], rackRank);
}

/** The ribbons of a worn list that a change gave or took: "Presenza x25" etc. */
export function awardDiff(before: string[], after: string[]) {
  const name = (id: string) => medalDef(id)?.name ?? id;
  const series = (id: string) => medalDef(id)?.series ?? id;
  const out: { id: string | null; from: string | null; text: string }[] = [];
  const bs = new Map(before.map((id) => [series(id), id])), as = new Map(after.map((id) => [series(id), id]));
  for (const [s, id] of as) { const was = bs.get(s); if (was !== id) out.push({ id, from: was ?? null, text: was ? `${name(was)} → ${name(id)}` : `+ ${name(id)}` }); }
  for (const [s, id] of bs) if (!as.has(s)) out.push({ id: null, from: id, text: `− ${name(id)}` });
  return out;
}

/** Missions before this day are already counted in the Excel sheet that was
 *  imported (Tommy, 17/12/2026): their attendance is never confirmed on the site,
 *  so they give no presences and no medals. Their statistics stay visible.
 *  What counts is the day of the mission (the event date), in Italian time. */
export const ATT_FROM = "2026-09-15";
export const romeDay = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? String(iso ?? "").slice(0, 10) : d.toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
};
/** True when the mission is in the Excel sheet already: no attendance from the site. */
export const inExcel = (date: string) => romeDay(date) < ATT_FROM;

/** Which counter an event adds to: missions to 527th, meetings to none.
 *  The editor can still choose JATF (a JATF mission on our calendar). */
export const defaultCol = (kind: string): Col | null => (kind === "meeting" ? null : "squadron");

/** A Tacview name that is just the pilot's own callsign: nothing to remember. */
export const plainName = (tac: string, name: string) => {
  const n = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  return n(name).length > 2 && n(tac).includes(n(name));
};

/** Suggested member for a Tacview name: a name saved in the database first, then
 *  the callsign in it, then the modex. Returns the id and where it came from. */
export function suggest(tac: string, users: { id: string; name: string; modex?: string | null }[], saved: { name: string; id: string | null; ignored?: boolean }[]): { id: string; why: "db" | "name" | "modex" | "ai" | "none" } {
  const s = saved.find((x) => x.name === tac);
  if (s?.ignored) return { id: "", why: "ai" };
  if (s?.id && users.some((u) => u.id === s.id)) return { id: s.id, why: "db" };
  const t = tac.toLowerCase().replace(/[^a-z0-9]/g, "");
  const byName = users.find((u) => { const n = u.name.toLowerCase().replace(/[^a-z0-9]/g, ""); return n.length > 2 && (t.includes(n) || n.includes(t)); });
  if (byName) return { id: byName.id, why: "name" };
  const mx = users.find((u) => u.modex && new RegExp(`(^|\\D)${u.modex}(\\D|$)`).test(tac));
  return mx ? { id: mx.id, why: "modex" } : { id: "", why: "none" };
}

/** Rows of the backup sheet, laid out like the archived one so parseSheet reads it back. */
export function sheetRows(pilots: SheetPilot[], stamp: string): (string | number)[][] {
  const head: (string | number)[] = ["", "", "Presenze", "", "", "", "", "", ...SHEET_COLUMNS.map(([h]) => h)];
  const sub = ["Aggressor", "Modex", "527th", "JATF", "Food Meets", "Membro da", "Mesi", "Anni"];
  const dmy = (s: string) => { const d = ymd(s); return d ? `${pad(d[2])}/${pad(d[1])}/${d[0]}` : ""; };
  const row = (p: SheetPilot) => {
    const has = new Set(allLevels(p));
    const mo = monthsIn(p.since);
    return [p.name, p.modex, p.attendance.squadron, p.attendance.jatf, p.attendance.food, dmy(p.since), mo, Math.round((mo / 12) * 100) / 100,
      ...SHEET_COLUMNS.map(([, id]) => (has.has(id) ? "AWARDED" : ""))];
  };
  return [head, sub, ...pilots.filter((p) => !p.grounded).map(row), [], ["LAST UPDATE"], [stamp], ["Copia scritta dal sito 527th.it: il riferimento è il database del sito."]];
}

/** A worn rack back to every level it stands for (Presenza x25 → x5…x25), as the sheet ticks them. */
export function allLevels(p: SheetPilot): string[] {
  const out = new Set<string>([...p.awards, ...p.overlays, ...autoAwards(p.since, p.attendance)]);
  for (const id of p.awards) {
    const m = medalDef(id);
    if (!m?.series || AUTO_SERIES.has(m.series)) continue;
    for (const x of CATALOG) if (x.series === m.series && (x.level ?? 0) <= (m.level ?? 0)) out.add(x.id);
  }
  return [...out];
}
