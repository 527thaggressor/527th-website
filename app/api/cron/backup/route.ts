import { NextResponse, type NextRequest } from "next/server";
import { cronAllowed } from "@/lib/cron-auth";
import { dbReady } from "@/lib/db";
import { exportAll } from "@/lib/db/backup";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Daily from GitHub Actions (.github/workflows/backup.yml): the whole database as
// JSON, saved by the workflow as a private artifact. Restore: npm run db:restore -- file.json
export async function POST(req: NextRequest) {
  if (!cronAllowed(req.headers.get("authorization"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "DATABASE_URL non impostata" }, { status: 503 });
  try {
    return NextResponse.json(await exportAll(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error)?.message ?? e) }, { status: 500 });
  }
}
