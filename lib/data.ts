import type { ExternalEvent } from "./ics";
// Pilots, attendance and medals come from the group's Google Sheet (lib/sheet.ts).
// Later: levels and nicknames from the Discord sync, stats from DCSServerBot.
// Events are still sample data.

import { parseNickname } from "./nickname.ts";
import { guildMembers, avatarIndex, memberIndex, fromRoles, avatarUrl } from "./discord.ts";
import { DISCORD_IDS } from "./pilot-ids.ts";
import { CATALOG, medalDef, type SheetPilot } from "./awards.ts";
import { loadSheet } from "./sheet.ts";

export type Level = "officer" | "warrant" | "aggressor" | "cadet";
export const LEVELS: Level[] = ["officer", "warrant", "aggressor", "cadet"];

export type Qualification =
  | "navy-expert" | "navy-instructor"
  | "airforce-expert" | "airforce-instructor"
  | "helo-expert" | "helo-instructor"
  | "a2a-expert" | "a2g-expert";

export type Medal = {
  id: string;
  name: string;
  description: { it: string; en: string };
  medal?: string;  // full medal image (public/medals/full-medals)
  ribbon: string;  // ribbon bar image (public/medals/ribbons)
  case?: string;   // case image shown on click (public/medals/medal-cases)
  order: number;   // precedence, lower first
};

export type AwardedMedal = { medal: string; date?: string; by?: string; frame?: string };

export type Pilot = {
  discordId: string;
  nickname: string;     // raw Discord server nickname
  avatar?: string;      // Discord avatar URL, when the bot is configured
  level: Level;
  qualifications: Qualification[];
  joined: string;       // YYYY-MM
  medals: AwardedMedal[];
  attendance: { squadron: number; jatf: number; food: number };
  combatReady: string[];  // aircraft the pilot is ready to fly in an operation
  combatReadyExample?: boolean; // true while the sheet has no "Combat Ready" column for them
  aka?: string;         // current Discord name, when it differs from the callsign
  city?: string;        // approximate location for the members map, set by admins
  motto?: string;       // the pilot's own quote or motto; hidden when empty
  stats?: {             // from DCSServerBot, later
    hours: number; events: number; killsAir: number; killsGround: number;
    deaths: number; landings: number;
    perAircraft: { aircraft: string; hours: number }[];
  };
};

// One full medal and one case per medal family: every level of a series
// (e.g. Presenza x5..x50+) shares the same medal and case images.
export function mediaKey(id: string) {
  if (id === "cadet-2") return "cadet";
  if (id === "aggressor" || id.startsWith("aggressor-year-")) return "aggressor";
  if (id.startsWith("presenza-")) return "presenza";
  if (id.startsWith("food-meets")) return "food-meets";
  if (/^jatf-x\d/.test(id)) return "jatf-presenza";
  if (id.startsWith("iniochos")) return "iniochos";
  if (id.startsWith("shadderstrike")) return "shadderstrike";
  if (id.startsWith("damascusshield")) return "damascusshield";
  return id;
}
// Levels that have their own full medal, with the device of that level on the
// drape (Tommy, 30/11/2026); the others use the family medal.
const OWN_MEDAL = new Set([
  ...Array.from({ length: 9 }, (_, i) => `aggressor-year-${i + 1}`),
  ...[10, 15, 20, 25, 30, 35, 40, 45].flatMap((n) => [`presenza-x${n}`, `jatf-x${n}`]), "presenza-x50plus", "jatf-x50plus",
  ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => `food-meets-x${n}`), "food-meets-x10plus",
  "iniochos2025-honors", "shadderstrike2026-honors", "damascusshield2026-honors",
]);
export const medalKey = (id: string) => (OWN_MEDAL.has(id) ? id : mediaKey(id));
const NO_CASE = new Set(["damascusshield"]);

export const MEDALS: Medal[] = CATALOG.map((m, i) => ({
  id: m.id, name: m.name,
  description: { it: m.description, en: m.en?.description ?? m.description },
  ribbon: `/medals/ribbons/${m.id}.webp`,
  ...(m.ribbonOnly ? {} : {
    medal: `/medals/full-medals/${medalKey(m.id)}.webp`,
    ...(NO_CASE.has(mediaKey(m.id)) ? {} : { case: `/medals/medal-cases/${mediaKey(m.id)}.webp` }),
  }),
  order: i,
}));

// Levels until the Discord role sync is in place (Tommy, 30/11/2026).
const LEVEL_BY_NAME: Record<string, Level> = { ienatom: "officer", ned: "officer", freccia: "officer", parro: "warrant", spin: "warrant" };

