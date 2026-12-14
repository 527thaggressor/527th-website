// Stats DCS (Tommy 12–14/12/2026): the "<Mission>_Stats.json" written by the 527th
// MissionStats script (1.1.x) and HookScript (0.7.2, ienatom/527th-DCS-Mission-Scripts).
// The file holds the whole campaign (every sequence and replay) and grows: it is read in
// the browser and only the sequence of the event goes to the site (a few KB).
//
// The JSON: meta { statsName, lastSequence, theatre, hookVersion, workbook { plays, definitive } }
// and one array per sheet ("Sorties" → sorties…) with camelCase keys from the headers.
// Every row has "sequence" ("S010", "S010 R01", "S010a").

export type Row = Record<string, string | number | null | undefined>;
export type DcsDoc = { meta?: { statsName?: string; lastSequence?: string; theatre?: string; hookVersion?: string; workbook?: { plays?: string[]; definitive?: Record<string, string> } } } & Record<string, unknown>;

/** One play of the campaign, for the menu. */
export type DcsPlay = { seq: string; date: string; start: number; campaign: boolean; definitive: boolean; pilots: number; sorties: number; kills: number; shots: number; traps: number; refuels: number };

export type DcsSortie = { id: string; ucid: string; name: string; role: string; ac: string; coal: string; t0: number; dur: number; air: boolean; end: "landed" | "lost" | "crash" | "ejected" | "disconnected" | "open";
  from?: string; to?: string; lostTo?: string; lostToPlayer?: string; lostToUcid?: string; lostWeapon?: string; altFt?: number; mach?: number; kt?: number; fpm?: number };
export type DcsKill = { id: string; sortie: string; t: number; ucid: string; name: string; ac: string; weapon: string; src: string; kind: "aa" | "ag" | "ship" | "static" | "scenery";
  victim: string; vclass: string; victimPlayer?: string; victimUcid?: string; ff: boolean; share: number; with?: string; rangeNm?: number; vAltFt?: number; altFt?: number };
export type DcsShot = { id: string; sortie: string; t: number; ucid: string; name: string; ac: string; weapon: string; cat: string; target?: string; targetPlayer?: string;
  rangeNm?: number; altFt?: number; kt?: number; tAltFt?: number; tKt?: number; aspect?: number; result: string; missM?: number; killId?: string };
export type DcsLanding = { id: string; sortie: string; t: number; ucid: string; name: string; ac: string; place: string; pk: string; result: string; night: boolean; fpm?: number; touches: number; grade?: string; wire?: number; comment?: string };
export type DcsRefuel = { id: string; sortie: string; t: number; ucid: string; name: string; tanker: string; secs: number; kg?: number };
export type DcsPresence = { ucid: string; name: string; t0: number; t1: number; secs: number };
export type DcsName = { ucid: string; user?: string; first?: string; aliases: string[] };

/** What goes to the site: one sequence, only the columns the statistics use. Times = epoch ms. */
export type DcsSubset = { v: 1; file: string; size: number; statsName: string; seq: string; theatre: string; hook: string; campaign: boolean;
  sorties: DcsSortie[]; kills: DcsKill[]; shots: DcsShot[]; landings: DcsLanding[]; refuels: DcsRefuel[]; presence: DcsPresence[]; names: DcsName[] };

const arr = (d: DcsDoc, k: string) => (Array.isArray(d[k]) ? (d[k] as Row[]) : []);
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());
const num = (v: unknown) => { if (v === null || v === undefined || v === "") return undefined; const n = Number(v); return isFinite(n) ? n : undefined; };
/** "2026-12-16 21:04:10" (UTC) → epoch ms. */
export const utcMs = (s: unknown) => { const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)/.exec(str(s)); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : NaN; };
const yes = (v: unknown) => /^(yes|true|1|si|sì)$/i.test(str(v));

