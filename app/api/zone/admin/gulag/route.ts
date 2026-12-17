import { NextResponse, type NextRequest } from "next/server";
import { dbReady } from "@/lib/db";
import { panelSession } from "@/lib/admin-guard";
import { audit, actorOf } from "@/lib/audit";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };
let fresh = 0;   // last read of Discord from this server, to skip it when the panel is reopened at once

// Pannello admin › Gulag (Tommy, 10/12/2026): officers and warrants, on anyone (it's a joke,
// not a sanction). GET: detainees and server members. POST { act: "in"|"out"|"date", id, since? }.
export async function GET(req: NextRequest) {
  const s = await panelSession(req, "gulag");
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  // On request (Tommy 17/12/2026): opening the panel reads who has the role on Discord now.
  if (Date.now() - fresh > 120_000) { fresh = Date.now(); await (await import("@/lib/sync")).runSync(["discord.members", "discord.gulag"]).catch(() => null); }
  try { return NextResponse.json(await (await import("@/lib/gulag")).gulagAdmin(), { headers: NO_STORE }); }
  catch { return NextResponse.json({ error: "failed" }, { status: 500 }); }
}

export async function POST(req: NextRequest) {
  const s = await panelSession(req, "gulag");
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { act?: string; id?: string; since?: string };
  const id = String(b.id ?? "");
  if (!/^\d{5,25}$/.test(id) || !["in", "out", "date"].includes(b.act ?? "")) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  const at = b.since && !isNaN(Date.parse(b.since)) ? new Date(b.since).toISOString() : new Date().toISOString();
  if (at > new Date(Date.now() + 60_000).toISOString()) return NextResponse.json({ error: "La data d'ingresso non può essere nel futuro" }, { status: 400 });
  const g = await import("@/lib/gulag");
  const { members, jailed } = await g.gulagAdmin();
  const name = members.find((m) => m.id === id)?.name ?? id;
  const was = jailed.find((m) => m.id === id)?.since;
  const err = b.act === "in" ? await g.jail(id, at, s.name) : b.act === "out" ? await g.free(id, s.name) : await g.setSince(id, at);
  if (err) return NextResponse.json({ error: err }, { status: 502 });
  await audit(actorOf(s), { section: "gulag", action: `gulag-${b.act}`, target: name, targetId: id, before: b.act === "in" ? null : was, after: b.act === "out" ? null : at });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
