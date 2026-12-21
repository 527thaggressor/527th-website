import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";

export const dynamic = "force-dynamic";

// The Intel map of an event (Tommy 8/12/2026) for the one asking: in PvP only the elements
// shared by both sides and those of his coalition, until the mission is over; the editor and
// "Vede tutto" see everything. Also his flight, for "Solo il mio volo".
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const id = (req.nextUrl.searchParams.get("event") ?? "").slice(0, 200);
  const [{ getEvent }, { isOver, mayEdit }, { mapFor }, { readSignups }, { viewer }, { mayJoin }, { whoIs }] = await Promise.all([
    import("@/lib/db/events"), import("@/lib/ops"), import("@/lib/intel-map"), import("@/lib/db/signups"), import("@/lib/see-all"), import("@/lib/op-signup"), import("@/lib/allies-store"),
  ]);
  const e = await getEvent(id, { maps: "op" });
  const op = e?.event.op;
  if (!e || !e.published || !op?.map?.on) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const v = await viewer(op, s);
  // Who may sign up (allied groups included) or edit the event (editor, collaborators, officers, warrants).
  if (!mayEdit(op, s) && !mayJoin(e.event, s.level, (await whoIs(s)).roles)) return NextResponse.json({ error: "access" }, { status: 403 });
  const row = (await readSignups(id)).rows.find((r) => r.id === s.id);
  const coal = row?.coal === "red" || row?.coal === "blue" ? row.coal : op.coals.length < 2 ? op.coals[0] : null;
  const all = op.coals.length < 2 || isOver(e.event.date, op.hours) || v.all;
  const map = mapFor(op.map, coal, all);
  return NextResponse.json({ map, coal, flight: row?.flight ?? null, all, ...(await targetsFor(e.event, s, map, coal, all)) }, { headers: { "Cache-Control": "private, no-store" } });
}

type Ev = import("@/lib/data").SquadEvent;
type Sess = { id: string; name: string; level: string };
/** "Assegna target" (Tommy 19/12): the targets of the flights this user sees, the flights he may give a target to,
 *  and his own flight if a pilot. Editor side: every flight; Commander: those of his coalition; pilot: his flight. */
async function targetsFor(ev: Ev, s: Sess, map: import("@/lib/intel-map").OpMap | undefined, coal: string | null, all: boolean) {
  const [{ readSignups }, t, { mayEdit }] = await Promise.all([import("@/lib/db/signups"), import("@/lib/db/targets"), import("@/lib/ops")]);
  const st = await readSignups(ev.id);
  const fl = t.tgtFlights(ev, st), seen = fl.filter((f) => all || f.coal === coal);
  const els = new Set(map?.els.map((x) => x.id) ?? []);
  const tgts = (await t.readTargets(ev, st)).filter((x) => els.has(x.el) && seen.some((f) => f.key === x.flight));
  const ed = mayEdit(ev.op, s), cmd = t.commanderCoal(ev, st, s.id);
  const allowed = ed ? fl : cmd ? fl.filter((f) => f.coal === cmd) : [];
  const row = st.rows.find((r) => r.id === s.id), mine = row?.flight && fl.some((f) => f.key === row.flight) ? row.flight : null;
  const opFlights = [...(ev.op?.fixed ?? []).map((f) => ({ key: f.id, aircraft: f.aircraft, task: f.task, dyn: false })), ...st.flights.map((f) => ({ key: f.key, aircraft: f.aircraft, task: f.task, dyn: true }))];
  const flights = seen.map((f) => { const o = opFlights.find((x) => x.key === f.key); return { key: f.key, label: f.label, coal: f.coal, aircraft: o?.aircraft ?? "", task: o?.task ?? "", dyn: !!o?.dyn }; });
  return { tgts, flights, tgtMay: { flights: allowed.map((f) => f.key), kind: ed ? "ed" : cmd ? "cmd" : mine ? "pilot" : null, mine } };
}

// POST { event, el, name, flights: [...] } (editor side, Commander) or { event, el, name, on } (a pilot, for his flight).
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { event?: unknown; el?: unknown; name?: unknown; flights?: unknown; on?: unknown };
  const [{ getEvent }, { isOver, mayEdit }, { mapFor }, { readSignups }, { viewer }, t] = await Promise.all([
    import("@/lib/db/events"), import("@/lib/ops"), import("@/lib/intel-map"), import("@/lib/db/signups"), import("@/lib/see-all"), import("@/lib/db/targets"),
  ]);
  const e = await getEvent(String(b.event ?? "").slice(0, 200), { maps: "op" });
  const op = e?.event.op;
  if (!e || !e.published || !op?.map?.on) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const st = await readSignups(e.id);
  const row = st.rows.find((r) => r.id === s.id);
  const coal = row?.coal === "red" || row?.coal === "blue" ? row.coal : op.coals.length < 2 ? op.coals[0] : null;
  const all = op.coals.length < 2 || isOver(e.event.date, op.hours) || (await viewer(op, s)).all;
  const map = mapFor(op.map, coal, all);
  const el = String(b.el ?? ""), name = typeof b.name === "string" ? b.name.replace(/[\x00-\x1f]/g, "").trim().slice(0, 80) : "";
  if (!map?.els.some((x) => x.id === el) || !name) return NextResponse.json({ error: "bad" }, { status: 400 });
  const fl = t.tgtFlights(e.event, st), who = { id: s.id, name: s.name };
  const ed = mayEdit(op, s), cmd = t.commanderCoal(e.event, st, s.id);
  if (Array.isArray(b.flights) && (ed || cmd)) {
    const allowed = (ed ? fl : fl.filter((f) => f.coal === cmd)).map((f) => f.key);
    await t.setTargetFlights(e.event, el, name, (b.flights as unknown[]).filter((x): x is string => typeof x === "string"), allowed, who, ed ? "ed" : "cmd");
  } else if (typeof b.on === "boolean" && row?.flight && fl.some((f) => f.key === row.flight)) {
    await t.setPilotTarget(e.event, el, name, row.flight, b.on, who);
  } else return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json({ ok: true, ...(await targetsFor(e.event, s, map, coal, all)) }, { headers: { "Cache-Control": "private, no-store" } });
}
