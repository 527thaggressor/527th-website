import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { CHART_FILES, chartFile } from "@/lib/chart-data";

export const dynamic = "force-dynamic";

// Airways, waypoints and airspaces of a theatre (?f=pg/chart), only for who is signed in. The browser keeps them
// a day and opens them itself (lib/chart.ts): the server takes a Content-Encoding header away.
export async function GET(req: NextRequest) {
  if (!(await readSession(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const f = req.nextUrl.searchParams.get("f") ?? "";
  const gz = CHART_FILES.includes(f) ? await chartFile(f) : null;
  if (!gz) return NextResponse.json({ error: "not-found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new NextResponse(new Uint8Array(gz), { headers: { "Content-Type": "application/gzip", "Cache-Control": "private, max-age=86400" } });
}
