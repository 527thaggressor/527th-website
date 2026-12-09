// Top Hook and Top Landing by period (Tommy 9/12/2026). In the Navy the Top Hook goes to the
// best grade average of a line period or a cruise, with a minimum number of traps; here
// officers and warrants choose, in Standard e parametri, what the average is taken on:
// the last N passes, the last N weeks or months, this year, the latest campaign, or two dates.
import type { FlightLog } from "./flight-log.ts";
import type { Params } from "./stats-params.ts";

/** 0 last N, 1 last N weeks, 2 last N months, 3 this year, 4 latest campaign, 5 from–to (yyyymmdd). */
export type TopMode = 0 | 1 | 2 | 3 | 4 | 5;
export type TopRule = { mode: TopMode; n: number; from: number; to: number; min: number };
export const TOP_MODES: TopMode[] = [0, 1, 2, 3, 4, 5];

/** "th" = Top Hook, "tl" = Top Landing. */
export function topRule(p: Params, k: "th" | "tl"): TopRule {
  const n = (id: string, d: number) => { const v = p[id]; return typeof v === "number" && isFinite(v) ? v : d; };
  const mode = Math.round(n(`${k}Mode`, 0));
  return { mode: (mode >= 0 && mode <= 5 ? mode : 0) as TopMode, n: Math.max(1, Math.round(n(`${k}N`, 10))), from: n(`${k}From`, 0), to: n(`${k}To`, 0), min: Math.max(1, Math.round(n(k === "th" ? "topHook" : "tlMin", 5))) };
}

const ymd = (d: Date) => d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
export const ymdText = (v: number) => (v ? `${v % 100}/${Math.floor(v / 100) % 100}/${Math.floor(v / 10000)}` : "…");

/** The latest campaign flown, from the log's events (they are in date order). */
export const latestCampaign = (log: FlightLog) => [...log.events].reverse().find((e) => e.campaign)?.campaign;

/** Which events count for the rule (null = all of them: "last N" cuts by count, not by date). */
export function eventsIn(log: FlightLog, r: TopRule, now = Date.now()): Set<number> | null {
  if (r.mode === 0) return null;
  const keep = new Set<number>();
  const camp = r.mode === 4 ? latestCampaign(log) : undefined;
  const d = new Date(now);
  const since = r.mode === 1 ? now - r.n * 7 * 864e5 : r.mode === 2 ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - r.n, d.getUTCDate()) : 0;
  log.events.forEach((e, i) => {
    const t = Date.parse(e.date);
    const ok = r.mode === 1 || r.mode === 2 ? t >= since && t <= now
      : r.mode === 3 ? new Date(t).getUTCFullYear() === d.getUTCFullYear()
      : r.mode === 4 ? !!camp && e.campaign === camp
      : (!r.from || ymd(new Date(t)) >= r.from) && (!r.to || ymd(new Date(t)) <= r.to);
    if (ok) keep.add(i);
  });
  return keep;
}

/** How many of the passes or landings go into the average: N with "last N", all of the period otherwise. */
export const lastOf = (r: TopRule) => (r.mode === 0 ? r.n : Number.MAX_SAFE_INTEGER);

/** What the average is taken on, in words, for the boards and the pilot page. */
export function topRuleText(r: TopRule, lang: string, log?: FlightLog, unit: "th" | "tl" = "th"): string {
  const en = lang === "en";
  const what = unit === "th" ? (en ? "traps" : "appontaggi") : (en ? "landings" : "atterraggi");
  switch (r.mode) {
    case 0: return en ? `last ${r.n} ${what}` : `ultimi ${r.n} ${what}`;
    case 1: return en ? `last ${r.n} week${r.n === 1 ? "" : "s"}` : r.n === 1 ? "ultima settimana" : `ultime ${r.n} settimane`;
    case 2: return en ? `last ${r.n} month${r.n === 1 ? "" : "s"}` : r.n === 1 ? "ultimo mese" : `ultimi ${r.n} mesi`;
    case 3: return en ? `year ${new Date().getUTCFullYear()}` : `anno ${new Date().getUTCFullYear()}`;
    case 4: return (log && latestCampaign(log)) || (en ? "latest campaign" : "ultima campagna");
    default: return en ? `from ${ymdText(r.from)} to ${ymdText(r.to)}` : `dal ${ymdText(r.from)} al ${ymdText(r.to)}`;
  }
}