/** Order of the plays as the script does it: S010 < S010a < S010 R01. */
export function playKey(p: string): [number, string, number] {
  const s = p.toUpperCase();
  return [Number(/^S(\d+)/.exec(s)?.[1] ?? 0), /^S\d+([A-Z])/.exec(s)?.[1] ?? "", Number(/R(\d+)/.exec(s)?.[1] ?? 0)];
}
const cmpPlay = (a: string, b: string) => { const x = playKey(a), y = playKey(b); return x[0] - y[0] || x[1].localeCompare(y[1]) || x[2] - y[2]; };

/** Is it one of our Stats files? */
export function isDcsStats(d: unknown): d is DcsDoc {
  const x = d as DcsDoc;
  return !!x && typeof x === "object" && Array.isArray(x.sorties) && (Array.isArray(x.kills) || Array.isArray(x.pilotsPerSequence)) && !!x.meta;
}

/** Epoch ms of mission second 0 for one play: from the rows with both the UTC and the mission seconds. */
function baseOf(d: DcsDoc, seq: string) {
  const xs: number[] = [];
  for (const k of ["kills", "shots", "landings", "refuelling", "eventLog"]) for (const r of arr(d, k)) {
    if (str(r.sequence) !== seq) continue;
    const u = utcMs(r.utc), s = num(r.missionSeconds);
    if (isFinite(u) && s !== undefined) xs.push(u - s * 1000);
    if (xs.length > 40) break;
  }
  for (const r of arr(d, "sorties")) {
    if (str(r.sequence) !== seq) continue;
    const u = utcMs(r.takeoffUtc), s = num(r.missionSeconds);
    if (isFinite(u) && s !== undefined) xs.push(u - s * 1000);
  }
  if (!xs.length) return NaN;
  xs.sort((a, b) => a - b);
  return xs[Math.floor(xs.length / 2)];
}

/** Every play of the file, newest first, with what it holds. */
export function readPlays(d: DcsDoc): DcsPlay[] {
  const seqs = new Set<string>();
  for (const k of ["campaign", "sorties", "kills", "presence", "pilotsPerSequence"]) for (const r of arr(d, k)) { const s = str(r.sequence); if (s) seqs.add(s); }
  const camp = new Map(arr(d, "campaign").map((r) => [str(r.sequence), r]));
  const defin = new Set(Object.values(d.meta?.workbook?.definitive ?? {}).map(str));
  const count = (k: string, seq: string, f: (r: Row) => boolean = () => true) => arr(d, k).filter((r) => str(r.sequence) === seq && f(r)).length;
  return [...seqs].map((seq) => {
    const c = camp.get(seq);
    let start = utcMs(c?.startUtc);
    if (!isFinite(start)) {
      const ts = arr(d, "sorties").filter((r) => str(r.sequence) === seq).map((r) => utcMs(r.takeoffUtc)).filter(isFinite);
      const pr = arr(d, "presence").filter((r) => str(r.sequence) === seq).map((r) => utcMs(r.joinedUtc)).filter(isFinite);
      start = Math.min(...ts, ...pr);
    }
    const date = str(c?.missionDate).slice(0, 10) || (isFinite(start) ? new Date(start).toISOString().slice(0, 10) : "");
    const pilots = new Set([...arr(d, "sorties"), ...arr(d, "presence")].filter((r) => str(r.sequence) === seq).map((r) => str(r.ucid) || str(r.observedName) || str(r.player))).size;
    return { seq, date, start: isFinite(start) ? start : 0, campaign: yes(c?.campaign), definitive: defin.has(seq), pilots,
      sorties: count("sorties", seq, (r) => /^pilot$/i.test(str(r.role)) || !str(r.role)), kills: count("kills", seq, (r) => /player/i.test(str(r.killerControl)) || !!str(r.ucid)),
      shots: count("shots", seq), traps: count("landings", seq, (r) => /^(TRAP|BOLTER|WAVE_OFF)$/.test(str(r.result))), refuels: count("refuelling", seq) };
  }).sort((a, b) => -cmpPlay(a.seq, b.seq));
}

