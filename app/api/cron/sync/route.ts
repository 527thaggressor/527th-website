import { NextResponse, type NextRequest } from "next/server";
import { cronAllowed } from "@/lib/cron-auth";
import { runSync } from "@/lib/sync";
import { dbReady } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Every 10 minutes from GitHub Actions (.github/workflows/sync.yml): creates or
// updates the tables, then copies the sheet and the other services into the database.
// ?only=sheet,discord runs just those sources.
export async function POST(req: NextRequest) {
  if (!cronAllowed(req.headers.get("authorization"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "DATABASE_URL non impostata" }, { status: 503 });
  const only = req.nextUrl.searchParams.get("only")?.split(",").filter(Boolean);
  try {
    const out = await runSync(only);
    return NextResponse.json(out, { status: out.results.every((r) => r.ok) ? 200 : 207 });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error)?.message ?? e) }, { status: 500 });
  }
}
