import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { audit, actorOf } from "@/lib/audit";
import { toPlace, setOwn, dropPending, remove, isStaff, placeLabel } from "@/lib/locations-core";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// Ops desk › La mia posizione sulla mappa (Tommy 11/12/2026). GET: my place and the pending
// change; GET ?q=: towns matching the text. POST { act: "set", place } | { act: "cancel" } | { act: "remove" }.
const member = async (req: NextRequest) => { const s = await readSession(req); return s && s.level !== "guest" && !s.via ? s : null; };

export async function GET(req: NextRequest) {
  const s = await member(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const L = await import("@/lib/locations");
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q) {
    if (q.length < 2) return NextResponse.json([], { headers: NO_STORE });
    try { return NextResponse.json(await L.geocode(q, req.nextUrl.searchParams.get("lang") ?? "it"), { headers: NO_STORE }); }
    catch { return NextResponse.json({ error: "geocoding" }, { status: 502 }); }
  }
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const e = (await L.readLocations())[s.id] ?? {};
  return NextResponse.json({ ...e, staff: isStaff(s.level) }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const s = await member(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { act?: string; place?: unknown };
  const L = await import("@/lib/locations");
  const st = await L.readLocations();
  const was = st[s.id]?.place;
  const at = new Date().toISOString();
  let next = st, after: string | null = null;
  if (b.act === "set") {
    const p = toPlace(b.place);
    if (!p) return NextResponse.json({ error: "bad-request" }, { status: 400 });
    next = setOwn(st, s.id, p, s.level, at); after = placeLabel(p);
  } else if (b.act === "cancel") next = dropPending(st, s.id);
  else if (b.act === "remove") next = remove(st, s.id);
  else return NextResponse.json({ error: "bad-request" }, { status: 400 });
  await L.writeLocations(next);
  await audit(actorOf(s), { section: "membri", action: `loc-${b.act === "set" && !isStaff(s.level) ? "ask" : b.act}`, target: s.name, targetId: s.id, before: was ? placeLabel(was) : null, after });
  return NextResponse.json({ ...(next[s.id] ?? {}), staff: isStaff(s.level) }, { headers: NO_STORE });
}
