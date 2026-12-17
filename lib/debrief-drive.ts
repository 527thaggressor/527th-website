// Database side of the Drive copy of the debriefs (texts in lib/debrief-doc.ts).
// Each copy is remembered as an event item of kind "drive": ref = the debrief's
// item id (or "summary"), data = the Google Doc, the attachments copied, the last
// error. A copy that fails is tried again by the sync every 10 minutes (driveJob).
import type { Debrief, BravoZulu, Intel } from "./debrief.ts";
import { debriefHtml, summaryHtml, debriefPath, docName, summaryName, type DocEvent, type DocFile, type DocFlight } from "./debrief-doc.ts";
import { driveWriteReady } from "./drive-write.ts";

export type DriveCopy = { doc?: { id: string; url: string }; files?: Record<string, string>; at?: string; err?: string; tries?: number };
const SITE = () => process.env.SITE_URL ?? "https://527th.it";
/** Attachments bigger than this stay on the FTP, linked from the document (the script gets them as base64). */
export const MAX_COPY = 20 * 1024 * 1024;
export const SUMMARY = "summary";

async function context(eventId: string) {
  const [{ getEvent }, it, { readOpState }, { flightName }] = await Promise.all([import("./db/events.ts"), import("./db/items.ts"), import("./db/op.ts"), import("./ops.ts")]);
  const ev = await getEvent(eventId);
  if (!ev?.event.op) return null;
  const op = ev.event.op;
  const [all, st] = await Promise.all([it.items(eventId, ["debrief", "bz", "intel", "drive"]), readOpState(eventId)]);
  const doc: DocEvent = { id: ev.id, title: ev.event.title, date: ev.event.date, campaign: op.campaign };
  const flight = (key: string): DocFlight => {
    const f = op.fixed.find((x) => x.id === key) ?? st.flights.find((x) => x.key === key);
    return { coal: f?.coal, pilots: st.rows.filter((r) => r.flight === key).map((r) => r.name) };
  };
  const flights = [...op.fixed.map((f) => ({ key: f.id, name: flightName(f) })), ...st.flights.map((f) => ({ key: f.key, name: flightName(f) }))];
  return { ev, op, it, all, doc, flight, flights };
}
type Ctx = NonNullable<Awaited<ReturnType<typeof context>>>;

const copyOf = (ctx: Ctx, ref: string) => ctx.all.find((i) => i.kind === "drive" && i.ref === ref) as { id: string; data: DriveCopy } | undefined;
async function remember(ctx: Ctx, ref: string, data: DriveCopy) {
  const old = copyOf(ctx, ref);
  if (old) await ctx.it.updateItem(old.id, data);
  else await ctx.it.addItem(ctx.ev.id, "drive", null, data, ref);
}

