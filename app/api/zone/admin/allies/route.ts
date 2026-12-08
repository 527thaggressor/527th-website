import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { ADMIN } from "@/lib/hangar";
import { audit, actorOf } from "@/lib/audit";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// Pannello admin > Gruppi alleati (Tommy 8/12/2026): officers. GET the groups in their order,
// with who has each group's role in our server (to pick the referents) and the bot's view of
// their server and channel; PUT the whole list (order included).
async function admin(req: NextRequest) {
  const s = await readSession(req);
  return s && ADMIN.includes(s.level) ? s : null;
}

export async function GET(req: NextRequest) {
  if (!(await admin(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { allies, membersWith, allyEvents } = await import("@/lib/allies-store");
  const { resolveChannel } = await import("@/lib/discord-channels");
  const list = await allies();
  const events = await allyEvents().catch(() => []);
  const out = await Promise.all(list.map(async (a) => ({
    ...a,
    people: await membersWith(a.role),
    feedInfo: a.feed ? await resolveChannel(a.feed) : null,
    events: events.filter((e) => e.ally === a.role && Date.parse(e.start) > Date.now() - 864e5).slice(0, 5),
  })));
  return NextResponse.json({ list: out, appId: process.env.DISCORD_CLIENT_ID ?? null }, { headers: NO_STORE });
}

export async function PUT(req: NextRequest) {
  const s = await admin(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { list?: unknown };
  if (!Array.isArray(b.list)) return NextResponse.json({ error: "bad" }, { status: 400 });
  const { cleanAlly } = await import("@/lib/allies");
  const list = b.list.map(cleanAlly);
  if (list.some((x) => !x) || new Set(list.map((x) => x!.role)).size !== list.length) return NextResponse.json({ error: "bad" }, { status: 400 });
  const { saveAllies, allies } = await import("@/lib/allies-store");
  const before = await allies().catch(() => []);
  await saveAllies(list as NonNullable<(typeof list)[number]>[]);
  await audit(actorOf(s), { section: "alleati", action: "allies-save", before: before.map((a) => a.name).join(", "), after: list.map((a) => a!.name).join(", "), details: JSON.stringify(list).slice(0, 600) });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
