// Requests an officer confirms (Tommy, 8/12/2026). A warrant officer asks, and the action
// runs only when an officer other than who asked presses Conferma:
//   - recovering the members' modules from the Excel on Drive or a JSON (asked by anyone,
//     officers too: it overwrites everyone's work, so it always takes a second person);
//   - ignoring a whole mission in Presenze e medaglie;
//   - giving or taking medals by hand.
// Requests don't expire: they wait for an answer. Each step goes in the Registro.
import { db, newId, now, json, parse } from "./db/index.ts";
import { audit, type Actor } from "./audit.ts";
import { canConfirm } from "./admin-rights.ts";
import { isSuper } from "./role-policy.ts";
import { toOfficers } from "./role-requests.ts";

export type ReqKind = "modules-import" | "presenze-ignore" | "presenze-medals";
export type AdminRequest = { id: string; kind: ReqKind; section: string; summary: string; target: string | null; targetId: string | null; byId: string; by: string; byLevel: string; at: string; state: string; who: string | null; done: string | null; result: string | null };
type Who = { id: string; name: string; level: string };

const SECTION: Record<ReqKind, string> = { "modules-import": "moduli", "presenze-ignore": "presenze", "presenze-medals": "presenze" };
const ACTION: Record<ReqKind, string> = { "modules-import": "modules-import", "presenze-ignore": "event-ignore", "presenze-medals": "medals" };

const view = (r: { id: string; kind: string; section: string; summary: string; target: string | null; target_id: string | null; by_id: string; by_name: string; by_level: string; at: string; state: string; who_name: string | null; done_at: string | null; result: string | null }): AdminRequest => ({
  id: r.id, kind: r.kind as ReqKind, section: r.section, summary: r.summary, target: r.target, targetId: r.target_id, byId: r.by_id, by: r.by_name, byLevel: r.by_level, at: r.at, state: r.state, who: r.who_name, done: r.done_at, result: r.result,
});

export async function listAdminRequests(): Promise<AdminRequest[]> {
  const k = await db();
  return (await k.selectFrom("admin_requests").selectAll().orderBy("at", "desc").limit(200).execute()).map(view);
}

/** Saves the request, writes it in the Registro as waiting and tells the officers on Discord. */
export async function askAdmin(by: Who, kind: ReqKind, p: { summary: string; target?: string | null; targetId?: string | null; before?: unknown; after?: unknown; payload: unknown }, site: string): Promise<{ id: string; sent: boolean }> {
  const k = await db();
  const id = newId(), at = now();
  await k.insertInto("admin_requests").values({ id, kind, section: SECTION[kind], summary: p.summary.slice(0, 400), target: p.target?.slice(0, 200) ?? null, target_id: p.targetId ?? null,
    payload: json(p.payload), by_id: by.id, by_name: by.name.slice(0, 100), by_level: by.level, at, state: "pending", who_id: null, who_name: null, done_at: null, result: null }).execute();
  await audit(by, { section: SECTION[kind], action: ACTION[kind], target: p.target, targetId: p.targetId, before: p.before, after: p.after, details: p.summary, ref: `req:${id}`, outcome: "pending" });
  const sent = await toOfficers({
    content: `🛂 **${by.name}** chiede: ${p.summary}. Serve la conferma di un officer${by.level === "officer" ? " diverso da chi l'ha chiesta" : ""}.`,
    components: [{ type: 1, components: [{ type: 2, style: 5, label: "Apri la richiesta sul sito", url: `${site}/it/zona/admin#registro` }] }],
  }).catch(() => false);
  return { id, sent };
}

/** What a confirmed request runs. */
async function run(kind: ReqKind, payload: Record<string, any>, who: string): Promise<string> {
  if (kind === "modules-import") {
    const m = await import("./modules-store.ts");
    if (payload.from === "drive") {
      const r = await m.importFromDrive(payload.all === true);
      return `${r.imported.length} piloti recuperati dall'Excel${r.skipped.length ? `, ${r.skipped.length} saltati` : ""}`;
    }
    const r = await m.importMatrix(Array.isArray(payload.rows) ? payload.rows : [], `${payload.by ?? "?"} + ${who}`);
    return `${r.imported.length} piloti importati dal JSON${r.unmatched.length ? `, ${r.unmatched.length} non abbinati` : ""}`;
  }
  const pm = await import("./db/presenze.ts");
  if (kind === "presenze-ignore") {
    await pm.ignoreEvent({ id: String(payload.id), title: String(payload.title), date: String(payload.date) }, true, `${payload.by ?? "?"} + ${who}`);
    return "missione ignorata";
  }
  const r = await pm.editPilot(String(payload.key), { manual: payload.manual as string[] }, `${payload.by ?? "?"} + ${who}`);
  if (!r.ok) throw new Error(r.error ?? "errore");
  return "medaglie aggiornate";
}

