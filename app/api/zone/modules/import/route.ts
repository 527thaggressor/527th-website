import { readSession } from "@/lib/revoke";
import { NextResponse, type NextRequest } from "next/server";
import { dbReady } from "@/lib/db";
import { canSection } from "@/lib/admin-rights";

export const dynamic = "force-dynamic";
// Recovery of the members' modules from Pannello admin > Moduli dei membri: from the Excel on
// Drive (?from=drive, &all=1 overwrites everyone) or a JSON list of { name, modex, has }.
// It overwrites what the pilots ticked, so it never runs at once (Tommy, 8/12/2026): whoever
// presses it, officer or warrant, sends a request that another officer confirms
// (lib/admin-requests.ts), with a check that it is still a good idea.
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !canSection(s.level, "moduli")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const site = process.env.SITE_URL ?? req.nextUrl.origin;
  const { askAdmin } = await import("@/lib/admin-requests");
  try {
    if (req.nextUrl.searchParams.get("from") === "drive") {
      const all = req.nextUrl.searchParams.get("all") === "1";
      const r = await askAdmin(s, "modules-import", { summary: all ? "recuperare i moduli di TUTTI i piloti dall'Excel del Drive, sovrascrivendo le spunte" : "recuperare dall'Excel del Drive i moduli dei piloti che non hanno spunte", target: "Moduli dei membri", payload: { from: "drive", all } }, site);
      return NextResponse.json({ ok: true, pending: true, id: r.id, sent: r.sent });
    }
    const rows = await req.json().catch(() => null);
    if (!Array.isArray(rows) || rows.length > 500) return NextResponse.json({ error: "bad-file" }, { status: 400 });
    const r = await askAdmin(s, "modules-import", { summary: `importare i moduli da un file JSON (${rows.length} piloti), sovrascrivendo le spunte`, target: "Moduli dei membri", payload: { from: "json", rows } }, site);
    return NextResponse.json({ ok: true, pending: true, id: r.id, sent: r.sent });
  } catch (e) { return NextResponse.json({ error: String((e as Error).message).slice(0, 200) }, { status: 502 }); }
}