// Badges shown on the profile, derived from the ribbons in the sheet.
const QUAL_BY_RIBBON: Record<string, Qualification> = {
  "expert-airforce": "airforce-expert", "expert-airforce-instructor": "airforce-instructor",
  "expert-navy": "navy-expert", "expert-navy-instructor": "navy-instructor",
  "expert-helo": "helo-expert", "expert-helo-instructor": "helo-instructor",
  "master-aa": "a2a-expert", "master-ag": "a2g-expert",
};
// The medal behind each qualification badge (for the badge's tooltip).
export const MEDAL_BY_QUAL = Object.fromEntries(Object.entries(QUAL_BY_RIBBON).map(([m, q]) => [q, m])) as Partial<Record<Qualification, string>>;

// Example aircraft from the qualifications, shown until the sheet has a
// "Combat Ready" column (or the Discord roles carry them).
const EXAMPLE_AIRCRAFT: Record<string, string[]> = {
  "expert-airforce": ["F-16C", "A-10C II"], "expert-navy": ["F/A-18C", "F-14B"], "expert-helo": ["AH-64D", "UH-1H"],
  "expert-airforce-instructor": ["F-16C", "A-10C II"], "expert-navy-instructor": ["F/A-18C", "F-14B"], "expert-helo-instructor": ["AH-64D", "UH-1H"],
  "expert-coldwar": ["F-4E"], "expert-wwii": ["Bf 109 K-4"], "expert-russian-v2": ["MiG-29"],
};
const exampleAircraft = (awards: string[]) => {
  const list = [...new Set(awards.flatMap((id) => EXAMPLE_AIRCRAFT[id] ?? []))].slice(0, 5);
  return list.length ? list : ["F/A-18C"];
};

// Combat Ready aircraft confirmed by Tommy (30/11/2026), until the sheet has its
// "Combat Ready" column. null = the aircraft from the qualifications are right.
const READY: Record<string, string[] | null> = {
  freccia: ["F/A-18C", "A-10C II", "F-14A/B"], ienatom: ["F/A-18C", "F-14A/B", "F-15E"], ned: ["F-16C", "A-10C II", "F-15E"],
  spin: ["F-16C", "F-4E"], parro: ["F/A-18C", "A-10C II", "A-4E"], redcharlie: ["F-16C"], "zio sam": ["F/A-18C", "Mi-24P", "MiG-21"],
  andrewalbus: ["MiG-21", "F-4E", "AH-64D"], wender: ["A-10C II", "F/A-18C", "F-16C"], angel: ["A-10C II", "F/A-18C", "F-16C"],
  luthor: ["F/A-18C", "A-10C II", "AH-64D"], spione88: ["F-16C", "AH-64D", "A-10C II"], cooper: ["F/A-18C"], uranium: ["F-16C", "A-10C II", "F-14A/B"],
  albe: null, raptor: null, gri: null, elgri: null, draka: null, lobo: null, pimo: null,
};
// Example motto for the preview, until pilots write their own from the profile.
const MOTTO: Record<string, string> = { ienatom: "Train hard, fly together." };
// Where each pilot flies from, until the sheet has its "Città" column (which wins).
// Private (members' map, admins only), so it lives in the PILOT_CITIES env var on
// Vercel, not in the public code: JSON {"callsign": "City"}, keys lowercase,
// letters and digits only.
const CITY: Record<string, string> = (() => {
  try { return JSON.parse(process.env.PILOT_CITIES ?? "{}"); } catch { return {}; }
})();
const readyFor = (sp: SheetPilot) => {
  if (sp.aircraft?.length) return { list: sp.aircraft, example: false };
  const k = sp.name.toLowerCase();
  if (k in READY) return { list: READY[k] ?? exampleAircraft(sp.awards), example: false };
  return { list: exampleAircraft(sp.awards), example: true };
};

