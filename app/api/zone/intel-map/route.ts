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
  const e = await getEvent(id);
  const op = e?.event.op;
  if (!e || !e.published || !op?.map?.on) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const v = await viewer(op, s);
  // Who may sign up (allied groups included) or edit the event (editor, collaborators, officers, warrants).
  if (!mayEdit(op, s) && !mayJoin(e.event, s.level, (await whoIs(s)).roles)) return NextResponse.json({ error: "access" }, { status: 403 });
  const row = (await readSignups(id)).rows.find((r) => r.id === s.id);
  const coal = row?.coal === "red" || row?.coal === "blue" ? row.coal : op.coals.length < 2 ? op.coals[0] : null;
  const all = op.coals.length < 2 || isOver(e.event.date, op.hours) || v.all;
  return NextResponse.json({ map: mapFor(op.map, coal, all), coal, flight: row?.flight ?? null, all }, { headers: { "Cache-Control": "private, no-store" } });
}
