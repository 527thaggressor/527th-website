import { NextResponse, type NextRequest } from "next/server";
import { panelSession } from "@/lib/admin-guard";
import { isOfficer } from "@/lib/admin-rights";
import { dbReady } from "@/lib/db";
import { chartState, readPack, savePack } from "@/lib/chart-data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const NO_STORE = { "Cache-Control": "private, no-store" };

// Pannello admin › Integrazioni › Dati della mappa Intel: what is loaded, and a new file in its place. Officers only.
export async function GET(req: NextRequest) {
  const s = await panelSession(req, "integrazioni");
  if (!s || !isOfficer(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  return NextResponse.json(await chartState(), { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const s = await panelSession(req, "integrazioni");
  if (!s || !isOfficer(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const pack = readPack(new Uint8Array(await req.arrayBuffer()));
  if (!pack) return NextResponse.json({ error: "bad" }, { status: 400 });
  await savePack(pack);
  await (await import("@/lib/audit")).audit(s, { section: "integrazioni", action: "chart-data", after: `${Object.keys(pack).length} file` });
  return NextResponse.json(await chartState(), { headers: NO_STORE });
}
