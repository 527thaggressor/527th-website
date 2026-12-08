import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { ADMIN } from "@/lib/hangar";
import { dismissReject } from "@/lib/db/rejects";

export const dynamic = "force-dynamic";

// Membri e accessi > Respinti (8/12/2026): "Ignora" hides a refused sign-in until the next try.
// Letting someone in as guest goes through /api/zone/admin/permissions, with its rules and register.
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { id?: unknown };
  const id = typeof b.id === "string" && /^\d{5,25}$/.test(b.id) ? b.id : null;
  if (!id) return NextResponse.json({ error: "bad-id" }, { status: 400 });
  try { await dismissReject(id); return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } }); }
  catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
