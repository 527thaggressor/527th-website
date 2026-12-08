// "Modalità testing" (Tommy 8/12/2026), from Pannello admin › Testing: on = the test events
// count and demo statistics fill every page (to present the site); off = only the real missions.
// Only who can see Testing (LAB_USERS) switches it; it changes the site for everyone.
import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { readSession } from "@/lib/revoke";
import { canLab } from "@/lib/lab/access";
import { dbReady } from "@/lib/db";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !canLab(s.id)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  return NextResponse.json(await (await import("@/lib/db/flight-stats")).readTestMode(), { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !canLab(s.id)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { on?: boolean };
  const t = { on: !!b.on, by: s.name, at: new Date().toISOString() };
  await (await import("@/lib/db/flight-stats")).writeTestMode(t);
  revalidatePath("/", "layout");
  return NextResponse.json(t, { headers: NO_STORE });
}