/** The play proposed for an event: the event's date, the campaign one first, then the definitive, then the first played. */
export function pickPlay(plays: DcsPlay[], eventDate: string): DcsPlay | undefined {
  const day = eventDate.slice(0, 10);
  const same = plays.filter((p) => p.date === day);
  const pool = same.length ? same : [];
  const best = pool.find((p) => p.campaign) ?? pool.find((p) => p.definitive) ?? [...pool].sort((a, b) => cmpPlay(a.seq, b.seq))[0];
  if (best) return best;
  // No play on that day (time zones, a mission past midnight): the nearest one within a day.
  const t = Date.parse(eventDate);
  const near = plays.filter((p) => p.start && Math.abs(p.start - t) < 36 * 3600e3).sort((a, b) => Math.abs(a.start - t) - Math.abs(b.start - t));
  return near[0];
}

const END: Record<string, DcsSortie["end"]> = { landed: "landed", lost: "lost", crash: "crash", ejected: "ejected", disconnected: "disconnected", open: "open" };
const KIND = (k: string): DcsKill["kind"] => (["aa", "ag", "ship", "static", "scenery"].includes(k) ? (k as DcsKill["kind"]) : "ag");

/** Only one play, only what the statistics need. */
export function subsetOf(d: DcsDoc, seq: string, file: { name: string; size: number }): DcsSubset {
  const base = baseOf(d, seq);
  const of = (k: string) => arr(d, k).filter((r) => str(r.sequence) === seq);
  const at = (r: Row) => { const u = utcMs(r.utc); if (isFinite(u)) return u; const s = num(r.missionSeconds); return s !== undefined && isFinite(base) ? base + s * 1000 : 0; };
  const nm = (r: Row) => str(r.observedName) || str(r.player);
  const sorties: DcsSortie[] = of("sorties").map((r) => {
    const tu = utcMs(r.takeoffUtc), ms = num(r.missionSeconds);
    const t0 = isFinite(tu) ? tu : ms !== undefined && isFinite(base) ? base + ms * 1000 : 0;
    const se = str(r.siteEnd).toLowerCase();
    return { id: str(r.sortieId), ucid: str(r.ucid), name: nm(r), role: str(r.role).toUpperCase() || "PILOT", ac: str(r.aircraft), coal: str(r.coalition).toLowerCase(), t0, dur: num(r.flightSeconds) ?? 0,
      air: !str(r.takeoff) && !str(r.takeoffPlace), end: END[se] ?? "open", from: str(r.takeoffPlace) || undefined, to: str(r.landingPlace) || undefined,
      lostTo: str(r.lostTo) || undefined, lostToPlayer: str(r.lostToPlayer) || undefined, lostToUcid: str(r.lostToUcid) || undefined, lostWeapon: str(r.lostToWeapon) || undefined,
      altFt: num(r.maxAltFt), mach: num(r.maxMach), kt: num(r.maxSpeedKt), fpm: num(r.touchdownFpm) };
  });
  const kills: DcsKill[] = of("kills").filter((r) => /player/i.test(str(r.killerControl)) || (!str(r.killerControl) && !!str(r.ucid))).map((r) => ({
    id: str(r.killId), sortie: str(r.sortieId), t: at(r), ucid: str(r.ucid), name: nm(r), ac: str(r.aircraft), weapon: str(r.weapon), src: str(r.weaponSource) || "DCS", kind: KIND(str(r.kind).toLowerCase()),
    victim: str(r.victimType) || str(r.victimUnit), vclass: str(r.victimClass).toUpperCase(), victimPlayer: str(r.victimPlayer) || undefined, victimUcid: str(r.victimUcid) || undefined,
    ff: yes(r.friendlyFire), share: num(r.share) ?? 1, with: str(r.sharedWith) || undefined, rangeNm: num(r.rangeNm), vAltFt: num(r.victimAltFt), altFt: num(r.killerAltFt) }));
  const shots: DcsShot[] = of("shots").map((r) => ({ id: str(r.shotId), sortie: str(r.sortieId), t: at(r), ucid: str(r.ucid), name: nm(r), ac: str(r.aircraft), weapon: str(r.weapon), cat: str(r.category),
    target: str(r.target) || undefined, targetPlayer: str(r.targetPlayer) || undefined, rangeNm: num(r.rangeNm), altFt: num(r.altFt), kt: num(r.speedKt), tAltFt: num(r.targetAltFt), tKt: num(r.targetSpeedKt),
    aspect: num(r.aspect), result: str(r.result).toUpperCase(), missM: num(r.missM), killId: str(r.killId) || undefined }));
  const landings: DcsLanding[] = of("landings").map((r) => ({ id: str(r.landingId), sortie: str(r.sortieId), t: at(r), ucid: str(r.ucid), name: nm(r), ac: str(r.aircraft), place: str(r.place), pk: str(r.placeKind).toUpperCase(),
    result: str(r.result).toUpperCase(), night: yes(r.night), fpm: num(r.touchdownFpm), touches: num(r.runwayTouches) ?? 0, grade: str(r.lsoGrade) || undefined, wire: num(r.wire), comment: str(r.lsoComment) || undefined }));
  const refuels: DcsRefuel[] = of("refuelling").map((r) => ({ id: str(r.refuelId), sortie: str(r.sortieId), t: at(r), ucid: str(r.ucid), name: nm(r), tanker: str(r.tankerType) || str(r.tankerUnit), secs: num(r.seconds) ?? 0, kg: num(r.fuelKg) }));
  const presence: DcsPresence[] = of("presence").map((r) => ({ ucid: str(r.ucid), name: nm(r), t0: utcMs(r.joinedUtc) || 0, t1: utcMs(r.leftUtc) || 0, secs: num(r.connectedSeconds) ?? 0 }));
  const ucids = new Set([...sorties, ...kills, ...shots, ...landings, ...refuels, ...presence].map((x) => x.ucid).concat(kills.map((k) => k.victimUcid ?? ""), sorties.map((s) => s.lostToUcid ?? "")).filter(Boolean));
  const names: DcsName[] = arr(d, "pilotNames").filter((r) => ucids.has(str(r.ucid))).map((r) => ({ ucid: str(r.ucid), user: str(r.username) || undefined, first: str(r.firstName) || undefined,
    aliases: Object.keys(r).filter((k) => /^alias\d+$/.test(k)).map((k) => str(r[k])).filter(Boolean) }));
  const camp = arr(d, "campaign").find((r) => str(r.sequence) === seq);
  return { v: 1, file: file.name.slice(0, 200), size: file.size, statsName: str(d.meta?.statsName), seq, theatre: str(d.meta?.theatre), hook: str(d.meta?.hookVersion), campaign: yes(camp?.campaign),
    sorties, kills, shots, landings, refuels, presence, names };
}

