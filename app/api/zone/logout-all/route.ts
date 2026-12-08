import { NextResponse, type NextRequest } from "next/server";
import { readSession, revokeAll, canRevoke } from "@/lib/revoke";

export const dynamic = "force-dynamic";

// Officers only: is the "sign everybody out" switch set up?
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (s?.level !== "officer") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json({ ready: canRevoke() });
}

// Officers only: sign out every member, the officer included (they sign in again with Discord).
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (s?.level !== "officer") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!canRevoke()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const ok = await revokeAll();
  if (ok) await (await import("@/lib/audit")).audit(s, { section: "sicurezza", action: "logout-all" });
  return NextResponse.json({ ok }, { status: ok ? 200 : 502 });
}
