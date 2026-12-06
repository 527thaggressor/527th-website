import { readSession } from "@/lib/revoke";
import { NextResponse, type NextRequest } from "next/server";
import { dbReady } from "@/lib/db";
import { ADMIN } from "@/lib/hangar";
import { importMatrix, importFromDrive } from "@/lib/modules-store";

export const dynamic = "force-dynamic";
// One-time import of the old module table (a JSON list of { name, modex, has }),
// from Pannello admin > Moduli dei membri. Officers only.
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  // ?from=drive: recovery from the Excel file on Drive (&all=1 overwrites everyone).
  if (req.nextUrl.searchParams.get("from") === "drive") {
    try { return NextResponse.json({ ...(await importFromDrive(req.nextUrl.searchParams.get("all") === "1")), unmatched: [] }); }
    catch (e) { return NextResponse.json({ error: String((e as Error).message) }, { status: 502 }); }
  }
  const rows = await req.json().catch(() => null);
  if (!Array.isArray(rows) || rows.length > 500) return NextResponse.json({ error: "bad-file" }, { status: 400 });
  try { return NextResponse.json(await importMatrix(rows, s.name)); }
  catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
