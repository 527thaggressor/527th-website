import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { ADMIN } from "@/lib/hangar";
import { statusAll } from "@/lib/connectors";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
// Pannello admin > Integrazioni: every outside service, its variables and a live probe. Officers only.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ at: new Date().toISOString(), services: await statusAll() }, { headers: { "Cache-Control": "private, no-store" } });
}
