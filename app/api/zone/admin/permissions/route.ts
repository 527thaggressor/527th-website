import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { ADMIN, STAFF } from "@/lib/hangar";
import { LEVELS, permissions, savePermission } from "@/lib/permissions";
import { guildMembers, fromRoles } from "@/lib/discord";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// Overrides of the Discord level (Tommy, 1/12/2026): officers change levels and
// block anyone; warrants only block or let back in aggressors and cadets.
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
  const level = typeof b.level === "string" && LEVELS.includes(b.level) ? b.level : null;
  const blocked = b.blocked === true;
  const note = typeof b.note === "string" ? b.note.replace(/[\x00-\x1f]/g, " ").trim().slice(0, 200) || null : null;
  const before = (await permissions())[id];
  if (!ADMIN.includes(s.level)) {
    // Warrants: the level stays as it was; only aggressors and cadets can be blocked.
    if (level !== (before?.level ?? null)) return NextResponse.json({ error: "officers-only" }, { status: 403 });
    const m = (await guildMembers()).members.find((x) => x.user.id === id);
    const theirs = before?.level ?? (m ? fromRoles(m.roles).level : undefined);
    if (theirs && STAFF.includes(theirs)) return NextResponse.json({ error: "officers-only" }, { status: 403 });
  }
  try {
    await savePermission(id, { level, blocked, note }, s.name);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