export function pilotFromSheet(sp: SheetPilot): Pilot {
  const ready = readyFor(sp);
  return {
    discordId: `sheet-${sp.modex || sp.name}`,
    nickname: sp.modex ? `${sp.modex} | {527th} ${sp.name}` : sp.name,
    level: LEVEL_BY_NAME[sp.name.toLowerCase()] ?? (sp.awards.includes("cadet-2") ? "cadet" : "aggressor"),
    // Instructor supersedes Expert of the same branch, so only the Instructor badge shows.
    qualifications: sp.awards.flatMap((id) => (QUAL_BY_RIBBON[id] ? [QUAL_BY_RIBBON[id]] : [])),
    joined: sp.since,
    medals: sp.awards.map((medal) => {
      // e.g. Food Meets Host: a golden frame on the worn Food Meets ribbon
      const frame = sp.overlays.find((o) => medalDef(o)?.overlay === medalDef(medal)?.series);
      return frame ? { medal, frame: `/medals/ribbons/${frame}.webp` } : { medal };
    }),
    attendance: sp.attendance,
    combatReady: ready.list,
    combatReadyExample: ready.example,
    motto: sp.motto ?? MOTTO[sp.name.toLowerCase()],
    city: sp.city ?? CITY[sp.name.toLowerCase().replace(/[^a-z0-9]/g, "")],
  };
}

export function pilotView(p: Pilot) {
  const n = parseNickname(p.nickname);
  return { ...p, modex: n.modex, callsign: n.callsign, slug: n.callsign.toLowerCase().replace(/[^a-z0-9]+/g, "-") };
}
export type PilotView = ReturnType<typeof pilotView>;

export async function pilots(): Promise<PilotView[]> {
  const [{ pilots: rows }, { guild, members }] = await Promise.all([loadSheet(), guildMembers()]);
  const avatars = avatarIndex(members, guild), member = memberIndex(members);
  const used = new Set<string>();
  const fromSheet = rows.filter((r) => !r.grounded).map(pilotFromSheet).map(pilotView).map((p) => {
    // Same person even after a rename on Discord: the Discord id first, then modex, then callsign.
    const id = rows.find((r) => r.name === p.callsign)?.discordId ?? DISCORD_IDS[p.callsign.toLowerCase()];
    const byId = id ? members.find((x) => x.user.id === id) : undefined;
    // Out of the squadron (Tommy, 6/12/2026): a pilot whose Discord account has no
    // squadron role any more, or has left the server, is no longer shown.
    if (id && members.length && (!byId || !fromRoles(byId.roles).level)) return null;
    const m = byId ?? member(p.modex, p.callsign);
    if (!m) return p;
    used.add(m.user.id);
    // Discord roles give the level and the Expert badges; Instructor comes from the sheet
    // and supersedes Expert of the same branch.
    const r = fromRoles(m.roles);
    const instr = p.qualifications.filter((q) => q.endsWith("-instructor"));
    const quals = [...instr, ...r.quals.filter((q) => !instr.includes(q.replace("-expert", "-instructor") as Qualification))];
    const dnick = parseNickname(m.nick || m.user.global_name || m.user.username), dn = dnick.callsign;
    // The sheet's ID column can come back empty: the modex on Discord fills it.
    const modex = p.modex || (dnick.modex && dnick.modex !== "CDT" ? dnick.modex : p.modex);
    const level = r.level ?? p.level;
    // Cadets don't count time in the squadron: it starts with the Aggressor role (Tommy 17/12/2026).
    return { ...p, modex, discordId: m.user.id, avatar: avatarUrl(m, guild) ?? avatars.find(p.modex, p.callsign), level, joined: level === "cadet" ? "" : p.joined, qualifications: m.roles ? quals : p.qualifications,
      aka: dn && dn.toLowerCase() !== p.callsign.toLowerCase() ? dn : undefined };
  });
  // Squadron members on Discord who are not in the sheet yet (new pilots, cadets):
  // no medals or attendance until the sheet has them.
  const fromDiscord = members.filter((m) => !used.has(m.user.id) && fromRoles(m.roles).level).map((m) => {
    const r = fromRoles(m.roles);
    const p: Pilot = {
      discordId: m.user.id, nickname: m.nick || m.user.global_name || m.user.username, level: r.level!, qualifications: r.quals,
      // Not the day they joined the Discord server: "Membro da" comes with the Aggressor role.
      joined: "", medals: [], attendance: { squadron: 0, jatf: 0, food: 0 }, combatReady: [],
    };
    return { ...pilotView(p), avatar: avatars.find(pilotView(p).modex, pilotView(p).callsign) };
  });
  return [...fromSheet.filter((p): p is NonNullable<typeof p> => !!p), ...fromDiscord];
}
export const pilotBySlug = async (slug: string) => (await pilots()).find((p) => p.slug === slug);
/** The medal with its name in the reader's language (descriptions carry both). */
export const medal = (id: string, lang: "it" | "en" = "it") => {
  const m = MEDALS.find((x) => x.id === id);
  if (!m || lang === "it") return m;
  const def = CATALOG.find((x) => x.id === id);
  return { ...m, name: def?.en?.name ?? m.name };
};

