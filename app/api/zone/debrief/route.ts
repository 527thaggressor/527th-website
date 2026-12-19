import { NextResponse, after, type NextRequest } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import type { Debrief, Feedback, BravoZulu, Intel, Post, TacMap, Outcome } from "@/lib/debrief";
import { tacIds, AI as AI_ID } from "@/lib/debrief";
import { seatOf } from "@/lib/crew";
import type { EvFile } from "@/lib/ops";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\x00-\x08\x0b-\x1f]/g, "").trim().slice(0, n) : "");
const num = (v: unknown, max = 999) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
const files = (v: unknown): EvFile[] => (Array.isArray(v) ? v : []).slice(0, 30).flatMap((f: Record<string, unknown>) =>
  typeof f?.path === "string" && typeof f?.name === "string" && !/(^|\/)\.\.(\/|$)/.test(f.path) ? [{ id: clip(f.id, 20) || Math.random().toString(36).slice(2, 9), name: clip(f.name, 200), path: clip(f.path, 400), size: Number(f.size) || undefined, vis: "all" as const, src: "ftp" as const, folder: (["debrief", "post", "intel"].includes(String(f.folder)) ? f.folder : "post") as EvFile["folder"] }] : []);

async function load(id: string) {
  const ev = await (await import("@/lib/db/events")).getEvent(id).catch(() => null);
  return ev?.published && ev.event.op ? ev : null;
}

// After the mission: GET ?event= everything the viewer may see; GET ?pending=1 the debriefs I still owe.
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const q = req.nextUrl.searchParams;
  const it = await import("@/lib/db/items");
  const { isStaff, bzView, pendingFor } = await import("@/lib/debrief");
  const { isOver } = await import("@/lib/ops");
  if (q.get("pending") === "1") {
    // Events over in the last 60 days where I flew.
    const { listEvents } = await import("@/lib/db/events");
    const { readSignups } = await import("@/lib/db/signups");
    const evs = (await listEvents()).filter((e) => e.published && !e.event.cancelled && e.event.op?.debrief && isOver(e.event.date, e.event.op.hours) && Date.now() - Date.parse(e.event.date) < 60 * 864e5);
    const out: { event: string; title: string; flight: string }[] = [];
    for (const e of evs) {
      const rows = (await readSignups(e.id)).rows;
      if (!rows.some((r) => r.id === s.id && r.flight)) continue;
      const done = (await it.items(e.id, ["debrief"])).map((d) => d.ref ?? "");
      for (const f of pendingFor(e.event.op!, rows, done, s.id)) out.push({ event: e.id, title: e.event.title, flight: f });
    }
    return NextResponse.json(out, { headers: NO_STORE });
  }
  const ev = await load(q.get("event") ?? "");
  if (!ev) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const op = ev.event.op!;
  const all = await it.items(ev.id, ["debrief", "feedback", "bz", "intel", "post", "tacmap", "drive"]);
  const editor = op.editor === s.id || isStaff(s.level);
  const of = <D,>(k: string) => all.filter((i) => i.kind === k).map((i) => ({ id: i.id, owner: i.owner, at: i.at, ...(i.data as D) }));
  return NextResponse.json({
    editor,
    debriefs: of<Debrief>("debrief"),
    feedback: editor ? of<Feedback>("feedback") : [],
    bz: of<BravoZulu>("bz").flatMap((b) => { const v = bzView(b, s, op.editor); return v ? [{ ...v, owner: v.byName ? b.owner : undefined }] : []; }),
    // PvP before the end: both sides only for the editor and "Vede tutto" (Tommy 7/12).
    intel: op.coals.length < 2 || isOver(ev.event.date, op.hours) || (await (await import("@/lib/see-all")).viewer(op, s)).all ? of<Intel>("intel") : [],
    post: (of<Post>("post")[0] ?? { files: [], links: [] }) as Post,
    tacmap: (of<TacMap>("tacmap")[0] ?? null) as TacMap | null,
    test: !!ev.meta.test,
    // The Drive copies, only for the editor and the admins (for the others Drive is just the archive).
    ...(editor ? { drive: Object.fromEntries(all.filter((i) => i.kind === "drive").map((i) => [i.ref ?? "", i.data])), driveOn: (await import("@/lib/drive-write")).driveWriteReady() } : {}),
    // The squadron's names go to everyone: without them whoever is not the editor or an officer saw the Discord ids
    // in the mission statistics instead of the callsigns (Angel, 16/12).
    ...(editor ? await attendanceInfo(ev.id, op.kind, ev.event.date) : { squad: await squadList() }),
  }, { headers: NO_STORE });
}

