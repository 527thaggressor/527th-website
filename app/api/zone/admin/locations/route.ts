import { NextResponse, type NextRequest } from "next/server";
import { dbReady } from "@/lib/db";
import { panelSession } from "@/lib/admin-guard";
import { audit, actorOf } from "@/lib/audit";
import { maskLocations, toPlace, setBy, approve, dropPending, remove, placeLabel } from "@/lib/locations-core";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// Membri e accessi › Posizioni sulla mappa (Tommy 11/12/2026): officers and warrants confirm or
// refuse the changes asked by aggressors and cadets, and set or remove anyone's place.
// GET: every entry. POST { act: "ok"|"no"|"set"|"remove", id, name?, place? }.
export async function GET(req: NextRequest) {
  const s = await panelSession(req, "membri");
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const st = await (await import("@/lib/locations")).readLocations();
  return NextResponse.json(s.showcase !== undefined ? maskLocations(st) : st, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const s = await panelSession(req, "membri");
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { act?: string; id?: string; name?: string; place?: unknown };
  const id = String(b.id ?? "");
  if (!/^\d{5,25}$/.test(id)) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  const L = await import("@/lib/locations");
  const st = await L.readLocations();
  const e = st[id] ?? {}, at = new Date().toISOString();
  const before = e.place ? placeLabel(e.place) : null;
  let next = st, after: string | null = null;
  if (b.act === "ok") { if (!e.pending) return NextResponse.json({ error: "gone" }, { status: 409 }); next = approve(st, id, at); after = placeLabel(e.pending); }
  else if (b.act === "no") { if (!e.pending) return NextResponse.json({ error: "gone" }, { status: 409 }); next = dropPending(st, id); after = before; }
  else if (b.act === "set") { const p = toPlace(b.place); if (!p) return NextResponse.json({ error: "bad-request" }, { status: 400 }); next = setBy(st, id, p, at); after = placeLabel(p); }
  else if (b.act === "remove") next = remove(st, id);
  else return NextResponse.json({ error: "bad-request" }, { status: 400 });
  await L.writeLocations(next);
  await audit(actorOf(s), { section: "membri", action: `loc-${b.act}`, target: String(b.name ?? id).slice(0, 80), targetId: id, before, after });
  return NextResponse.json(next, { headers: NO_STORE });
}