export { ALL_AIRCRAFT as AIRCRAFT } from "./dcs.ts";
import type { Controller } from "./dcs.ts";
import { testerOnly } from "./dcs.ts";

export type EventType = "training" | "operation" | "campaign" | "meeting" | "impromptu" | "free" | "jatf";
export type Flight = { name: string; number: number; aircraft: string; task: string; size: number; pilots: string[] };
export type SquadEvent = {
  id: string; title: string; type: EventType; date: string; theatre: string;
  mode: "fixed" | "dynamic"; flights: Flight[]; dks?: string; ww2?: boolean;
  mixed?: boolean;                                   // dynamic events: different aircraft in one flight allowed
  rsvp?: { yes: string[]; maybe: string[]; no: string[] }; reserves?: string[];
  image?: string;                                    // event artwork, any shape (shown whole, never cropped)
  brief?: string; server?: string; minutes?: number; // for the page and the Discord embed
  mission?: string; era?: string; side?: string; tod?: string; weather?: string; access?: string[];   // Discord role ids that can join; empty = squadron only
  srs?: string; muster?: number; controllers?: Controller[]; notes?: string;
  files?: string[];   // briefing files (names; stored with the event once the database is in)
  cancelled?: boolean; // called off: stays on the calendar (and in subscribed calendars) marked as cancelled
  dksId?: string;     // id of the op on the DKS ATO (set by the ATO import, or by "Collega op DKS" in the wizard)
  dksOp?: string;     // the op is on the DKS ATO: sign-ups happen there (link to the board)
  dksFrom?: string;   // who posted it on DKS (squadron · coalition)
  test?: boolean;     // test event (Tommy 8/12): shown, but out of statistics, attendance and medals (set from EventMeta.test)
  op?: import("./ops.ts").OpData;   // v2 wizard (6/12/2026): coalitions, flights, support roles, files, mods, meeting
};
/** Flight callsigns drawn at random for new flights (Tommy's list to come). */
/** Flight number: 6 commander, 7 instructors/training, 8 helicopters/CSAR, 9 never drawn, 1-5 at random (unused for that callsign). */
export function flightNumber(o: { commander?: boolean; training?: boolean; helo?: boolean; used: number[] }, rnd = Math.random) {
  if (o.commander) return 6;
  if (o.training) return 7;
  if (o.helo) return 8;
  const free = [1, 2, 3, 4, 5].filter((n) => !o.used.includes(n));
  return free.length ? free[Math.floor(rnd() * free.length)] : 1;
}

// Wednesday evenings: Operation Silent Strait 2026 (our internal campaign)
// every other week, training on the others. Sample until the Discord sync.
const SS = (id: string, date: string, day: number, flights: Flight[], image = "/events/silent-strait-2026.webp"): SquadEvent =>
  ({ id, title: `Operation Silent Strait 2026, giornata ${day}`, type: "campaign", date, theatre: "Golfo Persico", mode: "dynamic", flights, dks: "#", image,
    brief: "Lo Stretto di Hormuz è chiuso: le difese costiere e le unità navali nemiche controllano i quattro settori. Il pacchetto 527th deve aprire un corridoio per il convoglio, sopprimendo i SAM e tenendo libero il cielo sopra il canale centrale.",
    server: "527th Training Server", minutes: 120, mission: "PvE", era: "modern", side: "blue", tod: "night", access: ["978783760608804894", "978788184618061904", "978796436630159360"], srs: "251.000 package · 305.000 AWACS", muster: 15,
    controllers: [{ role: "AWACS", callsign: "Magic", position: "Picture", base: "Al Dhafra" }],
    rsvp: { yes: flights.flatMap((f) => f.pilots), maybe: ["Albe", "Cooper"], no: ["Pimo"] }, reserves: [] });
