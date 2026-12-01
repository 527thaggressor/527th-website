import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady, newId } from "@/lib/db";
import { findEvent } from "@/lib/data";
import type { SignupRow } from "@/lib/db/signups";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\x00-\x1f]/g, "").trim().slice(0, n) : "");

// Sign-ups for an event (members and allied guests): GET ?event=… the state,
// POST one action. The state comes back after every action.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const event = req.nextUrl.searchParams.get("event") ?? "";
  try { return NextResponse.json(await (await import("@/lib/db/signups")).readSignups(event), { headers: NO_STORE }); }
  catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

type Body = { event?: string; act?: string; rsvp?: string; flight?: string; slot?: number; aircraft?: string; reserve?: boolean; create?: { name?: string; number?: number; aircraft?: string; task?: string; size?: number; pos?: number } };

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as Body;
  const ev = b.event ? await findEvent(b.event) : undefined;
  if (!ev || ev.dksOp) return NextResponse.json({ error: "no-event" }, { status: 404 });
  const m = await import("@/lib/db/signups");
  const state = await m.readSignups(ev.id);
  const mine: SignupRow = state.rows.find((r) => r.id === s.id) ?? { id: s.id, name: s.name, rsvp: "", reserve: false, flight: null, slot: null, aircraft: null };
  const row: SignupRow = { ...mine, name: s.name };
  // Slots: the event's own flights ("b0", "b1"...) and the ones opened on the site.
  const sizeOf = (key: string) => (/^b\d+$/.test(key) ? ev.flights[+key.slice(1)]?.size : state.flights.find((f) => f.key === key)?.size);
  const presetTaken = (key: string, slot: number) => {
    const who = /^b\d+$/.test(key) ? ev.flights[+key.slice(1)]?.pilots[slot] : undefined;
    return !!who && !state.rows.some((r) => r.name.toLowerCase() === who.toLowerCase());
  };
  let flight;
  switch (b.act) {
    case "rsvp":
      if (!["yes", "maybe", "no"].includes(b.rsvp ?? "")) return NextResponse.json({ error: "bad" }, { status: 400 });
      row.rsvp = b.rsvp!;
      if (row.rsvp === "no") Object.assign(row, { flight: null, slot: null, aircraft: null, reserve: false });
      break;
    case "take": {
      const key = clip(b.flight, 64), slot = Number(b.slot), size = sizeOf(key);
      if (!size || !Number.isInteger(slot) || slot < 0 || slot >= size || presetTaken(key, slot)) return NextResponse.json({ error: "taken" }, { status: 409 });
      Object.assign(row, { flight: key, slot, aircraft: clip(b.aircraft, 40) || null, rsvp: "yes", reserve: false });
      break;
    }
    case "leave":
      Object.assign(row, { flight: null, slot: null, aircraft: null });
      break;
    case "reserve":
      row.reserve = b.reserve === true;
      if (row.reserve) Object.assign(row, { flight: null, slot: null, aircraft: null });
      break;
    case "create": {
      const c = b.create ?? {};
      const size = Math.min(4, Math.max(1, Math.floor(Number(c.size) || 0))), pos = Math.floor(Number(c.pos) || 1) - 1;
      const name = clip(c.name, 40), aircraft = clip(c.aircraft, 40), task = clip(c.task, 40), number = Math.floor(Number(c.number) || 0);
      if (ev.mode !== "dynamic" || !name || !aircraft || !task || number < 1 || number > 9 || pos < 0 || pos >= size) return NextResponse.json({ error: "bad" }, { status: 400 });
      if (state.flights.some((f) => f.name === name && f.number === number) || ev.flights.some((f) => f.name === name && f.number === number)) return NextResponse.json({ error: "taken" }, { status: 409 });
      flight = { key: newId(), name, number, aircraft, task, size, by: s.id };
      Object.assign(row, { flight: flight.key, slot: pos, aircraft: null, rsvp: "yes", reserve: false });
      break;
    }
    default:
      return NextResponse.json({ error: "bad" }, { status: 400 });
  }
  try { await m.writeSignup(ev.id, row, flight); }
  catch { return NextResponse.json({ error: "taken", ...(await m.readSignups(ev.id)) }, { status: 409 }); }
  return NextResponse.json(await m.readSignups(ev.id), { headers: NO_STORE });
}
