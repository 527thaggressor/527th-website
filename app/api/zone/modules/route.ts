import { readSession } from "@/lib/revoke";
import { NextResponse, type NextRequest } from "next/server";
import { dbReady } from "@/lib/db";
import { STAFF } from "@/lib/hangar";
import { matrixRows, cleanModules, saveModules } from "@/lib/modules-store";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// Who owns what: members only, read from the database.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || s.level === "guest") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  try { return NextResponse.json(await matrixRows(), { headers: NO_STORE }); }
  catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}

// Ticks from the profile: your own; officers and warrants also anyone's (?id in the body).
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || s.level === "guest") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { id?: string; modules?: unknown };
  const id = typeof b.id === "string" && b.id ? b.id : s.id;
  if (id !== s.id && !STAFF.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 403 });
  if (!/^\d{5,25}$/.test(id)) return NextResponse.json({ error: "bad-id" }, { status: 400 });
  const modules = cleanModules(b.modules);
  if (!modules) return NextResponse.json({ error: "bad-modules" }, { status: 400 });
  try {
    await saveModules(id, modules, id === s.id ? null : s.name);
    return NextResponse.json({ ok: true, modules }, { headers: NO_STORE });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
