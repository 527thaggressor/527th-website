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

export async function applyOp(ev: SquadEvent, who: { id: string; name: string }, b: OpAction) {
  const { planOp, holdUntil } = await import("../op-signup.ts");
  const { writeSignup } = await import("./signups.ts");
  const st = await readOpState(ev.id);
  const p = planOp(ev, st, who, b);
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

/** Seats taken per coalition, for the Operazioni list (one query for all events). */
export async function takenByCoal(ids: string[]): Promise<Record<string, { blue: number; red: number }>> {
  if (!ids.length) return {};
  const { db } = await import("./index.ts");
  const k = await db();
  const rows = await k.selectFrom("event_signups").select(["event_id", "coal"]).where("event_id", "in", ids).where("flight", "is not", null).execute();
  const out: Record<string, { blue: number; red: number }> = {};
  for (const r of rows) { const o = (out[r.event_id] ??= { blue: 0, red: 0 }); o[r.coal === "red" ? "red" : "blue"]++; }
  return out;
}

/** The events a member is in: seat, reserve or "maybe" (the list's badges). */
export async function myStatus(id: string): Promise<Record<string, "in" | "reserve" | "maybe">> {
  const { db } = await import("./index.ts");
  const k = await db();
  const [rows, res] = await Promise.all([
    k.selectFrom("event_signups").select(["event_id", "rsvp", "flight"]).where("discord_id", "=", id).execute(),
    k.selectFrom("event_items").select(["event_id"]).where("owner", "=", id).where("kind", "in", ["reserve", "hold"]).execute(),
  ]);
  const out: Record<string, "in" | "reserve" | "maybe"> = {};
  for (const r of rows) if (r.flight || r.rsvp === "yes") out[r.event_id] = "in"; else if (r.rsvp === "maybe") out[r.event_id] = "maybe";
  for (const r of res) if (!out[r.event_id] || out[r.event_id] === "maybe") out[r.event_id] = "reserve";
  return out;
}
