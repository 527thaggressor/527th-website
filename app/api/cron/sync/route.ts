import { NextResponse, type NextRequest } from "next/server";
import { cronAllowed } from "@/lib/cron-auth";
import { runSync } from "@/lib/sync";
import { dbReady } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// From GitHub Actions (.github/workflows/sync.yml): creates or updates the tables, then copies
// the services into the database. ?group=often (every 10 min), ?group=members (every 2 hours),
// nothing (once a day: every source); ?only=sheet,discord runs just those sources.
export async function POST(req: NextRequest) {
  if (!cronAllowed(req.headers.get("authorization"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "DATABASE_URL non impostata" }, { status: 503 });
  // ?group=often|members (lib/sync.ts SYNC_GROUPS); no group and no only = every source (the daily run).
  const group = req.nextUrl.searchParams.get("group") ?? "";
  const { SYNC_GROUPS } = await import("@/lib/sync");
  const asked = req.nextUrl.searchParams.get("only")?.split(",").filter(Boolean);
  const only = asked?.length ? asked : SYNC_GROUPS[group];
  try {
    const out = await runSync(only);
    return NextResponse.json(out, { status: out.results.every((r) => r.ok) ? 200 : 207 });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error)?.message ?? e) }, { status: 500 });
  }
}
