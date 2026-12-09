import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { ADMIN } from "@/lib/hangar";
import { canPanel } from "@/lib/admin-rights";
import { audit } from "@/lib/audit";
import { listRequests, decideByOfficer, cancelRequest } from "@/lib/role-requests";
import { mailReady } from "@/lib/mail";
import { isSuper } from "@/lib/permissions";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// Role requests for Pannello admin > Permessi: the list (officers and warrants, who see but
// can't answer or remove them), and the yes or no of another officer on those that went to Oberkommando.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !canPanel(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  try {
    return NextResponse.json({ requests: await listRequests(), mail: mailReady(), channel: !!process.env.DISCORD_OFFICERS_CHANNEL_ID, superAdmin: isSuper(s.id) }, { headers: NO_STORE });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; approve?: unknown; cancel?: unknown };
  if (typeof b.id !== "string") return NextResponse.json({ error: "bad-id" }, { status: 400 });
  try {
    if (b.cancel === true) {
      const c = await cancelRequest(b.id, { id: s.id, name: s.name });
      if (c.ok) await audit(s, { section: "permessi", action: "request-cancelled", target: c.request.targetName, targetId: c.request.targetId,
        before: c.request.from, after: c.request.to, ref: `role:${c.request.id}`, outcome: "cancelled" });
      return c.ok ? NextResponse.json(c, { headers: NO_STORE }) : NextResponse.json(c, { status: c.error === "not-found" ? 404 : 409 });
    }
    const d = await decideByOfficer(b.id, b.approve === true, { id: s.id, name: s.name });
    if (d.ok) await audit(s, { section: "permessi", action: b.approve === true ? "request-approved" : "request-denied", target: d.request.targetName, targetId: d.request.targetId,
      before: d.request.from, after: d.request.to, details: `chiesto da ${d.request.by}`, ref: `role:${d.request.id}`, outcome: b.approve === true ? "approved" : "denied" });
    return d.ok ? NextResponse.json(d, { headers: NO_STORE }) : NextResponse.json(d, { status: d.error === "not-found" ? 404 : 409 });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
