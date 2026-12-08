import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";

export const dynamic = "force-dynamic";
// Discord DMs a member wants (Il mio profilo > Notifiche Discord): one switch per kind.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  return NextResponse.json(await (await import("@/lib/db/items")).myPrefs(s.id), { headers: { "Cache-Control": "private, no-store" } });
}
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const m = await import("@/lib/db/items");
  const p = Object.fromEntries(Object.keys(m.DEFAULT_PREFS).map((k) => [k, b[k] !== false])) as unknown as import("@/lib/db/items").Prefs;
  if (b.lang === "it" || b.lang === "en") p.lang = b.lang;   // language of the DMs (Tommy 8/12/2026)
  await m.setPrefs(s.id, p);
  return NextResponse.json(p);
}