// The squadron from Discord: id, callsign, modex and level of every member with a site level.
async function squadList() {
  const [{ guildMembers, fromRoles }, { parseNickname }] = await Promise.all([import("@/lib/discord"), import("@/lib/nickname")]);
  const { members } = await guildMembers().catch(() => ({ members: [] as never[] }));
  return members.flatMap((m) => { const lvl = fromRoles(m.roles).level; if (!lvl) return []; const n = parseNickname(m.nick || m.user.global_name || m.user.username); return [{ id: m.user.id, name: n.callsign, modex: n.modex && n.modex !== "CDT" ? n.modex : null, lvl }]; }).sort((a, b) => a.name.localeCompare(b.name));
}

// For the editor: the names saved in the database, the squadron to pick from, the attendance state.
async function attendanceInfo(id: string, kind: string, date: string) {
  const [pm, { defaultCol, inExcel }] = await Promise.all([import("@/lib/db/presenze"), import("@/lib/attendance")]);
  const [master, confirmed, names, squad] = await Promise.all([pm.masterInfo().catch(() => null), pm.confirmedOf(id).catch(() => null), pm.tacNames().catch(() => []), squadList()]);
  return { att: { master: !!master, confirmed, col: confirmed?.col ?? defaultCol(kind), excel: inExcel(date) }, tacnames: names.map((n) => ({ name: n.name, id: n.id, ignored: n.ignored })), squad };
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as Record<string, any>;
  const ev = await load(clip(b.event, 64));
  if (!ev) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const op = ev.event.op!;
  const it = await import("@/lib/db/items");
  const { isStaff } = await import("@/lib/debrief");
  const { isOver, flightName } = await import("@/lib/ops");
  const editor = op.editor === s.id || isStaff(s.level);
  const done = () => { revalidatePath(`/it/operazioni/${ev.id}`); revalidatePath(`/en/operazioni/${ev.id}`); return NextResponse.json({ ok: true }, { headers: NO_STORE }); };
  if (!isOver(ev.event.date, op.hours) && b.act !== "intel") return NextResponse.json({ error: "not-over" }, { status: 409 });
  // Registro (Tommy, 8/12/2026): what an officer or warrant does on someone else's mission, with admin powers.
  const asAdmin = isStaff(s.level) && op.editor !== s.id;
  const log = async (action: string, e: { target?: string; before?: unknown; after?: unknown; details?: string } = {}) => { await (await import("@/lib/audit")).audit(s, { section: "debrief", action, targetId: ev.id, ...e, target: `${ev.event.title}${e.target ? ` · ${e.target}` : ""}` }); };

  if (b.act === "debrief") {
    // Anyone with a seat in that flight; one debrief per flight (the first one counts, the others can't overwrite it).
    const flight = clip(b.flight, 64);
    const { readOpState } = await import("@/lib/db/op");
    const st = await readOpState(ev.id);
    const tm = (await it.items<TacMap>(ev.id, ["tacmap"]))[0]?.data;
    const inFlight = st.rows.some((r) => r.id === s.id && r.flight === flight);
    if (!inFlight && !isStaff(s.level)) return NextResponse.json({ error: "not-in-flight" }, { status: 403 });
    if ((await it.items(ev.id, ["debrief"])).some((d) => d.ref === flight)) return NextResponse.json({ error: "done" }, { status: 409 });
    const f = op.fixed.find((x) => x.id === flight) ?? st.flights.find((x) => x.key === flight);
    if (!f) return NextResponse.json({ error: "bad" }, { status: 400 });
    const d = b.data ?? {};
    const recon = clip(d.recon, 6000);
    const vote = Math.floor(Number(b.feedback?.vote));
    const comment = clip(b.feedback?.comment, 2000);
    if (!recon) return NextResponse.json({ error: "recon" }, { status: 400 });
    if (!(vote >= 1 && vote <= 10)) return NextResponse.json({ error: "vote" }, { status: 400 });
    if (vote <= 7 && !comment) return NextResponse.json({ error: "comment" }, { status: 400 });   // asked only now: the form never says it in advance
    const label = flightName(f);
    // Mission type: the event's, unless the pilot picked another one; a dynamic flight without one must say it (Tommy 8/12).
    const task = clip(d.task, 40) || f.task || "";
    if (!task) return NextResponse.json({ error: "task" }, { status: 400 });
    const deb: Debrief = {
      flight, label, aircraft: f.aircraft, task, taskOrig: f.task && task !== f.task ? f.task : undefined, outcome: (["success", "partial", "fail"].includes(d.outcome) ? d.outcome : "partial") as Outcome, outcomeNote: clip(d.outcomeNote, 1000) || undefined,
      stats: { aa: num(d.stats?.aa), ag: num(d.stats?.ag), losses: num(d.stats?.losses), ejections: num(d.stats?.ejections) }, recon,
      points: (Array.isArray(d.points) ? d.points : []).slice(0, 12).map((p: Record<string, unknown>) => ({ effect: clip(p.effect, 500), cause: clip(p.cause, 500), fix: clip(p.fix, 500) })).filter((p: { effect: string }) => p.effect),
      files: files(d.files), byName: s.name,
    };
    const saved = await it.addItem(ev.id, "debrief", s.id, deb, flight);
    if (!inFlight) await log("debrief-write", { target: label, details: "scritto da un admin che non era nel volo" });
    await it.addItem(ev.id, "feedback", s.id, { flight, label, vote, comment: comment || undefined, byName: s.name } satisfies Feedback, flight);
    const people = new Set([...st.rows.map((r) => r.id), ...(tm ? [...tacIds(tm), ...(tm.manual ?? [])] : [])]);
    for (const z of (Array.isArray(b.bz) ? b.bz : []).slice(0, 20)) {
      const to = clip(z.to, 32);
      if (!to || to === s.id || !people.has(to)) continue;
      await it.addItem(ev.id, "bz", s.id, { to, toName: clip(z.toName, 60), kind: z.kind === "neg" ? "neg" : "pos", reason: clip(z.reason, 300) || undefined, byName: s.name, flight } satisfies BravoZulu, to);
    }
    for (const x of (Array.isArray(b.intel) ? b.intel : []).slice(0, 30)) await saveIntel(x, "debrief");
    // The archive copy on Drive (lib/debrief-drive.ts); if Drive is down the sync tries again.
    after(async () => { try { await (await import("@/lib/debrief-drive")).archiveDebrief(ev.id, saved.id); } catch { /* sync retries */ } });
    if (op.editor) after(async () => { try { await (await import("@/lib/notify")).notifyFeedback(op.editor!, { ...ev.event, id: ev.id }, label, vote, comment); } catch { /* bot down */ } });
    return done();
  }
  if (b.act === "delete-debrief") {
    // The author, the event editor or an admin. The flight's vote to the editor and the Bravo Zulu given in that
    // debrief go with it, so the flight can be debriefed again from scratch; the Intel stays (it belongs to the campaign).
    const d = (await it.items(ev.id, ["debrief"])).find((x) => x.id === clip(b.id, 64));
    if (!d) return NextResponse.json({ error: "not-found" }, { status: 404 });
    if (d.owner !== s.id && !editor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    await it.deleteItem(d.id);
    after(async () => { try { await (await import("@/lib/debrief-drive")).trashDebriefDoc(ev.id, d.id); } catch { /* */ } });
    if (d.owner && d.ref) {
      await it.deleteItems(ev.id, ["feedback"], d.owner, d.ref);
      for (const z of await it.items<BravoZulu>(ev.id, ["bz"])) if (z.owner === d.owner && z.data.flight === d.ref) await it.deleteItem(z.id);
    }
    const owner = d.owner, label = (d.data as Debrief).label;
    if (d.owner !== s.id) await log("debrief-delete", { target: label, details: `scritto da ${(d.data as Debrief).byName ?? "?"}` });
    if (owner && owner !== s.id) after(async () => { try { await (await import("@/lib/notify")).notifyDebriefDeleted(owner, { ...ev.event, id: ev.id }, label, s.name); } catch { /* bot down */ } });
    return done();
  }
  if (b.act === "edit-debrief") {
    // Officers and warrants correct any debrief (Tommy 8/12): the text, never who wrote it. The Drive copy is rewritten.
    if (!isStaff(s.level)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const d = (await it.items<Debrief>(ev.id, ["debrief"])).find((x) => x.id === clip(b.id, 64));
    if (!d) return NextResponse.json({ error: "not-found" }, { status: 404 });
    const x = b.data ?? {};
    const recon = clip(x.recon, 6000) || d.data.recon;
    const next: Debrief = { ...d.data, task: clip(x.task, 40) || d.data.task, outcome: (["success", "partial", "fail"].includes(x.outcome) ? x.outcome : d.data.outcome) as Outcome, outcomeNote: clip(x.outcomeNote, 1000) || undefined,
      stats: { ...d.data.stats, aa: num(x.stats?.aa ?? d.data.stats.aa), ag: num(x.stats?.ag ?? d.data.stats.ag), losses: num(x.stats?.losses ?? d.data.stats.losses), ejections: num(x.stats?.ejections ?? d.data.stats.ejections) }, recon,
      points: Array.isArray(x.points) ? x.points.slice(0, 12).map((p: Record<string, unknown>) => ({ effect: clip(p.effect, 500), cause: clip(p.cause, 500), fix: clip(p.fix, 500) })).filter((p: { effect: string }) => p.effect) : d.data.points,
      edits: [...(d.data.edits ?? []), { by: s.name, at: new Date().toISOString() }].slice(-20) };
    await it.updateItem(d.id, next);
    after(async () => { try { await (await import("@/lib/debrief-drive")).archiveDebrief(ev.id, d.id); } catch { /* sync retries */ } });
    const what = (["task", "outcome", "outcomeNote", "recon"] as const).filter((k) => JSON.stringify(next[k] ?? null) !== JSON.stringify(d.data[k] ?? null));
    if (JSON.stringify(next.stats) !== JSON.stringify(d.data.stats)) what.push("stats" as never);
    if (JSON.stringify(next.points) !== JSON.stringify(d.data.points)) what.push("points" as never);
    const it2: Record<string, string> = { task: "tipo di missione", outcome: "esito", outcomeNote: "nota sull'esito", recon: "racconto", stats: "numeri", points: "punti da migliorare" };
    await log("debrief-edit", { target: d.data.label, after: what.map((k) => it2[k]).join(", ") || "nessun cambio", details: `scritto da ${d.data.byName ?? "?"}` });
    return done();
  }
  if (!editor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (b.act === "drive") {
    // Editor and admins: write again every document of the event and the summary (button "Risalva tutto su Drive").
    const dd = await import("@/lib/debrief-drive");
    const { driveWriteReady } = await import("@/lib/drive-write");
    if (!driveWriteReady()) return NextResponse.json({ error: "drive-off" }, { status: 503 });
    let bad = 0;
    if (b.all) for (const d of await it.items(ev.id, ["debrief"])) { const r = await dd.archiveDebrief(ev.id, d.id); if (!r?.doc || r.err) bad++; }
    const r = await dd.archiveSummary(ev.id);
    if (!r?.doc || r.err) bad++;
    revalidatePath(`/it/operazioni/${ev.id}`);
    if (asAdmin) await log("debrief-drive", { details: b.all ? "tutti i debrief e il riepilogo" : "riepilogo" });
    return NextResponse.json({ ok: !bad, bad, summary: r?.doc?.url }, { headers: NO_STORE });
  }
  if (b.act === "post") {
    const p = b.post ?? {};
    const tac = files(p.tacview ? [p.tacview] : [])[0];
    const post: Post = { tacview: tac, files: files(p.files), links: (Array.isArray(p.links) ? p.links : []).slice(0, 20).flatMap((l: Record<string, unknown>) => (/^https?:\/\//.test(String(l?.url)) ? [{ url: clip(l.url, 500), label: clip(l.label, 100) || undefined }] : [])) };
    await it.deleteItems(ev.id, ["post"]);
    await it.addItem(ev.id, "post", s.id, post);
    if (asAdmin) await log("post-mission", { details: "materiale post missione (Tacview, file, link)" });
    return done();
  }
  if (b.act === "tacmap") {
    const t = b.tacmap ?? {};
    const tm: TacMap = { pilots: (Array.isArray(t.pilots) ? t.pilots : []).sort((x: Record<string, unknown>, y: Record<string, unknown>) => Number(!!x.doubt) - Number(!!y.doubt)).slice(0, 800).map((p: Record<string, unknown>) => ({ name: clip(p.name, 80), aircraft: clip(p.aircraft, 60), coal: clip(p.coal, 20) || undefined, ...(p.doubt ? { doubt: true } : {}) })), map: {} };
    for (const p of tm.pilots) tm.map[p.name] = clip(t.map?.[p.name], 32);
    tm.manual = (Array.isArray(t.manual) ? t.manual : []).slice(0, 100).map((x: unknown) => clip(x, 32)).filter(Boolean);
    // Multicrew seats (Tommy 11/12): only on aircraft with a second seat, at most 3 people.
    tm.crew = Object.fromEntries(tm.pilots.filter((p) => seatOf(p.aircraft)).map((p) => [p.name, (Array.isArray(t.crew?.[p.name]) ? t.crew[p.name] : []).slice(0, seatOf(p.aircraft)!.max).map((x: unknown) => clip(x, 32)).filter((x: string) => x && x !== AI_ID)]).filter(([, v]) => (v as string[]).length));
    tm.flights = Object.fromEntries(Object.entries(t.flights ?? {}).slice(0, 100).map(([k, v]) => [clip(k, 32), clip(v, 64)]).filter(([k, v]) => k && v));
    // Flights made after the mission (Tommy 19/12): kept only while someone is in them.
    const used = new Set(Object.values(tm.flights ?? {}));
    tm.made = Object.fromEntries(Object.entries((t.made ?? {}) as Record<string, Record<string, unknown>>).slice(0, 50)
      .filter(([k, f]) => /^m:\d{1,4}$/.test(k) && used.has(k) && f && clip(f.aircraft, 60) && clip(f.task, 40))
      .map(([k, f]) => [k, { name: clip(f.name, 40) || "Volo", number: Math.min(99, Math.max(1, Math.round(Number(f.number)) || 1)), aircraft: clip(f.aircraft, 60), task: clip(f.task, 40) }]));
    if (!Object.keys(tm.made).length) delete tm.made;
    const prev = (await it.items<TacMap>(ev.id, ["tacmap"]))[0]?.data;
    await it.deleteItems(ev.id, ["tacmap"]);
    await it.addItem(ev.id, "tacmap", s.id, tm);
    // A flight given or made changes the task in the statistics (rebuilt only then: Supabase egress, 17/12).
    if (JSON.stringify([prev?.flights ?? {}, prev?.made ?? {}]) !== JSON.stringify([tm.flights, tm.made ?? {}])) (await import("@/lib/db/flight-stats")).touchStats();
    if (b.confirm) return confirmAttendance(tm, b.col === "jatf" ? "jatf" : "squadron");
    if (asAdmin) await log("tacmap", { details: "abbinamento dei nomi del Tacview" });
    return done();
  }
  if (b.act === "unconfirm") {
    const pm = await import("@/lib/db/presenze");
    await pm.undoEvent(ev.id, ev.event.title, s.name);
    await (await import("@/lib/audit")).audit(s, { section: "presenze", action: "attendance-undo", target: ev.event.title, targetId: ev.id, before: "presenze confermate", after: "da confermare" });
    revalidatePilots();
    return done();
  }
  if (b.act === "intel") {
    for (const x of (Array.isArray(b.intel) ? b.intel : []).slice(0, 30)) await saveIntel(x, "editor");
    if (asAdmin) await log("intel", { details: "segnalazioni Intel della missione" });
    return done();
  }
  if (b.act === "intel-state") {
    const x = await it.getItem<Intel>(clip(b.id, 40));
    if (!x || x.event !== ev.id) return NextResponse.json({ error: "not-found" }, { status: 404 });
    const st = ["active", "unconfirmed", "destroyed"].includes(b.state) ? b.state : x.data.state;
    await it.updateItem(x.id, { ...x.data, state: st });
    if (asAdmin && st !== x.data.state) await log("intel-state", { before: x.data.state, after: st });
    return done();
  }
  return NextResponse.json({ error: "bad" }, { status: 400 });

  // +1 to everyone present (Tacview names matched + signed up marked present by hand).
  async function confirmAttendance(tm: TacMap, col: "squadron" | "jatf") {
    const pm = await import("@/lib/db/presenze");
    // Test events never give attendance (and so never medals): Tommy 8/12.
    if (ev!.meta.test) return NextResponse.json({ error: "test" }, { status: 409 });
    // Missions before 15/9/2026 are already in the Excel sheet (Tommy 17/12): no attendance from here.
    if ((await import("@/lib/attendance")).inExcel(ev!.event.date)) return NextResponse.json({ error: "excel" }, { status: 409 });
    if (!(await pm.masterInfo())) return NextResponse.json({ error: "not-master" }, { status: 409 });
    const { readOpState } = await import("@/lib/db/op");
    const { guildMembers } = await import("@/lib/discord");
    const { parseNickname } = await import("@/lib/nickname");
    const { AI } = await import("@/lib/debrief");
    const st = await readOpState(ev!.id);
    const { members } = await guildMembers().catch(() => ({ members: [] as never[] }));
    const info = (id: string) => {
      const m = members.find((x) => x.user.id === id), r = st.rows.find((x) => x.id === id);
      const n = m ? parseNickname(m.nick || m.user.global_name || m.user.username) : null;
      return { name: n?.callsign ?? r?.name ?? id, modex: n?.modex ?? null, joined: m?.joined_at ?? null };
    };
    const fromTac = tacIds(tm);
    const crewIds = new Set(Object.values(tm.crew ?? {}).flat());
    const present = [...fromTac.map((id) => ({ id, ...info(id), how: crewIds.has(id) && !Object.values(tm.map).includes(id) ? "equipaggio multicrew (posto dietro: RIO, CPG, WSO…)" : "" })), ...(tm.manual ?? []).filter((id) => !fromTac.includes(id)).map((id) => ({ id, ...info(id), how: "iscritto non trovato nel Tacview, segnato presente a mano" }))];
    const names = Object.entries(tm.map).filter(([, v]) => v && v !== AI).map(([tac, id]) => ({ tac, id, member: info(id).name }));
    // Names that only look like AI (doubt) are hidden on their own: not written in the database nor in the Registro.
    const doubt = new Set(tm.pilots.filter((p) => p.doubt).map((p) => p.name));
    const ai = Object.entries(tm.map).filter(([t, v]) => v === AI && !doubt.has(t)).map(([t]) => t);
    const all = [...op.fixed.map((f) => ({ key: f.id, name: flightName(f) })), ...st.flights.map((f) => ({ key: f.key, name: flightName(f) })), ...Object.entries(tm.made ?? {}).map(([key, f]) => ({ key, name: `${flightName(f)} (creato dopo la missione)` }))];
    const flights = Object.entries(tm.flights ?? {}).map(([id, k]) => `${info(id).name}: non iscritto, nel volo ${all.find((f) => f.key === k)?.name ?? k}`);
    const r = await pm.confirmEvent({ event: ev!.id, title: ev!.event.title, col, present, names, ai, flights }, s!.name);
    await (await import("@/lib/audit")).audit(s!, { section: "presenze", action: "attendance-confirm", target: ev!.event.title, targetId: ev!.id, after: `${present.length} presenti (${col === "jatf" ? "JATF" : "527th"})`, details: present.map((p) => p.name).join(", ") });
    // The mission summary on Drive is written when the attendance is confirmed (Tommy 8/12).
    after(async () => { try { await (await import("@/lib/debrief-drive")).archiveSummary(ev!.id); } catch { /* sync retries */ } });
    revalidatePilots();
    return NextResponse.json({ ok: true, ...r }, { headers: NO_STORE });
  }
  function revalidatePilots() { try { revalidateTag("pilots"); } catch { /* */ } }

  async function saveIntel(x: Record<string, any>, source: "debrief" | "editor") {
    const what = clip(x?.what, 200);
    if (!what) return;
    const lat = Number(x.lat), lon = Number(x.lon);
    const data: Intel = { type: clip(x.type, 30) || "Altro", what, desc: clip(x.desc, 1500) || undefined, ...(isFinite(lat) && isFinite(lon) && x.lat !== "" && x.lat != null ? { lat, lon } : {}),
      alt: x.alt === "" || x.alt == null ? undefined : num(x.alt, 99999), state: (["active", "unconfirmed", "destroyed"].includes(x.state) ? x.state : "active"), coal: x.coal === "red" ? "red" : "blue",
      side: x.side === "a" ? "a" : "e", color: /^#[0-9a-f]{6}$/i.test(String(x.color ?? "")) ? String(x.color).toLowerCase() : undefined, approx: x.approx === true || undefined,
      photos: files(x.photos), source, byName: s!.name, day: op.campaign?.day, event: ev!.id, eventTitle: ev!.event.title };
    await (await import("@/lib/db/items")).addItem(ev!.id, "intel", s!.id, data, op.campaign?.name.slice(0, 64) ?? null);
  }
}