export type Decided = { ok: true; request: AdminRequest } | { ok: false; error: "not-found" | "done" | "self" | "forbidden" | "failed"; message?: string };

/** Who asked takes back a request still waiting (Tommy, 9/12/2026). */
export async function cancelAdmin(id: string, who: Who): Promise<Decided> {
  const k = await db();
  const r = await k.selectFrom("admin_requests").selectAll().where("id", "=", id).executeTakeFirst();
  if (!r) return { ok: false, error: "not-found" };
  if (r.state !== "pending") return { ok: false, error: "done" };
  if (r.by_id !== who.id) return { ok: false, error: "forbidden" };
  const done = now();
  const took = await k.updateTable("admin_requests").set({ state: "cancelled", who_id: who.id, who_name: who.name, done_at: done }).where("id", "=", id).where("state", "=", "pending").executeTakeFirst();
  if (!Number(took.numUpdatedRows)) return { ok: false, error: "done" };
  await audit(who as Actor, { section: r.section, action: "request-cancelled", target: r.target, targetId: r.target_id, details: r.summary, ref: `req:${id}`, outcome: "cancelled" });
  await toOfficers({ content: `↩️ **${who.name}** ha annullato la sua richiesta: ${r.summary}.` }).catch(() => false);
  return { ok: true, request: view({ ...r, state: "cancelled", who_name: who.name, done_at: done }) };
}

/** An officer (not who asked) confirms or refuses. */
export async function decideAdmin(id: string, approve: boolean, who: Who): Promise<Decided> {
  const k = await db();
  const r = await k.selectFrom("admin_requests").selectAll().where("id", "=", id).executeTakeFirst();
  if (!r) return { ok: false, error: "not-found" };
  if (r.state !== "pending") return { ok: false, error: "done" };
  if (r.by_id === who.id && !isSuper(who.id)) return { ok: false, error: "self" };
  if (!canConfirm(who, { byId: r.by_id })) return { ok: false, error: "forbidden" };
  // Taken first, so two officers pressing at once don't run it twice.
  const took = await k.updateTable("admin_requests").set({ state: "running", who_id: who.id, who_name: who.name }).where("id", "=", id).where("state", "=", "pending").executeTakeFirst();
  if (!Number(took.numUpdatedRows)) return { ok: false, error: "done" };
  let state = approve ? "approved" : "denied", result: string | null = null;
  if (approve) {
    try { result = await run(r.kind as ReqKind, { ...parse<Record<string, any>>(r.payload, {}), by: r.by_name }, who.name); }
    catch (e) { state = "failed"; result = String((e as Error)?.message ?? e).slice(0, 400); }
  }
  const done = now();
  await k.updateTable("admin_requests").set({ state, done_at: done, result }).where("id", "=", id).execute();
  await audit(who as Actor, { section: r.section, action: approve ? (state === "failed" ? "request-failed" : "request-approved") : "request-denied", target: r.target, targetId: r.target_id,
    details: `${r.summary} (chiesto da ${r.by_name})${result ? ` · ${result}` : ""}`, ref: `req:${id}`, outcome: approve && state !== "failed" ? "approved" : "denied" });
  await toOfficers({ content: `${approve && state !== "failed" ? "✅" : "❌"} **${who.name}** ha ${approve ? (state === "failed" ? "confermato, ma non è riuscito" : "confermato") : "rifiutato"}: ${r.summary} (chiesto da ${r.by_name}).` }).catch(() => false);
  const out = view({ ...r, state, who_name: who.name, done_at: done, result });
  return state === "failed" ? { ok: false, error: "failed", message: result ?? undefined } : { ok: true, request: out };
}
