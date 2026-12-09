import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

// Debriefs across the events (Tommy 8/12/2026).
// GET ?scope=mine: "I miei debrief" (missions flown, missions as editor).
// GET ?scope=all: Pannello admin › Debrief, officers and warrants only; &format=xlsx downloads it.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const q = req.nextUrl.searchParams;
  const [{ flightRows, flownBy, pilotView, editedBy, exportRows }, { isStaff }] = await Promise.all([import("@/lib/debrief-index"), import("@/lib/debrief")]);
  const rows = await flightRows();
  const staff = isStaff(s.level);
  if (q.get("scope") === "all") {
    if (!staff) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    if (q.get("format") === "xlsx") {
      const { xlsx } = await import("@/lib/xlsx-write");
      const ids = new Set((q.get("ids") ?? "").split(",").filter(Boolean));
      const pick = ids.size ? rows.filter((r) => ids.has(`${r.event}/${r.flight}`)) : rows;
      return new Response(Buffer.from(xlsx([{ title: "Debrief", rows: exportRows(pick, q.get("lang") ?? "it") }])), { headers: { ...NO_STORE, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="527th-debrief-${new Date().toISOString().slice(0, 10)}.xlsx"` } });
    }
    return NextResponse.json({ rows, editors: await names(rows.flatMap((r) => (r.editor ? [r.editor] : []))), drive: (await import("@/lib/drive-write")).driveWriteReady() }, { headers: NO_STORE });
  }
  const { db } = await import("@/lib/db");
  const k = await db();
  const confirmed = new Set((await k.selectFrom("att_log").select("event_id").distinct().where("event_id", "is not", null).execute()).map((r) => r.event_id ?? ""));
  const { copiesOf } = await import("@/lib/debrief-drive");
  const evs = [...new Set(rows.map((r) => r.event))];
  const copies = await copiesOf(evs);
  const summaries = Object.fromEntries(evs.map((e) => [e, copies[`summary@${e}`]?.doc?.url]));
  const edited = editedBy(rows, s.id, confirmed, staff ? summaries : {});
  const { canSection } = await import("@/lib/admin-rights");
  return NextResponse.json({ flown: flownBy(rows, s.id).map(pilotView), edited, staff, admin: canSection(s.level, "debrief") }, { headers: NO_STORE });
}

// Officers and warrants: "Sollecita" sends the debrief DM again to who was in the flight.
export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const { isStaff } = await import("@/lib/debrief");
  if (!isStaff(s.level)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as { act?: string; event?: string; flight?: string };
  if (b.act !== "nudge") return NextResponse.json({ error: "bad" }, { status: 400 });
  const { flightRows } = await import("@/lib/debrief-index");
  const r = (await flightRows()).find((x) => x.event === String(b.event) && x.flight === String(b.flight));
  if (!r || r.debrief) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const ev = await (await import("@/lib/db/events")).getEvent(r.event);
  if (!ev) return NextResponse.json({ error: "not-found" }, { status: 404 });
  await (await import("@/lib/notify")).notifyDebrief(r.pilots.map((p) => p.id), { ...ev.event, id: ev.id }, r.label, true);   // "Sollecita" from an admin: also to who switched debrief DMs off (Tommy 8/12)
  await (await import("@/lib/audit")).audit(s, { section: "debrief", action: "debrief-nudge", target: `${ev.event.title} · ${r.label}`, targetId: ev.id, details: r.pilots.map((p) => p.name).join(", ") });
  return NextResponse.json({ ok: true, sent: r.pilots.length }, { headers: NO_STORE });
}

async function names(ids: string[]): Promise<Record<string, string>> {
  const [{ guildMembers }, { parseNickname }] = await Promise.all([import("@/lib/discord"), import("@/lib/nickname")]);
  const { members } = await guildMembers().catch(() => ({ members: [] as import("@/lib/discord").Member[] }));
  return Object.fromEntries([...new Set(ids)].map((id) => { const m = members.find((x) => x.user.id === id); return [id, m ? parseNickname(m.nick || m.user.global_name || m.user.username).callsign : id]; }));
}
