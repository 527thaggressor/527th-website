// Campaign Intel across Days (Tommy 21/12/2026). Each Day's Intel map is a picture of the situation before that
// mission: the editor imports the previous Day, and the reports of the pilots come in with the state they had then.
// So what changed from one Day to the next comes from comparing the maps, with nothing else stored.
// - pendingChanges: a Day made before the previous one was flown («Ripeti» or created early) lacks what came out of
//   that mission; its editor sees them in «Cambiamenti del Day N» and picks, one by one, what to bring in.
// - dayUpdates: «Aggiornamenti Intel» of the campaign page, what came out of each Day flown.
import type { Intel } from "./debrief.ts";
import type { LL, MEl, MVis, OpMap, Own, ThreatState, UnitCat } from "./intel-map.ts";

export type Report = Intel & { id: string };

/** An earlier day's Intel → an editable element (Tommy 19/12), linked to its report, with the report's state. */
export function fromIntel(x: Report, pvp: boolean, id = "in" + x.id.slice(-8) + Math.random().toString(36).slice(2, 5)): MEl | null {
  if (x.lat == null || x.lon == null) return null;
  const own: Own = x.side === "a" ? x.coal : x.coal === "blue" ? "red" : "blue";
  const b = { id, vis: (pvp ? x.coal : "all") as MVis, name: x.what || x.type, color: x.color, own, from: "intel" as const, iref: x.id, approx: x.approx || undefined };
  const at: LL = [x.lat, x.lon], st = x.state;
  const cat: Partial<Record<string, UnitCat>> = { SAM: "sam", AAA: "aaa", EWR: "radar", Corazzati: "armor", Truppe: "inf", Artiglieria: "art", Logistica: "log" };
  if (cat[x.type]) return { ...b, t: "threat", at, unit: "", cat: cat[x.type], state: st, intel: x.id };
  if (x.type === "Nave") return { ...b, t: "asset", at, kind: "ship", callsign: "", state: st };
  if (x.type === "Aerei" || x.type === "Elicotteri") return { ...b, t: "asset", at, kind: "air", role: x.type === "Aerei" ? "F" : "HEL", callsign: "", state: st };
  return { ...b, t: "point", at, kind: "pt", state: st };
}

/** The state an element carries (reports brought into a map); none for drawings. */
export const elState = (e: MEl): ThreatState | undefined =>
  e.t === "threat" ? e.state ?? "active" : e.t === "asset" || e.t === "point" ? e.state : undefined;

/** A short name for an element, for lists. */
export function elTitle(e: MEl): string {
  switch (e.t) {
    case "target": return `${e.group}${e.el}${e.name ? ` · ${e.name}` : ""}`;
    case "threat": return e.name || e.unit || "";
    case "asset": return e.name || e.callsign || e.type || "";
    case "note": return e.text.split("\n")[0];
    case "airway": return e.des;
    case "bull": return e.name || "Bullseye";
    default: return e.name || "";
  }
}

/** What a Day's editor may bring in from the Day before. new: a report of that Day; state: a report on the map
 *  whose state changed; add / del: an element the previous Day's editor added / removed after the copy. */
export type Change =
  | { key: string; kind: "new"; report: Report }
  | { key: string; kind: "state"; report: Report; el: string; from: ThreatState; to: ThreatState }
  | { key: string; kind: "add"; el: MEl }
  | { key: string; kind: "del"; el: MEl };

const onMap = (e: MEl) => e.from !== "intel";

/** The changes of the previous Day that this Day's map doesn't have yet and its editor hasn't answered.
 *  reports: the campaign's reports; prev: the previous Day (its number and its map, all elements). */
