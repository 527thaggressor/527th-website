// Stats DCS + Tacview (design of 14/12/2026 with Tommy, previews stats-dcs v1–v4).
// The same mission seen twice: DCS (the 527th MissionStats script) knows the facts — who hit
// what with which weapon, the LSO grade and the wire, landed / ejected / lost / disconnected,
// air refuelling, statics and map buildings — the Tacview knows the geometry: tracks, glideslope,
// G, where the wheels touched. Both are kept: DCS wins on the facts, the Tacview stays for the rest.
//
// Same event in both files = same member (Tacview name → member from the name matching, UCID →
// member from the DCS matching), same type (DCS names in both, normalised) and the same moment
// (clocks lined up first on the take-offs). Everything that matches for sure is merged at once;
// the doubts go to «Da verificare», one question each, and until somebody answers the default
// holds (a kill only in the Tacview doesn't count; what only DCS has counts).
import type { MissionStats, Moment, Sortie, Launch, Pass, Grade, Refuel } from "./tacstats.ts";
import { SEAD, AA_WPN } from "./tacstats.ts";
import type { DcsSubset, DcsSortie, DcsKill, DcsLanding } from "./dcsstats.ts";
import { acName } from "./flight-log.ts";

export type DcsMeta = { file: string; size: number; seq: string; statsName: string; hook: string; campaign: boolean; at: string; by: string;
  /** Seconds the DCS clock was ahead of the Tacview's (0 without a Tacview). */ offset: number; tac: boolean };
export type ReviewRow = { k: "time" | "pilot" | "ac" | "weapon" | "target" | "dist" | "end" | "from"; tac?: string; dcs?: string; eq: boolean };
export type ReviewOpt = { v: string; it: string; en: string; itD: string; enD: string; sim?: number };
/** One doubt of «Da verificare»: the question, the two events side by side, the answers. */
export type Review = { id: string; kind: "kill" | "tackill" | "sortie"; at: number; pilot: string; ac: string;
  what: { it: string; en: string }; rows: ReviewRow[]; opts: ReviewOpt[]; def: string; pick?: string; by?: string; byAt?: string;
  /** The Tacview moment the answer hides or keeps. */ tacId?: string };
export type Decisions = Record<string, { v: string; by?: string; at?: string }>;
/** Tacview name → member, UCID → member ("" = nobody). */
export type Who = { tac: (name: string) => string; ucid: (ucid: string) => string };

const FT = 3.28084, NM = 1852;
export const norm = (s?: string) => (s ?? "").toLowerCase().replace(/^weapons\.\w+\./, "").replace(/[^a-z0-9]/g, "");
const acEq = (a?: string, b?: string) => { const x = norm(a), y = norm(b); return !x || !y || x === y || x.startsWith(y) || y.startsWith(x); };
const hms = (t: number) => new Date(t).toISOString().slice(11, 19);
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const nmTxt = (m?: number) => (m === undefined ? undefined : `${(m / NM).toFixed(1).replace(".", ",")} nm`);

/** DCS LSO grade text ("OK", "(OK)", "_OK_", "B", "---", "WO", "C"…) → the site's grade. "No comms" is ignored (Tommy 8/12). */
export function dcsGrade(g?: string): Grade | undefined {
  const s = (g ?? "").toUpperCase().replace(/GRADE:|LSO:|\s/g, "");
  if (!s) return undefined;
  if (s.startsWith("_OK_")) return "_OK_";
  if (s.startsWith("(OK)")) return "(OK)";
  if (s.startsWith("OK")) return "OK";
  if (s.startsWith("B---")) return "B---";
  if (s.startsWith("---")) return "---";
  if (s.startsWith("OWO")) return "OWO";
  if (s.startsWith("WO")) return "WO";
  if (s.startsWith("B")) return "B";
  if (s.startsWith("C")) return "C";
  return undefined;
}

