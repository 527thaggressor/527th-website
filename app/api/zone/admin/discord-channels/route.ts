import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { ADMIN, STAFF } from "@/lib/hangar";
import { audit, actorOf } from "@/lib/audit";
import { addChannel, grouped, listChannels, removeChannel, setDefault, setMedals, setPubs } from "@/lib/discord-channels";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// The Discord channels the event announcements can go to (Tommy 7/12/2026).
// GET: officers and warrants (Crea evento > Pubblica) and the panel; changes: officers.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !STAFF.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ servers: grouped(await listChannels()) }, { headers: NO_STORE });
}

async function admin(req: NextRequest) {
  const s = await readSession(req);
  return s && ADMIN.includes(s.level) ? s : null;
}

// { id }: add (or read again) a channel by its id.
export async function POST(req: NextRequest) {
  const s = await admin(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { id?: unknown };
  const r = await addChannel(typeof b.id === "string" ? b.id.trim() : "");
  if (r.ok) await audit(actorOf(s), { section: "integrazioni", action: "channel-add", target: `${r.channel.guildName} › #${r.channel.name}`, targetId: r.channel.id });
  return NextResponse.json(r, { status: r.ok ? 200 : 400, headers: NO_STORE });
}

// { id, def }: ticked by default in Crea evento, or not. { id, medals }: the medal announcements go there. { id, pubs }: the Pubblicazioni NOTAM.
export async function PATCH(req: NextRequest) {
  const s = await admin(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; def?: unknown; medals?: unknown; pubs?: unknown };
  if (typeof b.id !== "string") return NextResponse.json({ error: "bad" }, { status: 400 });
  if (typeof b.pubs === "boolean") {
    await setPubs(b.id, b.pubs);
    await audit(actorOf(s), { section: "integrazioni", action: "channel-pubs", targetId: b.id, target: b.id, after: b.pubs ? "sì" : "no" });
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }
  if (typeof b.medals === "boolean") await setMedals(b.id, b.medals);
  else await setDefault(b.id, b.def === true);
  await audit(actorOf(s), typeof b.medals === "boolean" ? { section: "integrazioni", action: "channel-medals", targetId: b.id, target: b.id, after: b.medals ? "sì" : "no" } : { section: "integrazioni", action: "channel-default", targetId: b.id, target: b.id, after: b.def === true ? "sì" : "no" });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

export async function DELETE(req: NextRequest) {
  const s = await admin(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = req.nextUrl.searchParams.get("id") ?? "";
  await removeChannel(id);
  await audit(actorOf(s), { section: "integrazioni", action: "channel-remove", target: id, targetId: id });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
