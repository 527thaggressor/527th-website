// Every flight that owes or has a debrief, across the events (Tommy 8/12/2026):
// "I miei debrief" in the Zona (missions flown / missions edited) and "Debrief"
// in the Pannello admin (all of them, with filters). Only events over, with the
// debrief switched on, and flights that had somebody in them.
import type { Debrief, Feedback, Outcome } from "./debrief.ts";
import type { DriveCopy } from "./debrief-drive.ts";
import type { Kind } from "./ops.ts";
import { inExcel } from "./attendance.ts";

export type FlightRow = {
  event: string; title: string; date: string; kind: Kind; campaign?: { name: string; day: number }; editor?: string; collab?: string[];
  flight: string; label: string; aircraft: string; task: string; coal?: string;
  pilots: { id: string; name: string }[];
  debrief?: { id: string; owner: string | null; byName: string; at: string; outcome: Outcome; recon: string; edited?: boolean };
  vote?: { vote: number; comment?: string };
  drive?: { url?: string; err?: boolean };
};
export type EventRow = { event: string; title: string; date: string; kind: Kind; campaign?: { name: string; day: number }; flights: number; done: number; missing: string[]; avg: number | null; comments: number; confirmed: boolean; excel?: boolean; summary?: string };

export async function flightRows(): Promise<FlightRow[]> {
  const [{ listEvents }, { itemsOf }, { readSignups }, { isOver, flightName }] = await Promise.all([import("./db/events.ts"), import("./db/items.ts"), import("./db/signups.ts"), import("./ops.ts")]);
  const evs = (await listEvents()).filter((e) => e.published && !e.event.cancelled && e.event.op?.debrief && e.event.op.kind !== "meeting" && isOver(e.event.date, e.event.op.hours));
  if (!evs.length) return [];
  const items = await itemsOf(evs.map((e) => e.id), ["debrief", "feedback", "drive"]);
  const out: FlightRow[] = [];
  for (const e of evs) {
    const op = e.event.op!;
    const st = await readSignups(e.id);
    const its = items.filter((i) => i.event === e.id);
    const flights = [...op.fixed.map((f) => ({ key: f.id, label: flightName(f), aircraft: f.aircraft, task: f.task, coal: f.coal })), ...st.flights.map((f) => ({ key: f.key, label: flightName(f), aircraft: f.aircraft, task: f.task, coal: f.coal }))];
    for (const f of flights) {
      const pilots = st.rows.filter((r) => r.flight === f.key).map((r) => ({ id: r.id, name: r.name }));
      const d = its.find((i) => i.kind === "debrief" && i.ref === f.key);
      if (!pilots.length && !d) continue;
      const dd = d?.data as unknown as Debrief | undefined;
      const fb = d ? its.find((i) => i.kind === "feedback" && i.ref === f.key && i.owner === d.owner)?.data as unknown as Feedback | undefined : undefined;
      const dc = d ? its.find((i) => i.kind === "drive" && i.ref === d.id)?.data as unknown as DriveCopy | undefined : undefined;
      out.push({
        event: e.id, title: e.event.title, date: e.event.date, kind: op.kind, campaign: op.campaign, editor: op.editor, collab: op.collab,
        flight: f.key, label: dd?.label ?? f.label, aircraft: dd?.aircraft ?? f.aircraft, task: dd?.task ?? f.task, coal: f.coal, pilots,
        ...(d && dd ? { debrief: { id: d.id, owner: d.owner, byName: dd.byName, at: d.at, outcome: dd.outcome, recon: dd.recon, edited: !!dd.edits?.length } } : {}),
        ...(fb ? { vote: { vote: fb.vote, comment: fb.comment } } : {}),
        ...(dc ? { drive: { url: dc.doc?.url, err: !!dc.err } } : {}),
      });
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || a.label.localeCompare(b.label));
}

/** Missions flown by a member: the flights they had a seat in (their own debrief or a flight-mate's). */
export const flownBy = (rows: FlightRow[], id: string) => rows.filter((r) => r.pilots.some((p) => p.id === id) || r.debrief?.owner === id);
/** The member's own view of a flight: the vote to the editor is never theirs to see. */
export const pilotView = (r: FlightRow): FlightRow => ({ ...r, vote: undefined, drive: undefined });

/** Missions a member was editor (or collaborator) of, one line per event. */
export function editedBy(rows: FlightRow[], id: string, confirmed: Set<string>, summaries: Record<string, string | undefined> = {}): EventRow[] {
  const mine = rows.filter((r) => r.editor === id || r.collab?.includes(id));
  const by = new Map<string, FlightRow[]>();
  for (const r of mine) by.set(r.event, [...(by.get(r.event) ?? []), r]);
  return [...by.values()].map((fl) => {
    const v = fl.flatMap((r) => (r.vote ? [r.vote] : []));
    const f0 = fl[0];
    return { event: f0.event, title: f0.title, date: f0.date, kind: f0.kind, campaign: f0.campaign, flights: fl.length, done: fl.filter((r) => r.debrief).length, missing: fl.filter((r) => !r.debrief).map((r) => r.label),
      avg: v.length ? Math.round((v.reduce((n, x) => n + x.vote, 0) / v.length) * 10) / 10 : null, comments: v.filter((x) => x.comment).length, confirmed: confirmed.has(f0.event), excel: inExcel(f0.date), summary: summaries[f0.event] };
  }).sort((a, b) => b.date.localeCompare(a.date));
}

/** The admin export: one line per flight. */
export function exportRows(rows: FlightRow[], lang = "it"): (string | number)[][] {
  const en = lang === "en";
  const O: Record<Outcome, string> = en ? { success: "Achieved", partial: "Partial", fail: "Not achieved" } : { success: "Raggiunto", partial: "Parziale", fail: "Non raggiunto" };
  const head = en ? ["Date", "Mission", "Campaign", "Day", "Flight", "Aircraft", "Task", "Pilots", "Outcome", "Written by", "Editor rating", "Comment", "Reconstruction", "Drive"]
    : ["Data", "Missione", "Campagna", "Giornata", "Volo", "Aereo", "Compito", "Piloti", "Esito", "Scritto da", "Voto all'editor", "Commento", "Ricostruzione", "Drive"];
  return [head,
    ...rows.map((r) => [r.date.slice(0, 10), r.title, r.campaign?.name ?? "", r.campaign?.day ?? "", r.label, r.aircraft, r.task, r.pilots.map((p) => p.name).join(", "),
      r.debrief ? O[r.debrief.outcome] : en ? "missing" : "mancante", r.debrief?.byName ?? "", r.vote?.vote ?? "", r.vote?.comment ?? "", r.debrief?.recon ?? "", r.drive?.url ?? ""])];
}
