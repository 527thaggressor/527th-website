import { NextResponse, type NextRequest } from "next/server";
import { dbReady } from "@/lib/db";
import { panelSession } from "@/lib/admin-guard";
import { audit } from "@/lib/audit";
import { dismissReject } from "@/lib/db/rejects";

export const dynamic = "force-dynamic";

// Membri e accessi > Respinti (8/12/2026): "Ignora" hides a refused sign-in until the next try.
// Letting someone in as guest goes through /api/zone/admin/permissions, with its rules and register.
export async function POST(req: NextRequest) {
  // Officers and warrants: someone turned away has no level, so a warrant may (Tommy, 8/12/2026).
  const s = await panelSession(req, "membri");
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { id?: unknown };
  const id = typeof b.id === "string" && /^\d{5,25}$/.test(b.id) ? b.id : null;
  if (!id) return NextResponse.json({ error: "bad-id" }, { status: 400 });
  try { await dismissReject(id); await audit(s, { section: "membri", action: "reject-ignore", target: typeof (b as { name?: unknown }).name === "string" ? String((b as { name?: unknown }).name).slice(0, 100) : id, targetId: id }); return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } }); }
  catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
