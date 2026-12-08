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
  return NextResponse.json({ ...(await dksSession()), channels: await botChannels() }, { headers: NO_STORE });
}

const botChannels = async () => { try { return await (await import("@/lib/db/settings")).getSetting<string[]>("dks.channels", []); } catch { return []; } };

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !ADMIN.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { cookie?: unknown; renew?: unknown; channels?: unknown };
  try {
    // Channels where the DKS bot already announces the ops (set in the wing on DKS): our bot never posts there.
    if (typeof b.channels === "string") {
      const ids = [...new Set(b.channels.match(/\d{17,21}/g) ?? [])].slice(0, 20);
      await (await import("@/lib/db/settings")).setSetting("dks.channels", ids, s.name);
      await (await import("@/lib/audit")).audit(s, { section: "integrazioni", action: "dks-channels", after: ids.join(", ") });
      return NextResponse.json({ ...(await dksSession()), channels: ids }, { headers: NO_STORE });
    }
    if (typeof b.cookie === "string" && b.cookie.trim()) {
      if (b.cookie.length > 20_000) return NextResponse.json({ error: "too-big" }, { status: 413 });
      const m = await saveDksCookie(b.cookie, s.name);
      await (await import("@/lib/audit")).audit(s, { section: "integrazioni", action: "dks-session", after: m.ok ? "collegata" : "non valida" });
      if (m.ok) revalidatePath("/", "layout");   // the ATO ops show up at once
      return NextResponse.json({ ...m, channels: await botChannels() }, { status: m.ok ? 200 : 422, headers: NO_STORE });
    }
    if (b.renew === true) return NextResponse.json({ ...((await renewDks(true)) ?? (await dksSession())), channels: await botChannels() }, { headers: NO_STORE });
    return NextResponse.json({ error: "bad" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 503 });
  }
}