/** The DCS LSO comment without what the site shows anyway: "LSO: GRADE:OK  _LUL_X  WIRE# 3" → "_LUL_X". */
export function lsoCalls(c?: string) {
  return (c ?? "").replace(/LSO:|GRADE:\s*\S+|WIRE#?\s*\d|:/gi, " ").replace(/\s+/g, " ").trim();
}

/** A Stats DCS subset merged into the Tacview statistics (or alone, without a Tacview). */
export function mergeDcs(tac: MissionStats | null, d: DcsSubset, who: Who, dec: Decisions, stamp: { by: string; at: string }): {
  stats: MissionStats; people: { name: string; ucid: string; ac: string; coal: string }[]; crew: Record<string, string[]> } {
  const T = tac ?? { v: 1 as const, files: [], start: 0, pilots: {}, sorties: [], moments: [], launches: [], passes: [] };
  const tacNames = [...new Set([...Object.keys(T.pilots), ...T.sorties.map((s) => s.pilot)])];
  const memberTac = new Map<string, string>();
  for (const n of tacNames) { const m = who.tac(n); if (m && m !== "__ai" && !memberTac.has(m)) memberTac.set(m, n); }
  const tacByNorm = new Map(tacNames.map((n) => [norm(n), n]));
  const aliases = new Map(d.names.map((n) => [n.ucid, [n.user, n.first, ...n.aliases].filter(Boolean) as string[]]));
  const ucidKey = new Map<string, string>();
  const keyOf = (ucid: string, name: string) => {
    if (ucid && ucidKey.has(ucid)) return ucidKey.get(ucid)!;
    let k: string | undefined;
    const m = ucid ? who.ucid(ucid) : "";
    if (m && memberTac.has(m)) k = memberTac.get(m);
    if (!k) for (const n of [name, ...(aliases.get(ucid) ?? [])]) { const hit = tacByNorm.get(norm(n)); if (hit && (!m || !who.tac(hit) || who.tac(hit) === m)) { k = hit; break; } }
    k ??= name || ucid.slice(0, 8);
    if (ucid) ucidKey.set(ucid, k);
    return k;
  };
  const seq = d.seq;
  const review: Review[] = [];
  const pick = (r: Review) => { const x = dec[r.id]; if (x && r.opts.some((o) => o.v === x.v)) { r.pick = x.v; r.by = x.by; r.byAt = x.at; } review.push(r); return r.pick ?? r.def; };

  // Pilot rows (the crew are the other rows of the same sortie).
  const pilotRow = new Map<string, DcsSortie>();
  for (const s of d.sorties) { const cur = pilotRow.get(s.id); if (!cur || (cur.role !== "PILOT" && s.role === "PILOT")) pilotRow.set(s.id, s); }
  const dS = [...pilotRow.values()];

  // 1 · Clocks: the take-offs of the same pilot on the same type in both files. The Tacview counts
  // in the mission's own date and time (the date set in the editor), DCS in real UTC: the two can be
  // months and hours apart (Day 10, 16/12: 7 months and 14 h). So no window: every pairing gives a
  // difference, and the one most pairings agree on (within a minute) is the offset.
  const diffs: number[] = [];
  for (const s of dS) { const m = who.ucid(s.ucid); const n = (m && memberTac.get(m)) || tacByNorm.get(norm(s.name)); if (!n) continue;
    for (const x of T.sorties) if (x.pilot === n && acEq(x.ac, s.ac)) diffs.push(s.t0 - x.t0); }
  let off = 0, best = 0;
  for (const a of diffs) { const near = diffs.filter((b) => Math.abs(b - a) <= 60_000); if (near.length > best) { best = near.length; off = median(near); } }
  // Then to the second on the launches: DCS stamps a take-off a few seconds after the wheels leave
  // (Day 10: ~15 s later than the Tacview), so the take-offs alone leave the launches (±6 s) apart.
  // The same pilot firing the same weapon within a minute: the difference most launches agree on.
  if (diffs.length) {
    const ld: number[] = [];
    for (const s of d.shots) { const n = keyOf(s.ucid, s.name), t = s.t - off; if (!s.t) continue;
      for (const x of T.launches) if (x.pilot === n && norm(x.weapon) === norm(s.weapon) && Math.abs(x.at - t) <= 60_000) ld.push(s.t - x.at); }
    let bestL = 0, offL = off;
    for (const a of ld) { const near = ld.filter((b) => Math.abs(b - a) <= 3000); if (near.length > bestL) { bestL = near.length; offL = median(near); } }
    if (bestL >= 2) off = offL;
  }
  const at = (t: number) => (t ? t - off : t);

  // 2 · Sorties. A DCS pilot nobody knows, near a Tacview sortie of the same type: «Di chi è?».
  const usedS = new Set<string>();
  for (const s of dS) {
    if (who.ucid(s.ucid) || tacByNorm.has(norm(s.name)) || !tac) continue;
    const t0 = at(s.t0);
    const cand = T.sorties.filter((x) => acEq(x.ac, s.ac) && Math.abs(x.t0 - t0) <= 300_000 && !dS.some((o) => o !== s && keyOf(o.ucid, o.name) === x.pilot))
      .map((x) => ({ x, sim: Math.round(100 * (0.6 * Math.max(0, 1 - Math.abs(x.t0 - t0) / 300_000) + 0.4 * (x.end === s.end ? 1 : 0))) })).sort((a, b) => b.sim - a.sim).slice(0, 3);
    if (!cand.length) continue;
    const ends = { landed: ["atterrato", "landed"], lost: ["abbattuto", "shot down"], crash: ["schiantato", "crashed"], ejected: ["eiettato", "ejected"], disconnected: ["disconnesso", "disconnected"], open: ["in volo a fine registrazione", "still flying"] } as const;
    const v = pick({ id: `s:${seq}:${s.id}`, kind: "sortie", at: t0, pilot: s.name, ac: s.ac,
      what: { it: `Di chi è? ${cand.map((c) => `${c.x.pilot} ${c.sim}%`).join(" · ")}`, en: `Whose is it? ${cand.map((c) => `${c.x.pilot} ${c.sim}%`).join(" · ")}` },
      rows: [{ k: "pilot", dcs: s.name, eq: false }, { k: "ac", dcs: acName(s.ac), eq: true }, { k: "time", dcs: hms(t0), eq: true }, { k: "end", dcs: ends[s.end][0], eq: true }],
      opts: [...cand.map((c) => ({ v: c.x.id, it: `È ${c.x.pilot}`, en: `It's ${c.x.pilot}`, sim: c.sim,
        itD: `Tacview: ${c.x.pilot} · ${acName(c.x.ac)} · decollo ${hms(c.x.t0)} (${Math.round((c.x.t0 - t0) / 1000)} s) · ${ends[c.x.end][0]}. La sortita e i suoi dati DCS vanno a ${c.x.pilot}.`,
        enD: `Tacview: ${c.x.pilot} · ${acName(c.x.ac)} · take-off ${hms(c.x.t0)} (${Math.round((c.x.t0 - t0) / 1000)} s) · ${ends[c.x.end][1]}. The sortie and its DCS data go to ${c.x.pilot}.` })),
        { v: "none", it: "Nessuno di questi: è un'altra persona", en: "None of them: somebody else", itD: `La sortita conta da sola, con i dati DCS; ${s.name} resta da abbinare a un membro.`, enD: `The sortie counts on its own, with the DCS data; ${s.name} still has to be matched to a member.` }],
      def: "none" });
    const hit = T.sorties.find((x) => x.id === v);
    if (hit) ucidKey.set(s.ucid, hit.pilot);
  }

  const covered = new Set<string>();
  const sorties: Sortie[] = [];
  const crew: Record<string, string[]> = {};
  const refuelsOf = (sid: string): Refuel[] => {
    const rs = d.refuels.filter((r) => r.sortie === sid).sort((a, b) => a.t - b.t);
    const out: (Refuel & { end: number })[] = [];
    for (const r of rs) {
      const last = out[out.length - 1], t = at(r.t);
      // Tommy 8/12: attach, detach, attach again = one session.
      if (last && last.tanker === r.tanker && t - last.end < 600_000) { last.contact += r.secs; last.hooks++; if (r.kg !== undefined) last.fuel = (last.fuel ?? 0) + r.kg; last.end = t + r.secs * 1000; }
      else out.push({ tanker: r.tanker, at: t, contact: r.secs, hooks: 1, fuel: r.kg, end: t + r.secs * 1000 });
    }
    return out.map(({ end: _e, ...r }) => ({ ...r, contact: Math.round(r.contact), fuel: r.fuel !== undefined ? Math.round(r.fuel) : undefined }));
  };
  const sortieKey = new Map<string, string>();
  for (const s of dS) {
    const key = keyOf(s.ucid, s.name); covered.add(key); sortieKey.set(s.id, key);
    const t0 = at(s.t0);
    const c = T.sorties.filter((x) => !usedS.has(x.id) && x.pilot === key && acEq(x.ac, s.ac) && Math.abs(x.t0 - t0) <= 180_000).sort((a, b) => Math.abs(a.t0 - t0) - Math.abs(b.t0 - t0))[0];
    const rf = refuelsOf(s.id);
    if (c) {
      usedS.add(c.id);
      sorties.push({ ...c, end: s.end !== "open" ? s.end : c.end, refuels: rf.length ? rf : c.refuels, src: "both" });
    } else {
      sorties.push({ id: `d:${seq}:${s.id}`, pilot: key, ac: s.ac, coal: s.coal, t0, t1: t0 + s.dur * 1000, dur: Math.round(s.dur), air: s.air, end: s.end,
        maxAlt: Math.round((s.altFt ?? 0) / FT), maxMach: s.mach ?? 0, maxG: 0, gEst: true, refuels: rf, src: "dcs" });
    }
    for (const o of d.sorties) if (o.id === s.id && o !== s && o.ucid) { const m = who.ucid(o.ucid); if (m) (crew[key] ??= []).includes(m) || crew[key].push(m); }
  }
  for (const x of T.sorties) if (!usedS.has(x.id)) sorties.push(x);

  // 3 · Moments: for the pilots DCS knows, take-offs, landings, losses, ejections and refuelling come from DCS.
  const moments: Moment[] = T.moments.filter((m) => m.manual || !covered.has(m.pilot ?? "") || !["takeoff", "landing", "loss", "eject", "refuel", "trap"].includes(m.kind));
  const coalOf = new Map(dS.map((s) => [s.ucid, s.coal]));
  for (const s of dS) {
    const key = sortieKey.get(s.id)!, t0 = at(s.t0), t1 = t0 + s.dur * 1000, base = { pilot: key, ac: s.ac, coal: s.coal, src: "dcs" as const };
    if (!s.air) moments.push({ id: `d:to:${seq}:${s.id}`, at: t0, kind: "takeoff", place: s.from, ...base });
    if (s.end === "lost" || s.end === "crash" || s.end === "ejected") {
      const byKey = s.lostToUcid || s.lostToPlayer ? keyOf(s.lostToUcid ?? "", s.lostToPlayer ?? "") : undefined;
      moments.push({ id: `d:loss:${seq}:${s.id}`, at: t1, kind: "loss", by: s.lostTo, byPilot: byKey, weapon: s.lostWeapon, text: s.end === "crash" ? "crash" : undefined,
        tk: s.lostToUcid && coalOf.get(s.lostToUcid) === s.coal ? true : undefined, ...base });
      if (s.end === "ejected") moments.push({ id: `d:ej:${seq}:${s.id}`, at: t1, kind: "eject", ...base });
    }
    for (const r of refuelsOf(s.id)) moments.push({ id: `d:aar:${seq}:${s.id}:${r.at}`, at: r.at, kind: "refuel", target: r.tanker, text: `${r.contact} s · ${r.hooks}`, ...base });
  }
  const landKey = (l: DcsLanding) => sortieKey.get(l.sortie) ?? keyOf(l.ucid, l.name);
  // Day 10: DCS wrote some carrier traps as FULL_STOP on CVN-71. A full stop on a ship, or where the
  // Tacview saw a trap of the same pilot within 90 s, is a trap (grade and wire from the Tacview if DCS has none).
  const tacTrap = (l: DcsLanding) => T.passes.filter((p) => p.result === "trap" && p.pilot === landKey(l) && Math.abs(p.at - at(l.t)) <= 90_000).sort((a, b) => Math.abs(a.at - at(l.t)) - Math.abs(b.at - at(l.t)))[0];
  const lres = (l: DcsLanding) => (l.result === "FULL_STOP" && (/SHIP|CARRIER/.test(l.pk) || tacTrap(l)) ? "TRAP" : l.result);
  for (const l of d.landings) {
    const base = { pilot: landKey(l), ac: l.ac, src: "dcs" as const, at: at(l.t) };
    if (lres(l) === "TRAP") { const tp = l.result === "TRAP" ? undefined : tacTrap(l), g = dcsGrade(l.grade) ?? tp?.grade, w = l.wire ?? tp?.wire;
      moments.push({ id: `d:trap:${seq}:${l.id}`, kind: "trap", target: l.place, text: `${g ?? "—"}${w ? ` · ${w}` : ""}`, ...base }); }
    else if (l.result === "FULL_STOP" || l.result === "TOUCH_AND_GO") moments.push({ id: `d:land:${seq}:${l.id}`, kind: "landing", place: l.place, text: l.result === "TOUCH_AND_GO" ? "touch and go" : undefined, ...base });
  }

  // 4 · Kills: DCS wins; a Tacview kill is merged when it is surely the same, asked when in doubt.
  const dK: Moment[] = d.kills.map((k: DcsKill) => {
    const key = sortieKey.get(k.sortie) ?? keyOf(k.ucid, k.name);
    const kind = k.kind === "aa" ? "aa" : k.kind === "ship" ? "ship" : "ag";
    const others = (k.with ?? "").split(/[,;|]/).map((x) => x.trim()).filter((x) => x && norm(x) !== norm(k.name) && norm(x) !== norm(key));
    return { id: `d:k:${seq}:${k.id}`, at: at(k.t), kind, pilot: key, ac: k.ac, coal: coalOf.get(k.ucid), target: k.victim,
      targetPilot: k.victimUcid || k.victimPlayer ? keyOf(k.victimUcid ?? "", k.victimPlayer ?? "") : undefined, weapon: k.weapon || undefined,
      ...(k.share < 1 || others.length ? { with: [key, ...others], share: k.share } : {}),
      helo: k.vclass === "HELICOPTER" || undefined, sead: kind === "ag" && (k.vclass === "SAM" || SEAD.test(k.victim)) ? true : undefined, tk: k.ff || undefined,
      dist: k.rangeNm !== undefined ? Math.round(k.rangeNm * NM) : undefined, alt: k.altFt !== undefined ? Math.round(k.altFt / FT) : undefined, tAlt: k.vAltFt !== undefined ? Math.round(k.vAltFt / FT) : undefined,
      src: "dcs" as const, est: k.src.toUpperCase() !== "DCS" || undefined, cls: k.kind === "static" || k.kind === "scenery" ? k.kind : undefined } satisfies Moment;
  });
  const tK = moments.filter((m) => (m.kind === "aa" || m.kind === "ag" || m.kind === "ship") && !m.manual && !m.src);
  const score = (a: Moment, b: Moment) => {
    if (a.pilot !== b.pilot) return null;
    const dt = Math.abs(a.at - b.at) / 1000, te = norm(a.target) === norm(b.target), we = !!a.weapon && norm(a.weapon) === norm(b.weapon);
    const sure = (dt <= 15 && (te || we)) || (dt <= 120 && te && we);
    const doubt = !sure && dt <= 90 && (te || we || dt <= 30);
    return { dt, te, we, sure, doubt, sim: Math.round(100 * (0.4 * Number(te) + 0.3 * Number(we) + 0.3 * Math.max(0, 1 - dt / 120))) };
  };
  const gone = new Set<string>(), hide = new Set<string>(), usedT = new Set<string>(), usedD = new Set<string>();
  const pairs = dK.flatMap((a) => tK.map((b) => ({ a, b, s: score(a, b) }))).filter((p) => p.s);
  for (const p of pairs.filter((p) => p.s!.sure).sort((x, y) => x.s!.dt - y.s!.dt)) {
    if (usedT.has(p.b.id) || usedD.has(p.a.id)) continue;
    usedT.add(p.b.id); usedD.add(p.a.id); gone.add(p.b.id); p.a.src = "both";
  }
  const row = (k: ReviewRow["k"], t?: string, c?: string): ReviewRow => ({ k, tac: t, dcs: c, eq: norm(t) === norm(c) });
  for (const p of pairs.filter((p) => p.s!.doubt).sort((x, y) => y.s!.sim - x.s!.sim)) {
    if (usedT.has(p.b.id) || usedD.has(p.a.id)) continue;
    usedT.add(p.b.id); usedD.add(p.a.id);
    const { a, b } = p, w = (x?: string) => x?.replace(/^weapons\.\w+\./, "").replace(/_/g, "-");
    const v = pick({ id: `k:${seq}:${a.id}:${b.id}`, kind: "kill", at: a.at, pilot: a.pilot ?? "", ac: a.ac ?? "",
      what: { it: `${b.target} (Tacview) o ${a.target} (DCS)? ${w(a.weapon) ?? ""}, ${Math.round(p.s!.dt)} s di differenza`, en: `${b.target} (Tacview) or ${a.target} (DCS)? ${w(a.weapon) ?? ""}, ${Math.round(p.s!.dt)} s apart` },
      rows: [{ k: "time", tac: hms(b.at), dcs: hms(a.at), eq: p.s!.dt < 2 }, row("pilot", `${b.pilot} · ${acName(b.ac ?? "")}`, `${a.pilot} · ${acName(a.ac ?? "")}`), row("weapon", w(b.weapon), w(a.weapon)), row("target", b.target, a.target),
        ...(a.dist || b.dist ? [{ k: "dist" as const, tac: nmTxt(b.dist), dcs: nmTxt(a.dist), eq: !!a.dist && !!b.dist && Math.abs(a.dist - b.dist) < 0.15 * Math.max(a.dist, b.dist) }] : [])],
      opts: [{ v: "same", it: "Sì, è lo stesso: tengo i dati DCS", en: "Yes, the same one: keep the DCS data",
        itD: `Conta 1 abbattimento di ${a.pilot}: ${a.target}${a.weapon ? ` con ${w(a.weapon)}` : ""}. ${b.target} del Tacview non conta (resta tra i nascosti, recuperabile).`,
        enD: `1 kill for ${a.pilot}: ${a.target}${a.weapon ? ` with ${w(a.weapon)}` : ""}. The Tacview's ${b.target} doesn't count (kept among the hidden ones).` },
        { v: "both", it: "No, sono due bersagli diversi: li conto entrambi", en: "No, two different targets: count both",
          itD: `Contano 2 abbattimenti di ${a.pilot}: ${b.target} e ${a.target}.`, enD: `2 kills for ${a.pilot}: ${b.target} and ${a.target}.` }],
      def: "same", tacId: b.id });
    if (v === "same") hide.add(b.id);
  }
  for (const b of tK) {
    if (usedT.has(b.id) || !covered.has(b.pilot ?? "")) continue;
    const w = b.weapon?.replace(/_/g, "-");
    const v = pick({ id: `t:${seq}:${b.id}`, kind: "tackill", at: b.at, pilot: b.pilot ?? "", ac: b.ac ?? "",
      what: { it: `${b.target}${w ? ` · ${w}` : ""}: nel Tacview sì, in DCS no`, en: `${b.target}${w ? ` · ${w}` : ""}: in the Tacview, not in DCS` },
      rows: [{ k: "time", tac: hms(b.at), eq: false }, { k: "pilot", tac: `${b.pilot} · ${acName(b.ac ?? "")}`, eq: false }, { k: "weapon", tac: w, eq: false }, { k: "target", tac: b.target, eq: false }],
      opts: [{ v: "drop", it: "Non è mai successo: non lo conto", en: "It never happened: don't count it", itD: `DCS non registra questo abbattimento: il Tacview l'ha dedotto dalla traiettoria. Resta tra i nascosti, recuperabile.`, enD: `DCS has no such kill: the Tacview guessed it from the tracks. Kept among the hidden ones.` },
        { v: "keep", it: "È successo: lo conto", en: "It happened: count it", itD: `Conta 1 abbattimento di ${b.pilot}: ${b.target}, dai dati del Tacview.`, enD: `1 kill for ${b.pilot}: ${b.target}, from the Tacview.` }],
      def: "drop", tacId: b.id });
    if (v === "drop") hide.add(b.id);
  }
  const allMoments = [...moments.filter((m) => !gone.has(m.id)).map((m) => (hide.has(m.id) ? { ...m, hidden: true } : m)), ...dK];

  // 5 · Launches: matched on pilot, weapon and the second; DCS says hit or miss.
  const launches: Launch[] = [];
  const usedL = new Set<string>();
  for (const s of d.shots) {
    const key = sortieKey.get(s.sortie) ?? keyOf(s.ucid, s.name), t = at(s.t);
    const dl: Launch = { id: `d:l:${seq}:${s.id}`, at: t, pilot: key, ac: s.ac, weapon: s.weapon || "?", aa: AA_WPN.test(s.weapon) || /AIR.?TO.?AIR|AAM/i.test(s.cat), hit: s.result === "HIT" || s.result === "KILL",
      target: s.target, dist: s.rangeNm !== undefined ? Math.round(s.rangeNm * NM) : undefined, aspect: s.aspect !== undefined ? Math.round(s.aspect) : undefined,
      tAlt: s.tAltFt !== undefined ? Math.round(s.tAltFt / FT) : undefined, tSpd: s.tKt !== undefined ? Math.round(s.tKt) : undefined,
      alt: s.altFt !== undefined ? Math.round(s.altFt / FT) : undefined, spd: s.kt !== undefined ? Math.round(s.kt) : undefined, miss: s.missM !== undefined ? Math.round(s.missM) : undefined, src: "dcs" };
    const c = T.launches.filter((x) => !usedL.has(x.id) && x.pilot === key && norm(x.weapon) === norm(s.weapon) && Math.abs(x.at - t) <= 6000).sort((a, b) => Math.abs(a.at - t) - Math.abs(b.at - t))[0];
    if (c) { usedL.add(c.id); launches.push({ ...c, hit: dl.hit, target: dl.target ?? c.target, miss: dl.miss ?? c.miss, dist: c.dist ?? dl.dist, aspect: c.aspect ?? dl.aspect, tAlt: c.tAlt ?? dl.tAlt, tSpd: c.tSpd ?? dl.tSpd, alt: c.alt ?? dl.alt, spd: c.spd ?? dl.spd, src: "both" }); }
    else launches.push(dl);
  }
  // What is left: the same pilot and weapon within 30 s, when each has only the other (Day 10: an
  // AIM-9X 13 s apart, a HARM of a ripple 10 s apart). One launch, counted once.
  const lone = launches.filter((l) => l.src === "dcs");
  for (const dl of lone) {
    const c = T.launches.filter((x) => !usedL.has(x.id) && x.pilot === dl.pilot && norm(x.weapon) === norm(dl.weapon) && Math.abs(x.at - dl.at) <= 30_000);
    if (c.length !== 1 || lone.filter((o) => o.src === "dcs" && o.pilot === dl.pilot && norm(o.weapon) === norm(dl.weapon) && Math.abs(c[0].at - o.at) <= 30_000).length !== 1) continue;
    const x = c[0]; usedL.add(x.id);
    launches[launches.indexOf(dl)] = { ...x, hit: dl.hit, target: dl.target ?? x.target, miss: dl.miss ?? x.miss, dist: x.dist ?? dl.dist, aspect: x.aspect ?? dl.aspect, tAlt: x.tAlt ?? dl.tAlt, tSpd: x.tSpd ?? dl.tSpd, alt: x.alt ?? dl.alt, spd: x.spd ?? dl.spd, src: "both" };
    dl.src = "both";
  }
  for (const x of T.launches) if (!usedL.has(x.id)) launches.push(x);

  // 6 · Carrier passes: the DCS LSO's grade, wire and result on the Tacview pass (its charts stay).
  const passes: Pass[] = [];
  const usedP = new Set<string>();
  const RES = { TRAP: "trap", BOLTER: "bolter", WAVE_OFF: "wo" } as const;
  for (const l of d.landings) {
    const res = RES[lres(l) as keyof typeof RES]; if (!res) continue;
    const key = landKey(l), t = at(l.t), g = dcsGrade(l.grade) ?? (res === "wo" ? "WO" : res === "bolter" ? "B" : undefined);
    const c = T.passes.filter((x) => !usedP.has(x.id) && x.pilot === key && Math.abs(x.at - t) <= 90_000).sort((a, b) => Math.abs(a.at - t) - Math.abs(b.at - t))[0];
    if (c) { usedP.add(c.id); passes.push({ ...c, grade: g ?? c.grade, wire: l.wire ?? (res === "trap" ? c.wire : undefined), result: res, night: l.night, comment: lsoCalls(l.comment) || c.comment, src: "both" }); }
    else passes.push({ id: `d:p:${seq}:${l.id}`, at: t, pilot: key, ac: l.ac, ship: l.place, case: 1, night: l.night, result: res, grade: g ?? "NH", wire: l.wire, auto: true,
      comment: lsoCalls(l.comment), pts: {}, pattern: {}, track: [], prof: [], src: "dcs" });
  }
  for (const x of T.passes) if (!usedP.has(x.id)) passes.push(x);

  // Who the DCS file adds to the name matching (and to the attendance): pilots, crew, connected only.
  const pilots = { ...T.pilots };
  const people = new Map<string, { name: string; ucid: string; ac: string; coal: string }>();
  for (const s of d.sorties) { const k = s.role === "PILOT" || pilotRow.get(s.id) === s ? sortieKey.get(s.id)! : keyOf(s.ucid, s.name);
    if (pilotRow.get(s.id) === s) pilots[k] ??= { ac: s.ac, coal: s.coal };
    if (!tacNames.includes(k) && !people.has(k)) people.set(k, { name: k, ucid: s.ucid, ac: s.ac, coal: s.coal }); }
  for (const p of d.presence) { const k = keyOf(p.ucid, p.name); if (!tacNames.includes(k) && !people.has(k)) people.set(k, { name: k, ucid: p.ucid, ac: "", coal: "" }); }

  const starts = [T.start, ...sorties.map((s) => s.t0)].filter((x) => x > 0);
  const stats: MissionStats = { v: 1, files: T.files, start: Math.min(...starts, Infinity) === Infinity ? 0 : Math.min(...starts), pilots,
    sorties: sorties.sort((a, b) => a.t0 - b.t0), moments: allMoments.sort((a, b) => a.at - b.at), launches: launches.sort((a, b) => a.at - b.at), passes: passes.sort((a, b) => a.at - b.at),
    dcs: { file: d.file, size: d.size, seq, statsName: d.statsName, hook: d.hook, campaign: d.campaign, at: stamp.at, by: stamp.by, offset: Math.round(off / 1000), tac: !!tac }, review };
  return { stats, people: [...people.values()], crew };
}

/** After a new merge, what the editor and the LSO had done on the old statistics stays (same ids). */
export function carryEdits(prev: MissionStats | null | undefined, next: MissionStats): MissionStats {
  if (!prev) return next;
  const fromReview = new Set((prev.review ?? []).map((r) => r.tacId ?? ""));
  const pm = new Map(prev.moments.map((m) => [m.id, m]));
  next.moments = next.moments.map((m) => { const o = pm.get(m.id); if (!o) return m; if (o.edited) return { ...m, ...o }; if (o.hidden && !fromReview.has(o.id) && !m.hidden) return { ...m, hidden: true }; return m; });
  for (const o of prev.moments) if (o.manual && !next.moments.some((m) => m.id === o.id)) next.moments.push(o);
  next.moments.sort((a, b) => a.at - b.at);
  const pp = new Map(prev.passes.map((p) => [p.id, p]));
  next.passes = next.passes.map((p) => { const o = pp.get(p.id); if (!o) return p;
    const lso = o.auto === false ? { grade: o.grade, wire: o.wire, case: o.case, shitHot: o.shitHot, night: o.night, comment: o.comment, auto: false, by: o.by, byAt: o.byAt } : {};
    return { ...p, ...lso, ...(o.hidden ? { hidden: true } : {}) }; });
  const ps = new Map(prev.sorties.map((s) => [s.id, s]));
  next.sorties = next.sorties.map((s) => { const o = ps.get(s.id); if (!o) return s;
    const land = s.land && o.land ? { ...s.land, ...(o.land.over ? { over: o.land.over } : {}), ...(o.land.fclp ? { fclp: true } : {}) } : s.land;
    return { ...s, land, ...(o.hidden ? { hidden: true } : {}) }; });
  return next;
}
