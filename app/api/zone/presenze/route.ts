import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { ADMIN, STAFF } from "@/lib/hangar";
import { PILOTS_TAG } from "@/lib/db/cached";
import { medalDef } from "@/lib/awards";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\x00-\x1f]/g, " ").trim().slice(0, n) : "");
const int = (v: unknown) => (v === undefined || v === null || v === "" ? undefined : Math.max(0, Math.min(999, Math.floor(Number(v) || 0))));

// Pannello admin > Presenze e medaglie (Tommy, 7/12/2026): officers and warrants.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !STAFF.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const q = req.nextUrl.searchParams;
  const pm = await import("@/lib/db/presenze");
  if (q.get("pilot")) return NextResponse.json(await pm.history(q.get("pilot")!), { headers: NO_STORE });
  if (q.get("xlsx") === "1") {
    const [{ readPilots }, { sheetRows }, { xlsx }] = await Promise.all([import("@/lib/db/pilots"), import("@/lib/attendance"), import("@/lib/xlsx-write")]);
    const stamp = new Date().toLocaleString("it-IT", { timeZone: "Europe/Rome" });
    const log = await pm.readLog(1000);
    const body = xlsx([
      { title: "Presenze", rows: sheetRows(await readPilots(), stamp), bold: 2 },
      { title: "Registro", rows: [["Quando", "Chi", "Cosa", "Dettagli"], ...log.map((l) => [l.at, l.who, l.text, l.det.join(" · ")])] },
    ]);
    return new NextResponse(Buffer.from(body), { headers: { ...NO_STORE, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="527th-presenze-medaglie-${new Date().toISOString().slice(0, 10)}.xlsx"` } });
  }
  const { backupReady, backupUrl, backupInfo } = await import("@/lib/sheets-backup");
  const [master, pilots, news, log, names, backup, pending] = await Promise.all([
    pm.masterInfo(), pm.readPm(), pm.unseenNews().catch(() => []), pm.readLog(), pm.tacNames().catch(() => []), backupInfo().catch(() => null), toConfirm().catch(() => []),
  ]);
  const ign = await pm.ignoredEvents().catch(() => ({} as Awaited<ReturnType<typeof pm.ignoredEvents>>));
  const ignored = Object.entries(ign).map(([id, x]) => ({ id, ...x })).sort((a, b) => b.date.localeCompare(a.date));
  return NextResponse.json({ master, pilots, news, log, names, pending, ignored, canImport: ADMIN.includes(s.level),
    backup: { ready: backupReady(), url: backupUrl(), last: backup } }, { headers: NO_STORE });
}

/** Missions over in the last 90 days with a Tacview matched and no attendance confirmed. */
async function toConfirm() {
  const [{ listEvents }, it, { isOver }, pm] = await Promise.all([import("@/lib/db/events"), import("@/lib/db/items"), import("@/lib/ops"), import("@/lib/db/presenze")]);
  const evs = (await listEvents()).filter((e) => e.published && !e.event.cancelled && e.event.op && e.event.op.kind !== "meeting" && isOver(e.event.date, e.event.op.hours) && Date.now() - Date.parse(e.event.date) < 90 * 864e5);
  const ign = await pm.ignoredEvents().catch(() => ({} as Record<string, unknown>));
  const tac = await it.itemsOf(evs.map((e) => e.id), ["tacmap"]);
  const out: { id: string; title: string; date: string; pilots: number }[] = [];
  for (const e of evs) {
    const t = tac.find((x) => x.event === e.id);
    if (!t || ign[e.id] || (await pm.confirmedOf(e.id))) continue;
    out.push({ id: e.id, title: e.event.title, date: e.event.date, pilots: ((t.data as { pilots?: unknown[] }).pilots ?? []).length });
  }
  return out;
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s || !STAFF.includes(s.level)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as Record<string, any>;
  const pm = await import("@/lib/db/presenze");
  const done = (extra: object = {}) => { try { revalidateTag(PILOTS_TAG); } catch { /* */ } return NextResponse.json({ ok: true, ...extra }, { headers: NO_STORE }); };
  try {
    if (b.act === "import") {
      // Moving the reference to the database is an officer's call.
      if (!ADMIN.includes(s.level)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
      const { readSourceSheet } = await import("@/lib/sheet-import");
      const src = await readSourceSheet();
      const n = await pm.importPilots(src.pilots, s.name, src.days ? "foglio Google Presenze" : "foglio Google Presenze (solo mese e anno)");
      return done({ pilots: n, days: src.days });
    }
    if (b.act === "edit") {
      const key = clip(b.key, 64);
      const since = /^\d{4}-\d{2}-\d{2}$/.test(String(b.since ?? "")) ? String(b.since) : undefined;
      const manual = Array.isArray(b.manual) ? b.manual.filter((id: unknown) => typeof id === "string" && medalDef(id)).slice(0, 80) : undefined;
      const r = await pm.editPilot(key, { att: { squadron: int(b.att?.squadron), jatf: int(b.att?.jatf), food: int(b.att?.food) }, since, manual,
        grounded: typeof b.grounded === "boolean" ? b.grounded : undefined, name: clip(b.name, 100) || undefined, modex: typeof b.modex === "string" ? clip(b.modex, 16) : undefined, note: clip(b.note, 280) }, s.name);
      if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.error === "not-found" ? 404 : 400 });
      return done();
    }
    if (b.act === "ignore" || b.act === "unignore") {
      const id = clip(b.event, 64);
      const { listEvents } = await import("@/lib/db/events");
      const e = (await listEvents()).find((x) => x.id === id);
      const old = (await pm.ignoredEvents())[id];
      if (!e && !old) return NextResponse.json({ error: "not-found" }, { status: 404 });
      await pm.ignoreEvent({ id, title: e?.event.title ?? old!.title, date: e?.event.date ?? old!.date }, b.act === "ignore", s.name);
      return done();
    }
    if (b.act === "seen") { await pm.markSeen(); return done(); }
    if (b.act === "forget") { await pm.forgetName(clip(b.name, 100), s.name); return done(); }
    if (b.act === "backup") {
      const { writeBackup } = await import("@/lib/sheets-backup");
      return done({ pilots: await writeBackup() });
    }
  } catch (e) {
    return NextResponse.json({ error: String((e as Error)?.message ?? e).slice(0, 300) }, { status: 502 });
  }
  return NextResponse.json({ error: "bad" }, { status: 400 });
}
