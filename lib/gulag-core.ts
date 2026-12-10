// The Gulag (Tommy, 9-10/12/2026): a joke role on the Discord server, "Presto nel
// gulag", that the admins give by hand to whoever talks nonsense or insults the
// sacred aircraft. The site only reads it: it marks the pilot (Roster, profile,
// Ops desk, a card in the corner for the detainee) and takes the role away after
// a set time ("Durata del Gulag" in Standard e parametri, 30 days by default).
// MEE6 already announces arrest and release in #touchdown-zone; the arrest time
// comes from those announcements, so it also holds for who was jailed before.
// Pure logic here, so it can be tested; Discord and the database are in lib/gulag.ts.

export const GULAG_ROLE = "1243618047667732490";
export const TOUCHDOWN_CHANNEL = "978780171534471180";
export const GULAG_DAYS = 30;

/** Discord id → arrest time (ISO). */
export type GulagState = Record<string, { since: string }>;
export type Msg = { timestamp: string; content?: string; embeds?: { description?: string; title?: string }[]; author?: { bot?: boolean } };

const ARREST = /<@!?(\d{5,25})>[^<]*spedit[oa] nel gulag/i;

/** Latest arrest announcement by MEE6 for each member, from the channel's messages (any order). */
export function arrestsFrom(msgs: Msg[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of msgs) {
    if (m.author && m.author.bot === false) continue;
    for (const t of [m.content ?? "", ...(m.embeds ?? []).flatMap((e) => [e.description ?? "", e.title ?? ""])]) {
      const r = ARREST.exec(t);
      if (r && (!out[r[1]] || out[r[1]] < m.timestamp)) out[r[1]] = m.timestamp;
    }
  }
  return out;
}

/** How old an announcement can be and still be the one of this arrest (the sync can run late). */
export const FRESH_MS = 86400_000;

/** Who has the role now, with the arrest time: kept from before if they were already in,
 *  else MEE6's announcement if it is from the last day, else now. An older announcement is
 *  from an earlier arrest: using it released on sight who had just been put back (10/12/2026). */
export function nextState(prev: GulagState, jailed: string[], arrests: Record<string, string>, nowIso: string): GulagState {
  const out: GulagState = {};
  const now = Date.parse(nowIso);
  for (const id of jailed) {
    const a = arrests[id];
    out[id] = prev[id] ?? { since: a && a <= nowIso && now - Date.parse(a) <= FRESH_MS ? a : nowIso };
  }
  return out;
}

export const releaseAt = (since: string, days: number) => new Date(Date.parse(since) + days * 86400_000).toISOString();

/** Who has served their time. */
export const due = (s: GulagState, days: number, nowIso: string) =>
  Object.keys(s).filter((id) => releaseAt(s[id].since, days) <= nowIso);

/** Whole days left, as the flip clock shows them (0 on the last day). */
export const daysLeft = (until: string, nowMs: number) => Math.max(0, Math.floor((Date.parse(until) - nowMs) / 86400_000));

/** "Rilascio tra 23 giorni", "Rilascio tra 1 giorno", "Rilascio entro oggi". */
export function releaseText(until: string, nowMs: number, en: boolean) {
  const n = daysLeft(until, nowMs);
  if (!n) return en ? "Release within a day" : "Rilascio entro un giorno";
  return en ? `Release in ${n} ${n === 1 ? "day" : "days"}` : `Rilascio tra ${n} ${n === 1 ? "giorno" : "giorni"}`;
}

/** Countdown parts for the flip clock: days, hours, minutes, seconds. */
export function countdown(until: string, nowMs: number) {
  let s = Math.max(0, Math.floor((Date.parse(until) - nowMs) / 1000));
  const d = Math.floor(s / 86400); s %= 86400;
  const h = Math.floor(s / 3600); s %= 3600;
  return { d, h, m: Math.floor(s / 60), s: s % 60 };
}

/** "10.12.2026" in Rome time: the date on the placard. */
export const plateDate = (iso: string) =>
  new Intl.DateTimeFormat("it-IT", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Rome" }).format(new Date(iso)).replace(/\//g, ".");
