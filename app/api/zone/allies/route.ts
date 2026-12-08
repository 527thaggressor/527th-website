import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// The allied groups for the pages that need their names (Crea evento, event page):
// name, short name, colour and referents (names only). Signed-in people only.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { allies } = await import("@/lib/allies-store");
  const list = (await allies()).map((a) => ({ role: a.role, name: a.name, short: a.short, color: a.color, generic: !!a.generic, referents: a.referents.map((id) => ({ id, name: a.names?.[id] ?? id })) }));
  return NextResponse.json({ list, me: { referent: list.filter((a) => a.referents.some((r) => r.id === s.id)).map((a) => a.role) } }, { headers: NO_STORE });
}
