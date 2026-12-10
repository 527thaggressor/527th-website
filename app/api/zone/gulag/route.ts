import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";

export const dynamic = "force-dynamic";

// The Gulag (lib/gulag.ts): GET my own sentence, { since, until } or null, for the
// Ops desk banner and the card in the corner. Only the detainee asks for it.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json(null, { headers: { "Cache-Control": "private, no-store" } });
  const g = (await (await import("@/lib/gulag")).gulag())[s.id] ?? null;
  return NextResponse.json(g && Date.parse(g.until) > Date.now() ? g : null, { headers: { "Cache-Control": "private, no-store" } });
}
