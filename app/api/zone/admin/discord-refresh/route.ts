import { NextResponse, type NextRequest } from "next/server";
import { dbReady } from "@/lib/db";
import { panelSession } from "@/lib/admin-guard";
import { audit } from "@/lib/audit";
import { runSync } from "@/lib/sync";
import { ADMIN } from "@/lib/hangar";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Membri e accessi › "Aggiorna da Discord" (Tommy 11/12/2026): the sync every 10 minutes runs
// from GitHub Actions, which in practice starts it about every hour and a half. This copies the
// members and their roles now (and the Gulag, which reads the same roles).
// ?all=1, Integrazioni › "Aggiorna tutti i dati adesso": every source, officers only.
export async function POST(req: NextRequest) {
  const all = req.nextUrl.searchParams.get("all") === "1";
  const s = await panelSession(req, all ? "integrazioni" : "membri");
  if (!s || (all && !ADMIN.includes(s.level))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  if (all) try {
    const { results } = await runSync();
    const bad = results.filter((r) => !r.ok).map((r) => r.source);
    await audit(s, { section: "integrazioni", action: "sync-all", target: `${results.length - bad.length}/${results.length} fonti${bad.length ? ` · non riuscite: ${bad.join(", ")}` : ""}` });
    return NextResponse.json({ ok: true, done: results.length - bad.length, total: results.length, bad }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String((e as Error)?.message ?? e).slice(0, 200) }, { status: 502 });
  }
  try {
    const { results } = await runSync(["discord.members", "discord.gulag"]);
    const m = results.find((r) => r.source === "discord.members");
    await audit(s, { section: "membri", action: "discord-refresh", target: m?.ok ? `${m.rows} membri` : "non riuscito" });
    return NextResponse.json({ ok: !!m?.ok, members: m?.rows ?? 0, error: m?.ok ? undefined : m?.message, at: new Date().toISOString() }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String((e as Error)?.message ?? e).slice(0, 200) }, { status: 502 });
  }
}
