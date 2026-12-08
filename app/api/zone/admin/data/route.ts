import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { ADMIN } from "@/lib/hangar";
import { audit, actorOf } from "@/lib/audit";
import { guildMembers } from "@/lib/discord";
import { levelOf, nameOf } from "@/lib/members";
import { formerMembers, deleteModules, deleteMemberData } from "@/lib/db/member-data";
import { revalidateTag } from "next/cache";
import { PERMISSIONS_TAG } from "@/lib/permissions";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// Pannello admin > Gestione dati (officers, Tommy 6/12/2026): former members
// with data on the site, and two buttons each (see lib/db/member-data.ts).
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  try {
    const { members } = await guildMembers();
    if (!members.length) return NextResponse.json({ error: "discord" }, { status: 502 });   // without the list everyone would look gone
    const current = new Set(members.filter((m) => levelOf(m)).map((m) => m.user.id));
    const names = new Map(members.map((m) => [m.user.id, nameOf(m)]));
    return NextResponse.json({ former: await formerMembers(current, names) }, { headers: NO_STORE });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; what?: unknown };
  const id = typeof b.id === "string" && /^\d{5,25}$/.test(b.id) ? b.id : null;
  if (!id || (b.what !== "modules" && b.what !== "all")) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  try {
    // Only former members: someone with a squadron role now keeps their data.
    const { members } = await guildMembers();
    if (!members.length) return NextResponse.json({ error: "discord" }, { status: 502 });
    if (levelOf(members.find((m) => m.user.id === id))) return NextResponse.json({ error: "member" }, { status: 409 });
    // The name first: once the data is gone it may not be readable anymore.
    const name = await (await import("@/lib/db")).db().then((k) => k.selectFrom("member_names").select("name").where("discord_id", "=", id).executeTakeFirst()).then((r) => r?.name ?? null).catch(() => null);
    if (b.what === "modules") await deleteModules(id);
    else await deleteMemberData(id);
    for (const t of ["modules", "profiles", PERMISSIONS_TAG]) revalidateTag(t);
    await audit(actorOf(s), { section: "dati", action: `data-delete-${b.what === "all" ? "all" : "modules"}`, target: name ?? id, targetId: id });
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
