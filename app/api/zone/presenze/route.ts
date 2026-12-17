import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import { ADMIN, STAFF } from "@/lib/hangar";
import { PILOTS_TAG } from "@/lib/db/cached";
import { medalDef } from "@/lib/awards";
import { audit } from "@/lib/audit";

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
  const [master, pilots, news, log, names, backup, pending, checks] = await Promise.all([
    pm.masterInfo(), pm.readPm(), pm.unseenNews().catch(() => []), pm.readLog(), pm.tacNames().catch(() => []), backupInfo().catch(() => null), toConfirm().catch(() => []), pm.rankChecks().catch(() => []),
  ]);
  const ign = await pm.ignoredEvents().catch(() => ({} as Awaited<ReturnType<typeof pm.ignoredEvents>>));
  const ignored = Object.entries(ign).map(([id, x]) => ({ id, ...x })).sort((a, b) => b.date.localeCompare(a.date));
  return NextResponse.json({ master, pilots, news, log, names, pending, ignored, checks, canImport: ADMIN.includes(s.level),
    backup: { ready: backupReady(), url: backupUrl(), last: backup } }, { headers: NO_STORE });
}

/** Missions over in the last 90 days with a Tacview matched and no attendance confirmed. */
async function toConfirm() {
  const [{ listEvents }, it, { isOver }, pm, { inExcel }] = await Promise.all([import("@/lib/db/events"), import("@/lib/db/items"), import("@/lib/ops"), import("@/lib/db/presenze"), import("@/lib/attendance")]);
  // Missions before 15/9/2026 are already in the Excel sheet (Tommy 17/12): nothing to confirm.
  const evs = (await listEvents()).filter((e) => e.published && !e.event.cancelled && !inExcel(e.event.date) && e.event.op && e.event.op.kind !== "meeting" && isOver(e.event.date, e.event.op.hours) && Date.now() - Date.parse(e.event.date) < 90 * 864e5);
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
      await audit(s, { section: "presenze", action: "pm-import", target: "Presenze e medaglie", details: `${n} piloti importati dal foglio Google` });
      return done({ pilots: n, days: src.days });
    }
    if (b.act === "edit") {
      const key = clip(b.key, 64);
      const since = /^\d{4}-\d{2}-\d{2}$/.test(String(b.since ?? "")) ? String(b.since) : undefined;
      const manual = Array.isArray(b.manual) ? b.manual.filter((id: unknown) => typeof id === "string" && medalDef(id)).slice(0, 80) : undefined;
      const old = (await pm.readPm()).find((p) => p.key === key);
      // Medals given or taken by a warrant wait for an officer (Tommy, 8/12/2026); the rest goes at once.
      const medalsChange = !!manual && !!old && (manual.length !== old.manual.length || manual.some((m: string) => !old.manual.includes(m)));
      const askMedals = medalsChange && !ADMIN.includes(s.level);
      const att = { squadron: int(b.att?.squadron), jatf: int(b.att?.jatf), food: int(b.att?.food) };
      const rest = { att, since, grounded: typeof b.grounded === "boolean" ? b.grounded : undefined, name: clip(b.name, 100) || undefined, modex: typeof b.modex === "string" ? clip(b.modex, 16) : undefined, note: clip(b.note, 280) };
      const r = await pm.editPilot(key, { ...rest, manual: askMedals ? undefined : manual }, s.name);
      if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.error === "not-found" ? 404 : 400 });
      // A date set by hand settles "Date da controllare" and becomes the first one.
      if (since && old && since !== old.since) await pm.rankChecked(key, since).catch(() => {});
      if (old) {
        const cols = (["squadron", "jatf", "food"] as const).filter((c) => att[c] !== undefined && att[c] !== old.att[c]);
        const label = { squadron: "527th", jatf: "JATF", food: "Food" } as const;
        if (cols.length) await audit(s, { section: "presenze", action: "attendance", target: old.name, targetId: old.discordId ?? key,
          before: cols.map((c) => `${label[c]} ${old.att[c]}`).join(", "), after: cols.map((c) => `${label[c]} ${att[c]}`).join(", "), details: rest.note || null });
        const other: string[] = [];
        if (since && since !== old.since) other.push(`membro da ${old.since} → ${since}`);
        if (rest.grounded !== undefined && rest.grounded !== old.grounded) other.push(rest.grounded ? "messo a terra" : "tolto da terra");
        if (rest.name && rest.name !== old.name) other.push(`nome ${old.name} → ${rest.name}`);
        if (rest.modex !== undefined && rest.modex !== old.modex) other.push(`modex ${old.modex || "—"} → ${rest.modex || "—"}`);
        if (other.length) await audit(s, { section: "presenze", action: "pilot-edit", target: old.name, targetId: old.discordId ?? key, after: other.join(" · "), details: rest.note || null });
        const name = (id: string) => medalDef(id)?.name ?? id;
        const added = medalsChange ? manual!.filter((m: string) => !old.manual.includes(m)) : [], removed = medalsChange ? old.manual.filter((m) => !manual!.includes(m)) : [];
        const diff = [added.length ? `dare: ${added.map(name).join(", ")}` : "", removed.length ? `togliere: ${removed.map(name).join(", ")}` : ""].filter(Boolean).join(" · ");
        if (askMedals) {
          const { askAdmin } = await import("@/lib/admin-requests");
          await askAdmin(s, "presenze-medals", { summary: `medaglie di ${old.name}: ${diff}`, target: old.name, targetId: old.discordId ?? key, before: old.manual.map(name).join(", "), after: manual!.map(name).join(", "), payload: { key, manual } }, process.env.SITE_URL ?? req.nextUrl.origin);
          return done({ pending: "medals" });
        }
        if (medalsChange) await audit(s, { section: "presenze", action: "medals", target: old.name, targetId: old.discordId ?? key, before: removed.length ? `tolte: ${removed.map(name).join(", ")}` : null, after: added.length ? `date: ${added.map(name).join(", ")}` : null });
      }
      return done();
    }
    if (b.act === "ignore" || b.act === "unignore") {
      const id = clip(b.event, 64);
      const { listEvents } = await import("@/lib/db/events");
      const e = (await listEvents()).find((x) => x.id === id);
      const old = (await pm.ignoredEvents())[id];
      if (!e && !old) return NextResponse.json({ error: "not-found" }, { status: 404 });
      const ev = { id, title: e?.event.title ?? old!.title, date: e?.event.date ?? old!.date };
      // Ignoring a whole mission: a warrant asks, an officer confirms (Tommy, 8/12/2026). Taking it back is at once.
      if (b.act === "ignore" && !ADMIN.includes(s.level)) {
        const { askAdmin } = await import("@/lib/admin-requests");
        await askAdmin(s, "presenze-ignore", { summary: `ignorare la missione «${ev.title}» (${ev.date.slice(0, 10)}) nelle presenze`, target: ev.title, targetId: id, before: "da confermare", after: "ignorata", payload: ev }, process.env.SITE_URL ?? req.nextUrl.origin);
        return done({ pending: "ignore" });
      }
      await pm.ignoreEvent(ev, b.act === "ignore", s.name);
      await audit(s, { section: "presenze", action: b.act === "ignore" ? "event-ignore" : "event-unignore", target: ev.title, targetId: id, before: b.act === "ignore" ? "da confermare" : "ignorata", after: b.act === "ignore" ? "ignorata" : "da confermare" });
      return done();
    }
    if (b.act === "rank-ok") {
      const key = clip(b.key, 64);
      const old = (await pm.readPm()).find((p) => p.key === key);
      if (!old) return NextResponse.json({ error: "not-found" }, { status: 404 });
      await pm.rankChecked(key);
      await audit(s, { section: "presenze", action: "rank-ok", target: old.name, targetId: old.discordId ?? key, after: `membro da ${old.since || "—"} confermato` });
      return done();
    }
    if (b.act === "seen") { await pm.markSeen(); await audit(s, { section: "presenze", action: "pm-seen" }); return done(); }
    if (b.act === "forget") { const n = clip(b.name, 100); await pm.forgetName(n, s.name); await audit(s, { section: "presenze", action: "tacview-forget", target: n }); return done(); }
    if (b.act === "backup") {
      const { writeBackup } = await import("@/lib/sheets-backup");
      const n = await writeBackup();
      await audit(s, { section: "presenze", action: "pm-backup", details: `${n} piloti nel foglio di backup` });
      return done({ pilots: n });
    }
  } catch (e) {
    return NextResponse.json({ error: String((e as Error)?.message ?? e).slice(0, 300) }, { status: 502 });
  }
  return NextResponse.json({ error: "bad" }, { status: 400 });
}