export const EVENTS: SquadEvent[] = [
  SS("silent-strait-9", "2026-12-02T21:00+01:00", 9, [
    { name: "Colt", number: 6, aircraft: "F-16C", task: "SEAD", size: 4, pilots: ["ienatom", "Spin", "Luthor"] },
    { name: "Uzi", number: 3, aircraft: "F/A-18C", task: "Strike", size: 4, pilots: ["Parro", "Ned", "Raptor", "Uranium"] },
    { name: "Dodge", number: 1, aircraft: "F-15", task: "Sweep", size: 2, pilots: ["Freccia"] },
  ]),
  { id: "training-formazione", title: "Training: volo in formazione e rejoin", type: "training", date: "2026-12-09T21:00+01:00", theatre: "Caucaso", mode: "fixed",
    flights: [{ name: "Enfield", number: 7, aircraft: "Qualsiasi", task: "Formazione", size: 4, pilots: ["ienatom", "Pimo"] }] },
  SS("silent-strait-10", "2026-12-16T21:00+01:00", 10, [
    { name: "Ford", number: 7, aircraft: "F/A-18C", task: "CAP", size: 4, pilots: ["Ned", "Parro"] },
    { name: "Viper", number: 6, aircraft: "F-16C", task: "SEAD", size: 4, pilots: ["Spin"] },
  ], "/events/silent-strait-2026-square.webp"),
  { id: "training-radio", title: "Training: comunicazioni radio e brevity", type: "training", date: "2026-12-23T21:00+01:00", theatre: "Siria", mode: "fixed",
    flights: [{ name: "Chevy", number: 2, aircraft: "Qualsiasi", task: "Comms", size: 4, pilots: ["Luthor"] }] },
  SS("silent-strait-11", "2026-12-30T21:00+01:00", 11, [
    { name: "Pontiac", number: 2, aircraft: "AH-64D", task: "CAS", size: 2, pilots: ["Andrewalbus"] },
  ]),
  { id: "training-nav", title: "Training: navigazione e procedure IFR", type: "training", date: "2027-01-06T21:00+01:00", theatre: "Caucaso", mode: "fixed",
    flights: [{ name: "Buick", number: 1, aircraft: "Qualsiasi", task: "Navigazione", size: 4, pilots: [] }] },
];
export const eventById = (id: string) => EVENTS.find((e) => e.id === id);
/** Our events. An op on the DKS ATO reaches the site only as an event made from it ("Evento da DKS", Tommy 8/12). */
export async function events(): Promise<SquadEvent[]> {
  const site = (await siteEvents()).filter((e) => !testerOnly(e));
  // The sample nights above only feed the static preview; the live site shows real events.
  return [...(process.env.PREVIEW_EXPORT === "1" ? EVENTS : []), ...site].sort((a, b) => a.date.localeCompare(b.date));
}
/** Events published with the "Nuovo evento" wizard (database); their picture is served apart. */
async function siteEvents(): Promise<SquadEvent[]> {
  if (!process.env.DATABASE_URL) return [];
  try {
    const { listEvents } = await import("./db/events.ts");
    const now = Date.now();
    // Scheduled ones appear at their time (pages refresh every 10 minutes).
    return (await listEvents()).filter((e) => e.published && !(e.event.op?.publishAt && Date.parse(e.event.op.publishAt) > now)).map((e) => {
      const img = typeof e.draft.image === "string" && e.draft.image.startsWith("data:");
      // "Vede tutto" is only for the editor (Tommy 7/12): never in the pages, read apart by /api/zone/signup.
      // The Intel map too: each viewer gets only his coalition's part from /api/zone/intel-map (Tommy 8/12).
      const op = e.event.op ? { ...e.event.op, seeAll: undefined, map: e.event.op.map?.on ? { on: true, els: [] } : undefined } : undefined;
      return { ...e.event, op, image: img ? `/api/events/${e.id}/image?v=${Date.parse(e.at)}` : e.event.image, ...(testerOnly(e.event) ? { test: true } : {}) };
    });
  } catch { return []; }   // database down: the other events still show
}
/** One event by id, the testers' ones included (their page opens with the link). */
export const findEvent = async (id: string) => (await events()).find((e) => e.id === id) ?? (await siteEvents()).find((e) => e.id === id);
/** Next event that hasn't started yet: none when everything is past (the hero box hides). */
export const nextEvent = (evs: SquadEvent[], now = Date.now()): SquadEvent | undefined => evs.find((e) => !e.cancelled && isUpcoming(e, now));
/** Still to come, or started less than 3 hours ago. */
export const isUpcoming = (e: { date: string }, now = Date.now()) => Date.parse(e.date) > now - 3 * 3600_000;

export type CalendarItem = { kind: "ours"; e: SquadEvent } | { kind: "external"; e: ExternalEvent };
/** Our events and external ones, by date. */
export const calendar = (external: ExternalEvent[], ours: SquadEvent[]): CalendarItem[] =>
  [...ours.map((e) => ({ kind: "ours" as const, e })), ...external.map((e) => ({ kind: "external" as const, e }))]
    .sort((a, b) => a.e.date.localeCompare(b.e.date));
