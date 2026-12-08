import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { ftpReady } from "@/lib/ftp";
import { dbReady } from "@/lib/db";
import { STAFF } from "@/lib/hangar";
import { SECTIONS } from "@/lib/module-matrix";
import { profiles, saveProfile, cleanMotto, cleanTop } from "@/lib/profiles";

export const dynamic = "force-dynamic";
// Own profile choices (motto, 3 favourite modules). Officers and warrants can also
// change another member's motto (?id=<discord id>), Tommy 1/12/2026.
const KNOWN = SECTIONS.filter((s) => s.id !== "map" && s.id !== "addon").flatMap((s) => s.cols);

export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || s.level === "guest") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady() && !ftpReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const id = req.nextUrl.searchParams.get("id") ?? s.id;
  if (id !== s.id && !STAFF.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 403 });
  return NextResponse.json((await profiles())[id] ?? {}, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || s.level === "guest") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady() && !ftpReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { id?: string; motto?: unknown; top?: unknown };
  const id = b.id ?? s.id, other = id !== s.id;
  if (other && !STAFF.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 403 });
  const motto = cleanMotto(b.motto), top = other ? undefined : cleanTop(b.top, KNOWN);
  try {
    const before = other ? ((await profiles())[id]?.motto ?? null) : null;
    const p = await saveProfile(id, { ...(motto !== undefined ? { motto } : {}), ...(top !== undefined ? { top } : {}), by: other ? s.name : undefined });
    if (other && motto !== undefined && (motto ?? null) !== before) await (await import("@/lib/audit")).audit(s, { section: "profili", action: "motto", target: await (await import("@/lib/audit")).nameFor(id), targetId: id, before, after: motto });
    return NextResponse.json(p);
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
