import { NextResponse, type NextRequest } from "next/server";
import { dbReady } from "@/lib/db";
import { panelSession } from "@/lib/admin-guard";
import { isSuper } from "@/lib/permissions";
import { MASK } from "@/lib/locations-core";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };
const list = (v: string | null) => (v ? v.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 30) : undefined);
const iso = (v: string | null) => (v && !isNaN(Date.parse(v)) ? new Date(v).toISOString() : undefined);

// Pannello admin > Registro (Tommy, 8/12/2026): officers and warrants read it, nobody writes it
// (the site does, lib/audit.ts). GET: the lines with the filters, ?format=xlsx downloads them;
// the requests waiting for an officer come with it. POST { id, approve }: an officer, not who
// asked, confirms or refuses a request (lib/admin-requests.ts).
export async function GET(req: NextRequest) {
  const s = await panelSession(req, "registro");
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const q = req.nextUrl.searchParams;
  const { listAudit, auditPeople } = await import("@/lib/audit");
  const xlsx = q.get("format") === "xlsx";
  const f = {
    by: list(q.get("by")), on: q.get("on") ?? undefined, from: iso(q.get("from")), to: iso(q.get("to")), section: list(q.get("section")), action: list(q.get("action")),
    outcome: list(q.get("outcome")), requests: q.get("requests") === "1", q: q.get("q")?.slice(0, 60) || undefined, before: q.get("before") ?? undefined, limit: xlsx ? 5000 : 150,
  };
  try {
    const got = await listAudit(f);
    const { more } = got;
    // Showcase viewers don't read where the members live (Tommy 14/12/2026).
    const rows = s.showcase !== undefined ? got.rows.map((r) => (r.action.startsWith("loc-") ? { ...r, before: r.before ? MASK : r.before, after: r.after ? MASK : r.after } : r)) : got.rows;
    if (xlsx) {
      const [{ xlsx: write }, { sectionLabel, actionLabel }] = await Promise.all([import("@/lib/xlsx-write"), import("@/lib/audit-labels")]);
      const lang = q.get("lang") === "en" ? "en" : "it";
      const out: Record<string, string> = lang === "en" ? { done: "done", pending: "waiting", approved: "confirmed", denied: "refused", running: "running" } : { done: "fatto", pending: "in attesa", approved: "confermato", denied: "rifiutato", running: "in corso" };
      const when = (d: string) => new Date(d).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { timeZone: "Europe/Rome", dateStyle: "short", timeStyle: "medium" });
      const head = lang === "en" ? ["When (Rome)", "Who", "Level", "Section", "Action", "On", "Before", "After", "Outcome", "Details"] : ["Quando (Roma)", "Chi", "Livello", "Sezione", "Azione", "Su chi / cosa", "Prima", "Dopo", "Esito", "Dettagli"];
      const body = rows.map((r) => [when(r.at), r.by, r.byLevel ?? "", sectionLabel(r.section, lang), actionLabel(r.action, lang), r.target ?? "", r.before ?? "", r.after ?? "", `${out[r.outcome] ?? r.outcome}${r.who ? ` (${r.who})` : ""}`, r.details ?? ""]);
      return new Response(Buffer.from(write([{ title: lang === "en" ? "Register" : "Registro", rows: [head, ...body], bold: 1 }])), { headers: { ...NO_STORE, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="527th-registro-${new Date().toISOString().slice(0, 10)}.xlsx"` } });
    }
    const { listAdminRequests } = await import("@/lib/admin-requests");
    const [people, requests] = await Promise.all([q.get("before") ? Promise.resolve(undefined) : auditPeople(), q.get("before") ? Promise.resolve(undefined) : listAdminRequests()]);
    return NextResponse.json({ rows, more, people, requests: requests?.filter((r) => r.state === "pending" || r.state === "running"), me: s.id, officer: s.level === "officer", superAdmin: isSuper(s.id) }, { headers: NO_STORE });
  } catch (e) {
    console.error("registro:", e);
    return NextResponse.json({ error: "source" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const s = await panelSession(req, "registro");
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { id?: unknown; approve?: unknown; cancel?: unknown };
  if (typeof b.id !== "string") return NextResponse.json({ error: "bad-id" }, { status: 400 });
  try {
    const { decideAdmin, cancelAdmin } = await import("@/lib/admin-requests");
    const d = b.cancel === true ? await cancelAdmin(b.id, s) : await decideAdmin(b.id, b.approve === true, s);
    if (d.ok) { try { const c = await import("next/cache"); c.revalidateTag("pilots"); c.revalidateTag("modules"); } catch { /* */ } }
    return d.ok ? NextResponse.json(d, { headers: NO_STORE }) : NextResponse.json(d, { status: d.error === "not-found" ? 404 : d.error === "forbidden" ? 403 : d.error === "failed" ? 502 : 409 });
  } catch { return NextResponse.json({ error: "source" }, { status: 502 }); }
}
