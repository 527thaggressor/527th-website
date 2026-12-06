import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { personalToken } from "@/lib/ical-token";

export const dynamic = "force-dynamic";
const SITE = process.env.SITE_URL ?? "https://527th.it";

// The signed-in member's personal calendar link (Il mio profilo).
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  const secret = process.env.AUTH_SECRET;
  if (!s || !secret) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ path: `/calendario/${personalToken(s.id, secret)}.ics`, site: SITE }, { headers: { "Cache-Control": "private, no-store" } });
}
