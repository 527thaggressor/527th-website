import { readSession } from "@/lib/revoke";
import { NextResponse, type NextRequest } from "next/server";
import { MATRIX } from "@/lib/module-matrix";

export const dynamic = "force-dynamic";
// Who owns what: members only.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || s.level === "guest") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(MATRIX, { headers: { "Cache-Control": "private, no-store" } });
}
