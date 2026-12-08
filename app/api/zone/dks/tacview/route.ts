import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// The original Tacview of a flown "Evento da DKS" (Tommy 8/12: DKS first, the site takes it by itself),
// passed through to the event page, which reads it into the statistics like an uploaded one.
// Members signed in; the file is streamed, never kept here.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const e = await (await import("@/lib/db/events")).getEvent(req.nextUrl.searchParams.get("event") ?? "");
  const t = e?.event.op?.dks?.tacview;
  if (!e?.published || !t) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const r = await fetch(t.url, { cache: "no-store", signal: AbortSignal.timeout(55_000) }).catch(() => null);
  if (!r?.ok || !r.body) return NextResponse.json({ error: "planner" }, { status: 502 });
  return new Response(r.body, { headers: {
    "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${t.name.replace(/[^\w.-]+/g, "_")}"`,
    ...(r.headers.get("content-length") ? { "Content-Length": r.headers.get("content-length")! } : {}), "Cache-Control": "private, no-store",
  } });
}
