// Database side of the v2 sign-ups (rules in lib/op-signup.ts).
import type { SquadEvent } from "../data.ts";
import type { OpAction, OpState, Hold } from "../op-signup.ts";
import { items, addItem, deleteItem, deleteItems } from "./items.ts";

export async function readOpState(event: string): Promise<OpState> {
  const { readSignups } = await import("./signups.ts");
  const [st, it] = await Promise.all([readSignups(event), items<{ name?: string; slot?: number; until?: string }>(event, ["reserve", "hold"])]);
  return {
    ...st,
    reserves: it.filter((i) => i.kind === "reserve").map((i) => ({ target: i.ref ?? "", user: i.owner ?? "", name: i.data.name ?? "", at: i.at })),
    holds: it.filter((i) => i.kind === "hold").map((i) => ({ target: i.ref ?? "", slot: i.data.slot ?? 0, user: i.owner ?? "", until: i.data.until ?? "" })),
  };
}

export async function applyOp(ev: SquadEvent, who: { id: string; name: string; level?: string; roles?: string[]; coal?: "blue" | "red" }, b: OpAction, admin = false) {
  const { planOp, holdUntil } = await import("../op-signup.ts");
  const { writeSignup } = await import("./signups.ts");
  const st = await readOpState(ev.id);
  const p = planOp(ev, st, who, b, Date.now(), admin);
  if (!p.ok) return p;
  try { await writeSignup(ev.id, p.row, p.flight); } catch { return { ok: false as const, error: "taken" as const }; }
  const all = await items(ev.id, ["reserve", "hold"]);
  if (p.clearReserves) await deleteItems(ev.id, ["reserve"], who.id);
  if (p.reserve) {
    const has = all.find((i) => i.kind === "reserve" && i.owner === who.id && i.ref === p.reserve!.target);
    if (p.reserve.on && !has) await addItem(ev.id, "reserve", who.id, { name: who.name }, p.reserve.target);
    if (!p.reserve.on && has) await deleteItem(has.id);
  }
  // Took a seat held for them: the hold and their reserve on that flight go away.
  if (p.row.flight) {
    for (const i of all) if ((i.kind === "hold" && i.owner === who.id && i.ref === p.row.flight) || (i.kind === "reserve" && i.owner === who.id && i.ref === p.row.flight)) await deleteItem(i.id);
  }
  // A seat freed with someone in reserve: held for the first one, who gets a DM.
  let hold: Hold | null = null;
  if (p.freed) {
    const first = all.filter((i) => i.kind === "reserve" && i.ref === p.freed!.target && i.owner !== who.id).sort((a, b) => a.at.localeCompare(b.at))[0];
    const until = first && holdUntil(ev.op!, ev.date);
    if (first && until) {
      hold = { target: p.freed.target, slot: p.freed.slot, user: first.owner!, until };
      await addItem(ev.id, "hold", first.owner, { slot: p.freed.slot, until, name: (first.data as { name?: string }).name }, p.freed.target);
      try { await (await import("../notify.ts")).notifyFreed(first.owner!, ev, `${p.freed.label}-${p.freed.slot + 1}`, until); } catch { /* bot down */ }
    }
  }
  return { ok: true as const, hold };
}