/** The attachments of a debrief: copied to Debrief/Allegati when small enough, else a link to the site. */
async function attachments(ctx: Ctx, d: Debrief, done: Record<string, string>): Promise<DocFile[]> {
  const out: DocFile[] = [];
  const site = `${SITE()}/api/events/${encodeURIComponent(ctx.ev.id)}/file`;
  for (const f of d.files) {
    const link = `${site}?f=${encodeURIComponent(f.id)}`;
    // Uploaded straight to Drive (17/12/2026): already there, the document links to it.
    const did = f.path.startsWith("drive:") ? f.path.slice(6) : "";
    if (did) { out.push({ name: f.name, url: `https://drive.google.com/file/d/${did}/view`, where: "drive" }); continue; }
    if (done[f.id]) { out.push({ name: f.name, url: `https://drive.google.com/file/d/${done[f.id]}/view`, where: "drive" }); continue; }
    if (f.src === "ftp" && (f.size ?? 0) > 0 && (f.size ?? 0) <= MAX_COPY) {
      try {
        const { ftpReady, fileStream, safePath } = await import("./ftp.ts");
        const p = safePath(f.path);
        if (ftpReady() && p) {
          const bytes = Buffer.from(await new Response(await fileStream(p)).arrayBuffer());
          const { driveSave } = await import("./drive-write.ts");
          const id = await driveSave([...debriefPath(ctx.doc), "Allegati"], `${d.label} - ${f.name}`, mimeOf(f.name), bytes);
          done[f.id] = id;
          out.push({ name: f.name, url: `https://drive.google.com/file/d/${id}/view`, where: "drive" });
          continue;
        }
      } catch { /* stays a link to the site */ }
    }
    out.push({ name: f.name, url: link, where: "site" });
  }
  return out;
}
const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", pdf: "application/pdf", txt: "text/plain", zip: "application/zip" };
const mimeOf = (name: string) => MIME[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";

/** Writes (or rewrites) the document of one debrief. Returns the copy, with err when Drive said no. */
export async function archiveDebrief(eventId: string, debriefId: string): Promise<DriveCopy | null> {
  if (!driveWriteReady()) return null;
  const ctx = await context(eventId);
  const item = ctx?.all.find((i) => i.id === debriefId && i.kind === "debrief");
  if (!ctx || !item) return null;
  const d = item.data as unknown as Debrief;
  const old = copyOf(ctx, debriefId)?.data ?? {};
  const files = { ...(old.files ?? {}) };
  try {
    const docFiles = await attachments(ctx, d, files);
    const bz = ctx.all.filter((i) => i.kind === "bz" && i.owner === item.owner).map((i) => i.data as unknown as BravoZulu);
    const intel = ctx.all.filter((i) => i.kind === "intel" && i.owner === item.owner && (i.data as unknown as Intel).source === "debrief").map((i) => i.data as unknown as Intel);
    const html = debriefHtml({ ev: ctx.doc, d, at: item.at, flight: ctx.flight(d.flight), bz, intel, files: docFiles, site: SITE() });
    const { driveDoc } = await import("./drive-write.ts");
    const doc = await driveDoc(debriefPath(ctx.doc), docName(d), html, old.doc?.id);
    const copy: DriveCopy = { doc, files, at: new Date().toISOString() };
    await remember(ctx, debriefId, copy);
    return copy;
  } catch (e) {
    const copy: DriveCopy = { ...old, files, err: String((e as Error).message ?? e).slice(0, 200), tries: (old.tries ?? 0) + 1 };
    await remember(ctx, debriefId, copy);
    return copy;
  }
}

/** The mission summary: all debriefs, Intel of the event, positive Bravo Zulu. */
export async function archiveSummary(eventId: string): Promise<DriveCopy | null> {
  if (!driveWriteReady()) return null;
  const ctx = await context(eventId);
  if (!ctx) return null;
  const debs = ctx.all.filter((i) => i.kind === "debrief");
  const old = copyOf(ctx, SUMMARY)?.data ?? {};
  try {
    const list = debs.map((i) => {
      const d = i.data as unknown as Debrief;
      const files = copyOf(ctx, i.id)?.data.files ?? {};
      return { d, at: i.at, flight: ctx.flight(d.flight), files: d.files.map((f): DocFile => (files[f.id] ? { name: f.name, url: `https://drive.google.com/file/d/${files[f.id]}/view`, where: "drive" } : { name: f.name, url: `${SITE()}/api/events/${encodeURIComponent(ctx.ev.id)}/file?f=${encodeURIComponent(f.id)}`, where: "site" })) };
    });
    const done = new Set(list.map((x) => x.d.flight));
    const missing = ctx.op.debrief ? ctx.flights.filter((f) => !done.has(f.key) && ctx.flight(f.key).pilots.length).map((f) => f.name) : [];
    const html = summaryHtml({ ev: ctx.doc, debriefs: list, missing, bz: ctx.all.filter((i) => i.kind === "bz").map((i) => i.data as unknown as BravoZulu), intel: ctx.all.filter((i) => i.kind === "intel").map((i) => i.data as unknown as Intel), site: SITE() });
    const { driveDoc } = await import("./drive-write.ts");
    const doc = await driveDoc(debriefPath(ctx.doc), summaryName(ctx.doc), html, old.doc?.id);
    const copy: DriveCopy = { doc, at: new Date().toISOString() };
    await remember(ctx, SUMMARY, copy);
    return copy;
  } catch (e) {
    const copy: DriveCopy = { ...old, err: String((e as Error).message ?? e).slice(0, 200), tries: (old.tries ?? 0) + 1 };
    await remember(ctx, SUMMARY, copy);
    return copy;
  }
}

/** A debrief deleted on the site: its document goes to the Drive bin (attachments too). */
export async function trashDebriefDoc(eventId: string, debriefId: string) {
  const it = await import("./db/items.ts");
  const c = (await it.items<DriveCopy>(eventId, ["drive"])).find((i) => i.ref === debriefId);
  if (!c) return;
  const { driveTrash } = await import("./drive-write.ts");
  for (const id of [c.data.doc?.id, ...Object.values(c.data.files ?? {})]) if (id) await driveTrash(id).catch(() => false);
  await it.deleteItem(c.id);
}

/** Copies of many events at once: debrief item id (or "summary@<event>") → copy. */
export async function copiesOf(events: string[]): Promise<Record<string, DriveCopy>> {
  const { itemsOf } = await import("./db/items.ts");
  return Object.fromEntries((await itemsOf<DriveCopy>(events, ["drive"])).map((i) => [i.ref === SUMMARY ? `${SUMMARY}@${i.event}` : i.ref ?? "", i.data]));
}

/** Sync job: debriefs of the last 90 days without a document, or whose copy failed (at most `max` per run, 8 tries each). */
export async function driveJob(max = 6): Promise<number> {
  if (!driveWriteReady()) return 0;
  const [{ listEvents }, { itemsOf }] = await Promise.all([import("./db/events.ts"), import("./db/items.ts")]);
  const evs = (await listEvents()).filter((e) => e.published && e.event.op && Date.now() - Date.parse(e.event.date) < 90 * 864e5).map((e) => e.id);
  const all = await itemsOf<DriveCopy>(evs, ["debrief", "drive"]);
  const copy = new Map(all.filter((i) => i.kind === "drive").map((i) => [`${i.event}/${i.ref}`, i.data]));
  let n = 0;
  for (const d of all.filter((i) => i.kind === "debrief")) {
    if (n >= max) break;
    const c = copy.get(`${d.event}/${d.id}`);
    if (c?.doc && !c.err) continue;
    if ((c?.tries ?? 0) >= 8) continue;
    const r = await archiveDebrief(d.event, d.id);
    if (r?.doc && !r.err) n++;
    else break;   // Drive is down: try again next time
  }
  // A summary that failed is written again too.
  for (const [k, c] of copy) if (n < max && k.endsWith(`/${SUMMARY}`) && c.err && (c.tries ?? 0) < 8) { await archiveSummary(k.split("/")[0]); n++; }
  return n;
}