/** Everyone in the subset: UCID, the names they used, what they flew (for the matching to members). */
export function dcsPeople(s: DcsSubset): { ucid: string; name: string; names: string[]; ac: string; flew: boolean }[] {
  const by = new Map<string, { ucid: string; name: string; names: Set<string>; ac: string; flew: boolean }>();
  const add = (ucid: string, name: string, ac = "", flew = false) => {
    if (!ucid) return;
    const p = by.get(ucid) ?? by.set(ucid, { ucid, name, names: new Set(), ac: "", flew: false }).get(ucid)!;
    if (name) p.names.add(name);
    if (ac && !p.ac) p.ac = ac;
    if (flew) p.flew = true;
  };
  for (const x of s.sorties) add(x.ucid, x.name, x.ac, true);
  for (const x of s.presence) add(x.ucid, x.name);
  for (const n of s.names) { const p = by.get(n.ucid); if (!p) continue; for (const a of [n.user, n.first, ...n.aliases]) if (a) p.names.add(a); }
  return [...by.values()].map((p) => ({ ucid: p.ucid, name: p.name || [...p.names][0] || p.ucid.slice(0, 8), names: [...p.names], ac: p.ac, flew: p.flew }))
    .sort((a, b) => Number(b.flew) - Number(a.flew) || a.name.localeCompare(b.name));
}

/** Read the file chosen in the browser. */
export async function readDcsFile(f: File): Promise<DcsDoc> {
  const d = JSON.parse(await f.text());
  if (!isDcsStats(d)) throw new Error("not-stats");
  return d;
}
