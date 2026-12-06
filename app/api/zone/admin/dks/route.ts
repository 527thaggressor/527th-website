import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { readSession } from "@/lib/revoke";
import { ADMIN } from "@/lib/hangar";
import { dksSession, saveDksCookie, renewDks } from "@/lib/dks-session";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// Pannello admin > Integrazioni > DKS: state of the squadron account's session,
// paste a new cookie, renew now. Officers only; the cookie never comes back out.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(await dksSession(), { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { cookie?: unknown; renew?: unknown };
  try {
    if (typeof b.cookie === "string" && b.cookie.trim()) {
      if (b.cookie.length > 20_000) return NextResponse.json({ error: "too-big" }, { status: 413 });
      const m = await saveDksCookie(b.cookie, s.name);
      if (m.ok) revalidatePath("/", "layout");   // the ATO ops show up at once
      return NextResponse.json(m, { status: m.ok ? 200 : 422, headers: NO_STORE });
    }
    if (b.renew === true) return NextResponse.json((await renewDks(true)) ?? (await dksSession()), { headers: NO_STORE });
    return NextResponse.json({ error: "bad" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 503 });
  }
}