export function pendingChanges(cur: OpMap, prev: { day: number; map?: OpMap }, reports: Report[]): Change[] {
  const seen = new Set(cur.seen ?? []);
  const out: Change[] = [];
  const byRef = new Map(cur.els.flatMap((e) => (e.iref ? [[e.iref, e] as const] : [])));
  const known = new Set([...byRef.keys(), ...cur.els.flatMap((e) => (e.t === "target" && e.intel ? [e.intel] : []))]);
  for (const r of reports) {
    if (r.day === prev.day && r.lat != null && r.lon != null && !known.has(r.id)) out.push({ key: `r:${r.id}`, kind: "new", report: r });
    const e = byRef.get(r.id), from = e && elState(e);
    if (e && from && from !== r.state) out.push({ key: `s:${r.id}:${r.state}`, kind: "state", report: r, el: e.id, from, to: r.state });
  }
  if (cur.base && prev.map) {
    const base = new Set(cur.base), have = new Set(cur.els.map((e) => e.id)), there = new Set(prev.map.els.map((e) => e.id));
    for (const e of prev.map.els) if (onMap(e) && !base.has(e.id) && !have.has(e.id)) out.push({ key: `a:${e.id}`, kind: "add", el: e });
    for (const e of cur.els) if (onMap(e) && base.has(e.id) && !there.has(e.id)) out.push({ key: `d:${e.id}`, kind: "del", el: e });
  }
  return out.filter((c) => !seen.has(c.key));
}

/** Brings into the map the changes ticked in «take», and marks all the ones shown as answered. */
export function applyChanges(cur: OpMap, shown: Change[], take: Set<string>, pvp: boolean): OpMap {
  let els = [...cur.els];
  for (const c of shown) {
    if (!take.has(c.key)) continue;
    if (c.kind === "new") { const e = fromIntel(c.report, pvp); if (e) els.push(e); }
    else if (c.kind === "state") els = els.map((e) => (e.id === c.el && (e.t === "threat" || e.t === "asset" || e.t === "point") ? { ...e, state: c.to } : e));
    else if (c.kind === "add") { const { flight: _f, ...e } = c.el; if (!els.some((x) => x.id === e.id)) els.push(e as MEl); }
    else els = els.filter((e) => e.id !== c.el.id);
  }
  return { ...cur, els, seen: [...new Set([...(cur.seen ?? []), ...shown.map((c) => c.key)])].slice(-2000) };
}

/** «Aggiornamenti Intel» of one Day flown: its new reports, the reports whose state changed after it (in the next
 *  Day's map, or today's state when there is no next map), and the elements the next Day's editor added or removed
 *  (only when the next map comes from this one). */
export type DayUpdate = {
  fresh: Report[];
  states: { report: Report; from: ThreatState; to: ThreatState }[];
  added: string[]; removed: string[];
};
export function dayUpdates(day: number, before: MEl[] | null, after: MEl[] | null, reports: Report[]): DayUpdate {
  const live = new Map(reports.map((r) => [r.id, r]));
  const fresh = reports.filter((r) => r.day === day);
  const states: DayUpdate["states"] = [];
  const next = new Map((after ?? []).flatMap((e) => (e.iref ? [[e.iref, e] as const] : [])));
  for (const e of before ?? []) {
    const r = e.iref ? live.get(e.iref) : undefined, from = elState(e);
    if (!r || !from) continue;
    const n = next.get(r.id), to = (n && elState(n)) || r.state;
    if (to !== from) states.push({ report: r, from, to });
  }
  // fresh reports whose state already changed (e.g. destroyed in the same mission) stay as they are now
  let added: string[] = [], removed: string[] = [];
  if (before && after) {
    const a = before.filter(onMap), b = after.filter(onMap);
    const ia = new Set(a.map((e) => e.id)), ib = new Set(b.map((e) => e.id));
    if (a.some((e) => ib.has(e.id))) {
      added = b.filter((e) => !ia.has(e.id)).map(elTitle).filter(Boolean);
      removed = a.filter((e) => !ib.has(e.id)).map(elTitle).filter(Boolean);
    }
  }
  return { fresh, states, added, removed };
}

/** Today's state of the reports brought into a map (the whole campaign, «situazione attuale»). */
export const liveEls = (els: MEl[], reports: Report[]): MEl[] => {
  const live = new Map(reports.map((r) => [r.id, r.state]));
  return els.map((e) => { const st = e.iref ? live.get(e.iref) : undefined; return st && elState(e) && elState(e) !== st ? ({ ...e, state: st } as MEl) : e; });
};
