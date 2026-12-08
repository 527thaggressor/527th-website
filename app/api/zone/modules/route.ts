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
    const other = id !== s.id;
    const before = other ? await (await import("@/lib/db/modules")).checksOf(id).catch(() => [] as string[]) : [];
    await saveModules(id, modules, other ? s.name : null);
    // Someone else's ticks, changed with admin powers: in the Registro.
    if (other) {
      const add = modules.filter((x) => !before.includes(x)), del = before.filter((x) => !modules.includes(x));
      const name = typeof (b as { name?: unknown }).name === "string" ? String((b as { name?: unknown }).name).slice(0, 100) : id;
      if (add.length || del.length) await (await import("@/lib/audit")).audit(s, { section: "moduli", action: "modules-edit", target: name, targetId: id,
        before: del.length ? `tolti: ${del.join(", ")}` : null, after: add.length ? `aggiunti: ${add.join(", ")}` : null });
    }
    return NextResponse.json({ ok: true, modules }, { headers: NO_STORE });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
