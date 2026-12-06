import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { canLab } from "@/lib/lab/access";
import html from "@/lib/lab/mappa-intel-html";

export const dynamic = "force-dynamic";
// Pannello admin > Laboratorio: la mappa Intel di prova, solo per LAB_USERS (per gli altri non esiste).
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !canLab(s.id)) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
}
