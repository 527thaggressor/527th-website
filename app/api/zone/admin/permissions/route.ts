import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { STAFF } from "@/lib/hangar";
import { LEVELS, SHOWCASE, permissions, savePermission } from "@/lib/permissions";
import { guildMembers } from "@/lib/discord";
import { levelOf, nameOf } from "@/lib/members";
import { policy, createRequest, logDirect, label, officersChannel } from "@/lib/role-requests";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// Overrides of the Discord level (Tommy, 1/12 and 6/12/2026): officers change
// levels and block, with a confirmation for officers and warrant officers;
// warrants only block or let back in aggressors and cadets.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !STAFF.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  try { return NextResponse.json(await permissions(), { headers: NO_STORE }); }
  catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !STAFF.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; level?: unknown; blocked?: unknown; note?: unknown };
  const id = typeof b.id === "string" && /^\d{5,25}$/.test(b.id) ? b.id : null;
  if (!id) return NextResponse.json({ error: "bad-id" }, { status: 400 });
  if (id === s.id) return NextResponse.json({ error: "self" }, { status: 400 });   // nobody locks themselves out
  const level = typeof b.level === "string" && (LEVELS.includes(b.level) || b.level === SHOWCASE) ? b.level : null;
  const blocked = b.blocked === true;
  const note = typeof b.note === "string" ? b.note.replace(/[\x00-\x1f]/g, " ").trim().slice(0, 200) || null : null;
  const before = (await permissions())[id];
  const m = (await guildMembers()).members.find((x) => x.user.id === id);
  const discord = levelOf(m);
  // Who can do what (Tommy, 6/12/2026), see lib/role-requests.ts: officers and
  // blocks of officers and warrant officers by another officer in
  // Oberkommando (a super admin may confirm his own), the rest at once; warrants only block aggressors and cadets.
  const via = policy(s, id, discord, before, { level, blocked, note });
  if (via === "super" || via === "above" || via === "level") return NextResponse.json({ error: via === "level" ? "super-only" : via }, { status: 403 });
  if (via !== "direct") {
    const from = before?.level ?? discord ?? null, to = level ?? discord ?? null;
    try {
      const r = await createRequest(via, { id, name: m ? nameOf(m) : id }, from, to, { level, blocked, note }, { id: s.id, name: s.name }, process.env.SITE_URL ?? req.nextUrl.origin);
      if (r === "mail-off") return NextResponse.json({ error: "mail-off" }, { status: 503 });
      await audit(s, { section: "permessi", action: from !== to ? "level" : blocked ? "block" : "unblock", target: m ? nameOf(m) : id, targetId: id,
        before: from !== to ? label(from) : before?.blocked ? "bloccato" : "attivo", after: from !== to ? label(to) : blocked ? "bloccato" : "attivo", ref: `role:${r.id}`, outcome: "pending",
        details: via === "mail" ? "conferma dalla mail 527" : "conferma di un altro officer" });
      return NextResponse.json({ ok: true, pending: via, sent: r.sent, channel: officersChannel() }, { headers: NO_STORE });
    } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
  }
  try {
    await savePermission(id, { level, blocked, note }, s.name);
    // In the register too, unless only the note changed.
    const from = before?.level ?? discord ?? null, to = level ?? discord ?? null;
    const name = m ? nameOf(m) : id;
    if (from !== to) await audit(s, { section: "permessi", action: before?.level === undefined && from === null && to === "guest" ? "let-in" : "level", target: name, targetId: id, before: label(from), after: label(to) });
    if (blocked !== !!before?.blocked) await audit(s, { section: "permessi", action: blocked ? "block" : "unblock", target: name, targetId: id, before: before?.blocked ? "bloccato" : "attivo", after: blocked ? "bloccato" : "attivo" });
    if ((note ?? null) !== (before?.note ?? null)) await audit(s, { section: "permessi", action: "note", target: name, targetId: id, before: before?.note ?? null, after: note });
    if (from !== to || blocked !== !!before?.blocked) await logDirect({ id, name: m ? nameOf(m) : id }, from, to, { level, blocked, note }, { id: s.id, name: s.name }).catch(() => {});
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
