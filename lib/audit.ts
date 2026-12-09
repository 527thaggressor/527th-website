// Registro (Tommy, 8/12/2026): every change made with admin powers, in the panel or
// elsewhere on the site, written here by the site alone. Nobody writes, changes or
// deletes a line: there is no API for it and on PostgreSQL a trigger refuses it.
// Writing never breaks the action it records: a failure only goes to the server log.
import { db, dbReady, newId, now } from "./db/index.ts";

export type Actor = { id: string; name: string; level: string } | "site";
export type Outcome = "done" | "pending" | "approved" | "denied" | "cancelled";
export type AuditEntry = {
  section: string; action: string;
  target?: string | null; targetId?: string | null;
  before?: unknown; after?: unknown; details?: string | null;
  ref?: string | null; outcome?: Outcome;
};
export type AuditRow = { id: string; at: string; byId: string | null; by: string; byLevel: string | null; section: string; action: string; target: string | null; targetId: string | null; before: string | null; after: string | null; details: string | null; ref: string | null; outcome: string; who?: string | null };

const cut = (v: unknown, n: number): string | null => {
  if (v === undefined || v === null || v === "") return null;
  const s = typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : JSON.stringify(v);
  return s.replace(/[\x00-\x1f]/g, " ").slice(0, n);
};

export async function audit(actor: Actor, e: AuditEntry): Promise<void> {
  if (!dbReady()) return;
  const site = actor === "site";
  try {
    const k = await db();
    await k.insertInto("admin_log").values({
      id: newId(), at: now(), by_id: site ? null : actor.id, by_name: site ? "Sito" : actor.name.slice(0, 100), by_level: site ? "site" : actor.level,
      section: e.section.slice(0, 32), action: e.action.slice(0, 40), target: cut(e.target, 200), target_id: cut(e.targetId, 64),
      before_v: cut(e.before, 400), after_v: cut(e.after, 400), details: cut(e.details, 600), ref: cut(e.ref, 64), outcome: e.outcome ?? "done",
    }).execute();
  } catch (err) {
    console.error("registro:", e.section, e.action, String((err as Error)?.message ?? err).slice(0, 200));
  }
}

/** The actor of a session (what lib/revoke's readSession returns). */
export const actorOf = (s: { id: string; name: string; level: string }): Actor => ({ id: s.id, name: s.name, level: s.level });

export type AuditFilter = { by?: string[]; on?: string; from?: string; to?: string; section?: string[]; action?: string[]; outcome?: string[]; requests?: boolean; q?: string; before?: string; limit?: number };

/** Lines newest first, filtered; `before` pages (the `at` of the last line seen). The outcome of a
 *  request is read live from its request, so a line written as "pending" shows how it ended. */
export async function listAudit(f: AuditFilter): Promise<{ rows: AuditRow[]; more: boolean }> {
  const k = await db();
  const limit = Math.min(Math.max(f.limit ?? 200, 1), 5000);
  let q = k.selectFrom("admin_log").selectAll();
  if (f.by?.length) q = q.where("by_id", "in", f.by);
  if (f.on) q = q.where("target_id", "=", f.on);
  if (f.from) q = q.where("at", ">=", f.from);
  if (f.to) q = q.where("at", "<=", f.to);
  if (f.section?.length) q = q.where("section", "in", f.section);
  if (f.action?.length) q = q.where("action", "in", f.action);
  if (f.requests) q = q.where("ref", "is not", null);
  if (f.before) q = q.where("at", "<", f.before);
  if (f.q) {
    const like = `%${f.q.replace(/[%_\\]/g, "").slice(0, 60)}%`;
    q = q.where((w) => w.or([w("target", "like", like), w("by_name", "like", like), w("details", "like", like), w("before_v", "like", like), w("after_v", "like", like)]));
  }
  const raw = await q.orderBy("at", "desc").orderBy("id", "desc").limit(limit + 1).execute();
  const more = raw.length > limit;
  const lines = raw.slice(0, limit);
  // Live state of the requests these lines point to.
  const req = lines.filter((r) => r.ref?.startsWith("req:")).map((r) => r.ref!.slice(4));
  const role = lines.filter((r) => r.ref?.startsWith("role:")).map((r) => r.ref!.slice(5));
  const state = new Map<string, { state: string; who: string | null }>();
  if (req.length) for (const r of await k.selectFrom("admin_requests").select(["id", "state", "who_name"]).where("id", "in", [...new Set(req)]).execute()) state.set(`req:${r.id}`, { state: r.state, who: r.who_name });
  if (role.length) for (const r of await k.selectFrom("role_requests").select(["id", "state", "who_name", "at"]).where("id", "in", [...new Set(role)]).execute()) state.set(`role:${r.id}`, { state: r.state === "approved" ? "approved" : r.state === "pending" ? "pending" : r.state === "cancelled" ? "cancelled" : "denied", who: r.who_name });
  let rows: AuditRow[] = lines.map((r) => {
    const live = r.ref ? state.get(r.ref) : undefined;
    const outcome = r.outcome === "pending" && live ? (live.state === "failed" ? "denied" : live.state === "running" ? "pending" : live.state) : r.outcome;
    return { id: r.id, at: r.at, byId: r.by_id, by: r.by_name, byLevel: r.by_level, section: r.section, action: r.action, target: r.target, targetId: r.target_id,
      before: r.before_v, after: r.after_v, details: r.details, ref: r.ref, outcome, who: r.outcome === "pending" ? live?.who ?? null : null };
  });
  if (f.outcome?.length) rows = rows.filter((r) => f.outcome!.includes(r.outcome));
  return { rows, more };
}

/** Who appears in the Registro (for the "Chi l'ha fatto" filter). */
export async function auditPeople(): Promise<{ id: string; name: string }[]> {
  const k = await db();
  const r = await k.selectFrom("admin_log").select(["by_id", "by_name", "at"]).where("by_id", "is not", null).orderBy("at", "desc").limit(5000).execute();
  const seen = new Map<string, string>();
  for (const x of r) if (!seen.has(x.by_id!)) seen.set(x.by_id!, x.by_name);
  return [...seen].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}

/** A member's name for a Registro line when the page didn't send it (the names the site has seen). */
export async function nameFor(id: string): Promise<string> {
  try {
    const k = await db();
    return (await k.selectFrom("member_names").select("name").where("discord_id", "=", id).executeTakeFirst())?.name ?? id;
  } catch { return id; }
}