export type ListStats = {
  taken: { blue: number; red: number }; fixedTaken: { blue: number; red: number }; open: { blue: number; red: number };
  yes: number; names: Record<string, string>; files: number; tacview: boolean; debriefs: number; flown: number; flightsFlown: number;
};
/** What the Operazioni list shows per event (one pass over signups, opened flights and items). */
export async function listStats(evs: { id: string; fixed: { id: string; name: string; number: number; coal: string }[]; support: { id: string; role: string; callsign: string; number?: number }[]; files: number }[]): Promise<Record<string, ListStats>> {
  const ids = evs.map((e) => e.id);
  if (!ids.length) return {};
  const { db } = await import("./index.ts");
  const k = await db();
  const [rows, fl, it] = await Promise.all([
    k.selectFrom("event_signups").select(["event_id", "coal", "flight", "rsvp"]).where("event_id", "in", ids).execute(),
    k.selectFrom("event_flights").select(["event_id", "fkey", "name", "number", "coal"]).where("event_id", "in", ids).execute(),
    k.selectFrom("event_items").select(["event_id", "kind", "ref", "data"]).where("event_id", "in", ids).where("kind", "in", ["post", "debrief"]).execute(),
  ]);
  const out: Record<string, ListStats> = {};
  for (const e of evs) {
    const names: Record<string, string> = {};
    for (const f of e.fixed) names[f.id] = `${f.name} ${f.number}`;
    for (const x of e.support) names[`s:${x.id}`] = `${x.role} ${x.callsign}${x.number ? ` ${x.number}` : ""}`;
    out[e.id] = { taken: { blue: 0, red: 0 }, fixedTaken: { blue: 0, red: 0 }, open: { blue: 0, red: 0 }, yes: 0, names, files: e.files, tacview: false, debriefs: 0, flown: 0, flightsFlown: 0 };
  }
  for (const f of fl) { const o = out[f.event_id]; if (!o) continue; o.names[f.fkey] = `${f.name} ${f.number}`; o.open[f.coal === "red" ? "red" : "blue"]++; }
  const fixedIds = new Set(evs.flatMap((e) => [...e.fixed.map((f) => `${e.id}|${f.id}`), ...e.support.map((x) => `${e.id}|s:${x.id}`)]));
  const used: Record<string, Set<string>> = {};
  for (const r of rows) {
    const o = out[r.event_id]; if (!o) continue;
    const c = r.coal === "red" ? "red" : "blue";
    if (r.flight) { o.taken[c]++; if (fixedIds.has(`${r.event_id}|${r.flight}`)) o.fixedTaken[c]++; if (!r.flight.startsWith("s:")) (used[r.event_id] ??= new Set()).add(r.flight); }
    if (r.flight || r.rsvp === "yes") o.yes++;
  }
  for (const i of it) {
    const o = out[i.event_id]; if (!o) continue;
    const d = (typeof i.data === "string" ? JSON.parse(i.data) : i.data) as { tacview?: unknown; files?: unknown[] };
    if (i.kind === "post") { if (d.tacview) o.tacview = true; o.files += (d.files?.length ?? 0) + (d.tacview ? 1 : 0); }
    if (i.kind === "debrief") o.debriefs++;
  }
  for (const e of evs) { const o = out[e.id]; o.flown = o.taken.blue + o.taken.red; o.flightsFlown = used[e.id]?.size ?? 0; }
  return out;
}

/** The events a member is in: seat, reserve or "maybe" (the list's badges). */
export type MyStatus = { s: "in" | "reserve" | "maybe"; flight?: string; slot?: number };
export async function myStatus(id: string): Promise<Record<string, MyStatus>> {
  const { db } = await import("./index.ts");
  const k = await db();
  const [rows, res] = await Promise.all([
    k.selectFrom("event_signups").select(["event_id", "rsvp", "flight", "slot"]).where("discord_id", "=", id).execute(),
    k.selectFrom("event_items").select(["event_id"]).where("owner", "=", id).where("kind", "in", ["reserve", "hold"]).execute(),
  ]);
  const out: Record<string, MyStatus> = {};
  for (const r of rows) if (r.flight || r.rsvp === "yes") out[r.event_id] = { s: "in", flight: r.flight ?? undefined, slot: r.slot == null ? undefined : Number(r.slot) }; else if (r.rsvp === "maybe") out[r.event_id] = { s: "maybe" };
  for (const r of res) if (!out[r.event_id] || out[r.event_id].s === "maybe") out[r.event_id] = { s: "reserve" };
  return out;
}
