import { NextResponse, type NextRequest } from "next/server";
import { panelSession } from "@/lib/admin-guard";
import { statusAll } from "@/lib/connectors";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
// Pannello admin > Integrazioni: every outside service, its variables and a live probe.
// Officers and warrants (8/12/2026); warrants only check and report a fault, changes stay with the officers.
export async function GET(req: NextRequest) {
  const s = await panelSession(req, "integrazioni");
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ at: new Date().toISOString(), services: await statusAll() }, { headers: { "Cache-Control": "private, no-store" } });
}

// { report: <service id>, note? }: "Segnala agli officer" on a service that isn't working.
export async function POST(req: NextRequest) {
  const s = await panelSession(req, "integrazioni");
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { report?: unknown; note?: unknown };
  const svc = (await statusAll()).find((x) => x.id === b.report);
  if (!svc) return NextResponse.json({ error: "bad" }, { status: 400 });
  const note = typeof b.note === "string" ? b.note.replace(/[\x00-\x1f]/g, " ").trim().slice(0, 300) : "";
  const state = !svc.configured ? "da collegare" : svc.health?.ok ? "attivo" : `non risponde${svc.health?.detail ? ` (${svc.health.detail})` : ""}`;
  const { toOfficers } = await import("@/lib/role-requests");
  const site = process.env.SITE_URL ?? req.nextUrl.origin;
  const sent = await toOfficers({
    content: `⚠️ **${s.name}** segnala un problema con **${svc.label}**: ${state}.${note ? `\n> ${note}` : ""}`,
    components: [{ type: 1, components: [{ type: 2, style: 5, label: "Apri le integrazioni", url: `${site}/it/zona/admin#integrazioni` }] }],
  });
  await (await import("@/lib/audit")).audit(s, { section: "integrazioni", action: "fault-report", target: svc.label, targetId: svc.id, after: state, details: note || null });
  return NextResponse.json({ ok: true, sent }, { headers: { "Cache-Control": "private, no-store" } });
}
