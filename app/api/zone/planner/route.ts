import { readSession } from "@/lib/revoke";
import { NextResponse, type NextRequest } from "next/server";
import { plannerFor } from "@/lib/planners";

export const dynamic = "force-dynamic";
// Imports a published plan (DKS kneeboard today, other planners later) for the event wizard: officers and warrants only.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !["officer", "warrant"].includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // ?ops=1: upcoming ops on the planners' boards, for "Collega op DKS".
  if (req.nextUrl.searchParams.get("ops")) {
    const { dksOps } = await import("@/lib/dks-ato");
    const ops = (await dksOps()).map((e) => ({ dksId: e.dksId, title: e.title, date: e.date }));
    return NextResponse.json(ops, { headers: { "Cache-Control": "private, no-store" } });
  }
  const hit = plannerFor(req.nextUrl.searchParams.get("link") ?? "");
  if (!hit) return NextResponse.json({ error: "bad-link" }, { status: 400 });
  const lang = req.nextUrl.searchParams.get("lang") === "en" ? "en" : "it";
  try {
    return NextResponse.json(await hit.planner.importDraft(hit.ref, lang), { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "not-found" }, { status: 404 });
  }
}
