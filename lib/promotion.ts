// Time in the squadron counts from the day a member becomes an Aggressor (Tommy,
// 17/12/2026), not from the day they joined the Discord server. Discord doesn't say
// when a role was given, so the sync remembers each member's level and, when a cadet
// (or a newcomer) turns up as Aggressor, Warrant or Officer, writes that day as
// "Membro da". Cadets don't count: no date, no medals, but their attendance is kept
// and gives its medals at promotion. The Cadetto ribbon is worn from that day until
// the Aggressor one (six months) replaces it.
// Role given, taken and given again: the first date stands, and the pilot goes in
// "Date da controllare" (Presenze e medaglie) so an officer can set the right one
// (a role given by mistake for a moment shouldn't count).
// Pure logic here, so it can be tested; the job is rankJob in lib/db/presenze.ts.

export const FULL = ["officer", "warrant", "aggressor"];

/** Discord id → level last seen ("" = no squadron role). */
export type Ranks = Record<string, string>;
/** Discord id → first day as Aggressor, every change of the role seen by the site, and whether to check it. */
export type RankHist = Record<string, { first: string; moves: { at: string; on: boolean }[]; check: boolean }>;
export type RankRow = { key: string; id: string | null; since: string };
export type RankStep =
  | { kind: "since"; id: string; key: string | null; since: string; why: "new" | "back" }   // key null: make the row
  | { kind: "cadet"; id: string; key: string; was: string };                              // a cadet with a date: take it away

/** What to change, from the levels seen last time and now. With no levels saved yet
 *  (first run) nobody is promoted: the levels are only remembered. */
export function rankSteps(prev: Ranks | null, now: Ranks, rows: RankRow[], hist0: RankHist, day: string): { steps: RankStep[]; hist: RankHist } {
  const hist: RankHist = structuredClone(hist0);
  const byId = new Map(rows.filter((r) => r.id).map((r) => [r.id!, r]));
  const steps: RankStep[] = [];
  for (const [id, lvl] of Object.entries(now)) {
    const row = byId.get(id), was = prev?.[id] ?? "";
    const full = FULL.includes(lvl), wasFull = FULL.includes(was);
    if (prev && wasFull && !full && hist[id]) {
      // Role taken away: remembered, and an officer checks the date.
      hist[id].moves.push({ at: day, on: false });
      hist[id].check = true;
    }
    if (lvl === "cadet") { if (row?.since) steps.push({ kind: "cadet", id, key: row.key, was: row.since }); continue; }
    if (!prev || !full || wasFull) continue;
    const h = hist[id];
    if (h) {
      // Given again: the first date stands, to be checked.
      h.moves.push({ at: day, on: true });
      h.check = true;
      if (!row || row.since !== h.first) steps.push({ kind: "since", id, key: row?.key ?? null, since: h.first, why: "back" });
    } else if (!row || !row.since) {
      hist[id] = { first: day, moves: [{ at: day, on: true }], check: false };
      steps.push({ kind: "since", id, key: row?.key ?? null, since: day, why: "new" });
    }
  }
  return { steps, hist };
}
