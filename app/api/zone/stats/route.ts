import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { readSession } from "@/lib/revoke";
import { dbReady } from "@/lib/db";
import type { MissionStats, Moment, Pass, Grade } from "@/lib/tacstats";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const NO_STORE = { "Cache-Control": "private, no-store" };
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\x00-\x08\x0b-\x1f]/g, "").trim().slice(0, n) : "");
const GRADES: Grade[] = ["_OK_", "OK", "(OK)", "B", "---", "B---", "WO", "OWO", "C", "FD", "NH"];
const KINDS: Moment["kind"][] = ["takeoff", "landing", "aa", "ag", "ship", "loss", "eject", "refuel", "trap", "manual"];

async function load(id: string) {
  const ev = await (await import("@/lib/db/events")).getEvent(id).catch(() => null);
  return ev?.published && ev.event.op ? ev : null;
}
const isStaff = (l: string) => ["officer", "warrant"].includes(l);

// Statistics of one mission: GET ?event= (what the Tacview gave, with the corrections);
// GET ?params=1 the "Standard e parametri".
export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const q = req.nextUrl.searchParams;
  // Demo passes of the "Modalità testing": generated, not saved; only while testing is on.
  if ((q.get("pass") || q.get("landing")) && (q.get("event") ?? "").startsWith("demo-")) {
    const fs = await import("@/lib/db/flight-stats");
    if (!(await fs.readTestMode()).on) return NextResponse.json({ error: "not-found" }, { status: 404 });
    const { pilots } = await import("@/lib/data");
    const members = (await pilots().catch(() => [])).map((p) => ({ id: p.discordId, name: p.callsign, modex: p.modex ?? undefined, slug: p.slug }));
    const m = (await import("@/lib/demo-stats")).demoMissions(members).find((x) => x.event.id === q.get("event"));
    if (q.get("landing")) {
      const sortie = m?.stats.sorties.find((x) => x.id === q.get("landing"));
      return sortie?.land ? NextResponse.json({ sortie: { id: sortie.id, end: sortie.end, land: sortie.land }, params: (await fs.readParams()).values }) : NextResponse.json({ error: "not-found" }, { status: 404 });
    }
    const pass = m?.stats.passes.find((x) => x.id === q.get("pass"));
    return pass ? NextResponse.json({ pass, params: (await fs.readParams()).values }) : NextResponse.json({ error: "not-found" }, { status: 404 });
  }
  // The Greenie Board is public (Tommy 8/12): without login, only one pass of a published event.
  if (!s) {
    const ev = q.get("pass") || q.get("landing") ? await load(q.get("event") ?? "") : null;
    if (!ev || (ev.meta.test && !(await (await import("@/lib/db/flight-stats")).readTestMode()).on)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    const st = await (await import("@/lib/db/flight-stats")).cachedStats(ev.id);
    // Landing Board · Atterraggi: one landing (public, as the Greenie Board).
    if (q.get("landing")) {
      const so = st?.sorties.find((x) => x.id === q.get("landing") && !x.hidden);
      return so?.land ? NextResponse.json({ sortie: { id: so.id, end: so.end, land: so.land }, params: (await (await import("@/lib/db/flight-stats")).readParams()).values }) : NextResponse.json({ error: "not-found" }, { status: 404 });
    }
    const pass = st?.passes.find((x) => x.id === q.get("pass"));
    return pass ? NextResponse.json({ pass, params: (await (await import("@/lib/db/flight-stats")).readParams()).values }) : NextResponse.json({ error: "not-found" }, { status: 404 });
  }
  // Registro dei Tacview (Pannello admin) and "is this file already on the site?" (any upload).
  if (q.get("tacreg") === "1") {
    const { canSection } = await import("@/lib/admin-rights");
    if (!canSection(s.level, "tacview")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    return NextResponse.json({ rows: await (await import("@/lib/db/tacfiles")).tacRows(), staff: isStaff(s.level) }, { headers: NO_STORE });
  }
  if (q.has("tacfind")) {
    const sha = (q.get("tacfind") ?? "").toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(sha)) return NextResponse.json({ error: "bad" }, { status: 400 });
    const rows = await (await import("@/lib/db/tacfiles")).tacFind(sha, clip(q.get("name"), 200), Number(q.get("size")) || 0);
    return NextResponse.json({ rows: rows.map((r) => ({ event: r.event, title: r.title, date: r.date, at: r.at, byName: r.byName, name: r.name, origin: r.origin })) }, { headers: NO_STORE });
  }
  const fs = await import("@/lib/db/flight-stats");
  // Stats DCS: who each UCID is (remembered for every mission), to propose the matching.
  if (q.get("ucids") === "1") return NextResponse.json({ map: await (await import("@/lib/db/dcs")).ucidMap() }, { headers: NO_STORE });
  if (q.get("params") === "1") return NextResponse.json({ ...(await fs.readParams()), staff: isStaff(s.level) }, { headers: NO_STORE });
  const ev = await load(q.get("event") ?? "");
  if (!ev) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const op = ev.event.op!;
  const stats = await fs.cachedStats(ev.id);
  const editor = op.editor === s.id || !!op.collab?.includes(s.id) || isStaff(s.level);
  return NextResponse.json({ stats, editor, staff: isStaff(s.level), test: !!ev.meta.test, params: (await fs.readParams()).values }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as Record<string, any>;
  const fs = await import("@/lib/db/flight-stats");
  const stamp = { by: s.name, at: new Date().toISOString() };

  // Importa Tacview (Pannello admin): an old mission becomes a published, past event with
  // every function of a normal one (debrief, presenze, statistiche), never announced on Discord.
  if (b.act === "import") {
    if (!isStaff(s.level)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const e = b.event as import("@/lib/data").SquadEvent | undefined;
    if (!e || typeof e.title !== "string" || !e.op || !Date.parse(e.date) || Date.parse(e.date) > Date.now()) return NextResponse.json({ error: "bad" }, { status: 400 });
    const m = await import("@/lib/db/events");
    const slug = e.title.toLowerCase().normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 40) || "missione";
    const { newId } = await import("@/lib/ops");
    const id = `${slug}-${newId().slice(-5)}`;
    const op = { ...e.op, editor: s.id, changes: [] };
    await m.saveEvent({ id, published: true, draft: (b.draft ?? {}) as Record<string, unknown>, event: { ...e, id, op } }, s.id);
    const t = new Date().toISOString();
    await m.setEventMeta(id, { imported: true, reminded: t, dm15: t, dm3h: t, debriefDm: t, ...(b.test ? { test: true } : {}) });
    revalidatePath("/", "layout");
    (await import("@/lib/db/flight-stats")).touchStats();
    await (await import("@/lib/audit")).audit(s, { section: "tacview", action: "tacview-import", target: e.title, targetId: id, after: e.date.slice(0, 10), details: b.test ? "evento di prova" : null });
    return NextResponse.json({ ok: true, id }, { headers: NO_STORE });
  }

  // Standard e parametri (Pannello admin): officers and warrants.
  if (b.act === "params") {
    if (!isStaff(s.level)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const { PARAMS, parseParam, fmtParam, same, DEFAULTS } = await import("@/lib/stats-params");
    const cur = await fs.readParams();
    const values = { ...cur.values };
    const log = [...cur.log];
    const changed: { id: string; name: string; from: string; to: string }[] = [];
    for (const p of PARAMS) {
      const raw = b.values?.[p.id];
      if (raw === undefined) continue;
      const v = raw === null ? p.std : parseParam(String(raw), p.std);
      if (v === null) return NextResponse.json({ error: "bad", id: p.id }, { status: 400 });
      const before = values[p.id] ?? DEFAULTS[p.id];
      if (same(before, v)) continue;
      if (same(v, p.std)) delete values[p.id]; else values[p.id] = v;
      log.unshift({ id: p.id, from: fmtParam(before), to: fmtParam(v), by: s.name, at: stamp.at });
      // In the Registro too, with the old value: «Rimetti» there puts it back (Tommy, 8/12/2026).
      changed.push({ id: p.id, name: `${p.it}${p.unit ? ` (${p.unit})` : ""}`, from: fmtParam(before), to: fmtParam(v) });
    }
    await fs.writeParams({ values, log: log.slice(0, 200) });
    const { audit } = await import("@/lib/audit");
    for (const c of changed) await audit(s, { section: "parametri", action: b.undo ? "param-undo" : "param", target: c.name, targetId: c.id, before: c.from, after: c.to });
    return NextResponse.json({ ok: true, values }, { headers: NO_STORE });
  }

  const ev = await load(clip(b.event, 64));
  if (!ev) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const op = ev.event.op!;
  const editor = op.editor === s.id || !!op.collab?.includes(s.id) || isStaff(s.level);
  const done = () => { revalidatePath(`/it/operazioni/${ev.id}`); revalidatePath(`/en/operazioni/${ev.id}`); fs.touchStats(); return NextResponse.json({ ok: true }, { headers: NO_STORE }); };

  // Registro dei Tacview › Elimina (Tommy 12/12/2026): officers and warrants. Only the Tacview
  // (record, file, statistics, name matching) or, for a mission made by Importa Tacview, the
  // whole mission. Optionally the attendance confirmed from it is taken back too.
  if (b.act === "tac-delete") {
    if (!isStaff(s.level)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const it = await import("@/lib/db/items");
    const { audit } = await import("@/lib/audit");
    const name = clip(b.name, 200), size = Number(b.size) || 0, sha = /^[0-9a-f]{64}$/.test(String(b.sha)) ? String(b.sha) : "";
    const pm = await import("@/lib/db/presenze");
    const undoAtt = async () => { if (b.att && (await pm.confirmedOf(ev.id))) { await pm.undoEvent(ev.id, ev.event.title, s.name); revalidatePath("/", "layout"); } };
    const post = (await it.items<import("@/lib/debrief").Post>(ev.id, ["post"]))[0];
    const tac = post?.data.tacview;
    const official = !!tac && tac.name === name && (tac.size ?? 0) === size;
    const dropFile = async () => { if (tac?.path) { try { await (await import("@/lib/ftp")).removeFile(tac.path); } catch { /* FTP down: the file stays in the Hangar */ } } };
    if (b.whole) {
      if (!ev.meta.imported) return NextResponse.json({ error: "not-imported" }, { status: 409 });
      await undoAtt();
      await dropFile();
      await it.deleteAllItems(ev.id);
      await (await import("@/lib/db/events")).deleteEvent(ev.id);
      await audit(s, { section: "tacview", action: "tacview-mission-delete", target: ev.event.title, targetId: ev.id, before: ev.event.date.slice(0, 10), details: name || null });
      revalidatePath("/", "layout");
      fs.touchStats();
      return NextResponse.json({ ok: true }, { headers: NO_STORE });
    }
    if (sha) await it.deleteItems(ev.id, ["tacfile"], undefined, sha);
    if (official) {
      await dropFile();
      await it.updateItem(post.id, { ...post.data, tacview: undefined });
      await it.deleteItems(ev.id, ["stats", "tacmap", "tacraw"]);
      await it.deleteItems(ev.id, ["tacfile"]);
      // A Stats DCS stays: the statistics go back to DCS alone.
      const dx = await import("@/lib/db/dcs");
      if (await dx.dcsItem(ev.id)) await dx.remerge(ev.id, { tac: null, by: s.name });
    }
    await undoAtt();
    await audit(s, { section: "tacview", action: "tacview-delete", target: name || ev.event.title, targetId: ev.id, before: ev.event.title, details: b.att ? "anche le presenze confermate" : null });
    return done();
  }

  // Test event (Tommy 8/12): officers and warrants mark it; it stays on the site, out of every count.
  if (b.act === "test") {
    if (!isStaff(s.level)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const { setEventMeta } = await import("@/lib/db/events");
    await setEventMeta(ev.id, { test: !!b.on });
    if (op.editor !== s.id) await (await import("@/lib/audit")).audit(s, { section: "eventi", action: b.on ? "event-test-on" : "event-test-off", target: ev.event.title, targetId: ev.id });
    try { (await import("next/cache")).revalidateTag("pilots"); (await import("next/cache")).revalidateTag("events"); } catch { /* */ }
    revalidatePath("/", "layout"); (await import("@/lib/db/flight-stats")).touchStats();
    return done();
  }

  // Registro (Tommy, 8/12/2026): corrections made with admin powers on someone else's mission.
  const asAdmin = isStaff(s.level) && op.editor !== s.id && !op.collab?.includes(s.id);
  const log = async (action: string, after?: string) => { if (asAdmin) await (await import("@/lib/audit")).audit(s, { section: "tacview", action, target: ev.event.title, targetId: ev.id, after }); };
  const cur = await fs.statsItem(ev.id);
  // Registro dei Tacview: whoever may load a Tacview here records which file it was.
  if (b.act === "tacfile") {
    if (cur && !editor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const f = b.file ?? {};
    const sha = String(f.sha ?? "").toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(sha)) return NextResponse.json({ error: "bad" }, { status: 400 });
    const { TAC_ORIGINS } = await import("@/lib/tacfile");
    await (await import("@/lib/db/tacfiles")).tacRecord(ev.id, s.id, { sha, name: clip(f.name, 200), size: Number(f.size) || 0, pilots: Number(f.pilots) || 0, dur: Number(f.dur) || 0,
      origin: TAC_ORIGINS.includes(f.origin) ? f.origin : "post", byName: s.name,
      ...(f.author ? { author: clip(f.author, 100) } : {}), ...(typeof f.rec === "string" && Date.parse(f.rec) ? { rec: new Date(f.rec).toISOString() } : {}), ...(f.cl === true ? { cl: true as const } : {}) });
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }
  if (b.act === "save") {
    // The first Tacview: whoever uploads it (as for the official Tacview); then the editor and the admins.
    if (cur && !editor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const st = b.stats as MissionStats;
    if (!st || st.v !== 1 || !Array.isArray(st.sorties) || !Array.isArray(st.moments)) return NextResponse.json({ error: "bad" }, { status: 400 });
    if (JSON.stringify(st).length > 4_000_000) return NextResponse.json({ error: "too-big" }, { status: 413 });
    // With a Stats DCS already loaded the new Tacview is merged with it (Tommy 14/12).
    const dx = await import("@/lib/db/dcs");
    if (await dx.dcsItem(ev.id)) await dx.remerge(ev.id, { tac: { ...st, dcs: undefined, review: undefined }, by: s.name });
    // Overwrite (Tommy 19/12): the hand edits stay, as with the Stats DCS (LSO grades, landing grades, FCLP, moments).
    else { const { carryEdits } = await import("@/lib/dcs-merge"); await fs.saveStats(ev.id, carryEdits(cur?.data, st)); }
    if (cur) await log("stats-replace", "statistiche ricaricate da un nuovo Tacview");
    return done();
  }
  // Stats DCS (Tommy 14/12/2026): one sequence of the <Mission>_Stats.json, read in the browser.
  // Who may load it: as for the Tacview (the first one anybody who may upload it, then editor and admins).
  if (b.act === "dcs-save") {
    const dx = await import("@/lib/db/dcs");
    const old = await dx.dcsItem(ev.id);
    if ((old || cur) && !editor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const sub = b.dcs as import("@/lib/dcsstats").DcsSubset;
    if (!sub || sub.v !== 1 || !Array.isArray(sub.sorties) || !Array.isArray(sub.kills) || typeof sub.seq !== "string") return NextResponse.json({ error: "bad" }, { status: 400 });
    if (JSON.stringify(sub).length > 1_500_000) return NextResponse.json({ error: "too-big" }, { status: 413 });
    if (b.ucids && typeof b.ucids === "object") await dx.saveUcids(Object.fromEntries(Object.entries(b.ucids as Record<string, unknown>).slice(0, 300).map(([u, id]) => [u, clip(id, 32)])));
    // Same sequence loaded again: the answers already given stay.
    const dec = old && old.data.sub.seq === sub.seq ? old.data.dec : {};
    const r = await dx.remerge(ev.id, { dcs: { sub, dec, by: s.name, at: stamp.at }, by: s.name });
    await dx.saveDcs(ev.id, { sub, dec, by: s.name, at: stamp.at });
    await log(old ? "dcs-replace" : "dcs-load", `${sub.file} · ${sub.seq}`);
    revalidatePath(`/it/operazioni/${ev.id}`); revalidatePath(`/en/operazioni/${ev.id}`); fs.touchStats();
    return NextResponse.json({ ok: true, people: r.people, crew: r.crew }, { headers: NO_STORE });
  }
  if (b.act === "dcs-decide" || b.act === "dcs-remove") {
    if (!editor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const dx = await import("@/lib/db/dcs");
    const di = await dx.dcsItem(ev.id);
    if (!di) return NextResponse.json({ error: "no-dcs" }, { status: 404 });
    if (b.act === "dcs-remove") {
      await dx.dropDcs(ev.id);
      await dx.remerge(ev.id, { dcs: null, by: s.name });
      await log("dcs-remove", di.data.sub.file);
      return done();
    }
    const id = clip(b.id, 300), v = clip(b.v, 200);
    const rv = cur?.data.review?.find((x) => x.id === id);
    if (!rv || !rv.opts.some((o) => o.v === v)) return NextResponse.json({ error: "bad" }, { status: 400 });
    const dec = { ...di.data.dec, [id]: { v, by: s.name, at: stamp.at } };
    await dx.saveDcs(ev.id, { ...di.data, dec });
    await dx.remerge(ev.id, { dcs: { ...di.data, dec }, by: s.name });
    await log("dcs-decide", `${rv.pilot} · ${rv.what.it} → ${rv.opts.find((o) => o.v === v)!.it}`);
    return done();
  }
  if (!cur) return NextResponse.json({ error: "no-stats" }, { status: 404 });
  const st = cur.data;

  // Corrections (Tommy 8/12): editor and admins remove duplicates, correct, add.
  if (b.act === "hide") {
    if (!editor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const list = (b.what === "sortie" ? st.sorties : b.what === "pass" ? st.passes : st.moments) as { id: string; hidden?: boolean }[];
    const x = list.find((y) => y.id === b.id);
    if (!x) return NextResponse.json({ error: "bad" }, { status: 400 });
    if (b.hidden) x.hidden = true; else delete x.hidden;
    await fs.saveStats(ev.id, st);
    await log("stats-hide", `${b.hidden ? "nascosto" : "rimesso"}: ${b.what} ${String(b.id).slice(0, 60)}`);
    return done();
  }
  if (b.act === "moment") {
    if (!editor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const m = b.moment ?? {};
    const kind = KINDS.includes(m.kind) ? m.kind : "manual";
    const at = Number(m.at);
    if (!isFinite(at)) return NextResponse.json({ error: "bad" }, { status: 400 });
    const share = m.share === undefined || m.share === "" ? undefined : Math.max(0, Math.min(1, Number(m.share) || 0));
    const data: Moment = { id: clip(m.id, 120) || `m:${Date.now().toString(36)}`, at, kind, pilot: clip(m.pilot, 80) || undefined, ac: clip(m.ac, 60) || undefined, target: clip(m.target, 80) || undefined,
      weapon: clip(m.weapon, 60) || undefined, by: clip(m.by, 80) || undefined, byPilot: clip(m.byPilot, 80) || undefined, text: clip(m.text, 300) || undefined, share,
      helo: m.helo ? true : undefined, sead: m.sead ? true : undefined, edited: stamp };
    const i = st.moments.findIndex((x) => x.id === data.id);
    if (i >= 0) st.moments[i] = { ...st.moments[i], ...data, manual: st.moments[i].manual };
    else st.moments.push({ ...data, manual: true, ref: clip(m.ref, 120) || undefined });
    st.moments.sort((x, y) => x.at - y.at);
    await fs.saveStats(ev.id, st);
    await log("stats-moment", `${i >= 0 ? "corretto" : "aggiunto"}: ${kind}${data.pilot ? ` · ${data.pilot}` : ""}${data.target ? ` → ${data.target}` : ""}`);
    return done();
  }
  if (b.act === "pass") {
    // The LSO's grade: the editor and the admins (the grade from the trajectory is only a proposal).
    if (!editor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const p = st.passes.find((x) => x.id === b.id);
    if (!p) return NextResponse.json({ error: "bad" }, { status: 400 });
    const upd: Partial<Pass> = {};
    if (GRADES.includes(b.grade)) upd.grade = b.grade;
    if (b.wire !== undefined) upd.wire = [1, 2, 3, 4].includes(Number(b.wire)) ? Number(b.wire) : undefined;
    if (b.case === 1 || b.case === 3) upd.case = b.case;
    if (b.shitHot !== undefined) upd.shitHot = !!b.shitHot || undefined;
    if (b.night !== undefined) upd.night = !!b.night;
    if (b.comment !== undefined) upd.comment = clip(b.comment, 200);
    const was = p.grade;
    Object.assign(p, upd, { auto: false, by: s.name, byAt: stamp.at });
    await fs.saveStats(ev.id, st);
    await log("lso-grade", `${p.pilot ?? ""} ${was ?? "—"} → ${p.grade ?? "—"}${p.wire ? ` · cavo ${p.wire}` : ""}`.trim());
    return done();
  }
  if (b.act === "landing") {
    // Landing Board: the editor and the admins correct the grade (5 → 1, 0 = D); null = back to automatic.
    if (!editor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const so = st.sorties.find((x) => x.id === b.id);
    if (!so?.land) return NextResponse.json({ error: "bad" }, { status: 400 });
    // FCLP tick (Tommy 9/12): the circuit graded on the Navy field break, for carrier practice.
    if (b.fclp !== undefined) { if (b.fclp) so.land.fclp = true; else delete so.land.fclp; }
    else {
      const pts = b.pts === null ? null : Number(b.pts);
      if (pts === null) delete so.land.over;
      else if ([0, 1, 2, 3, 4, 5].includes(pts)) so.land.over = { pts, by: s.name, at: stamp.at };
      else return NextResponse.json({ error: "bad" }, { status: 400 });
    }
    await fs.saveStats(ev.id, st);
    revalidatePath(`/it/operazioni/${ev.id}`); revalidatePath(`/en/operazioni/${ev.id}`); fs.touchStats();
    return NextResponse.json({ ok: true, over: so.land.over ?? null, fclp: !!so.land.fclp }, { headers: NO_STORE });
  }
  if (b.act === "clear") {
    if (!editor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const { deleteItem } = await import("@/lib/db/items");
    await deleteItem(cur.id);
    await (await import("@/lib/db/items")).deleteItems(ev.id, ["dcs", "tacraw"]);
    await log("stats-clear", "statistiche della missione cancellate");
    return done();
  }
  return NextResponse.json({ error: "bad" }, { status: 400 });
}
