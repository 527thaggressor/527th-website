// Changes of level and blocks that need a second yes (Tommy, 6/12/2026):
//   - making or removing an officer or a warrant officer, or blocking an officer
//     (by mail to the 527 address until 9/12/2026): a request in the officers' channel
//     Oberkommando (env DISCORD_OFFICERS_CHANNEL_ID), confirmed by another officer
//     in Pannello admin > Permessi;
//   - everything else (aggressor, cadet, guest, blocks of warrants and below) at once.
// A super admin (env SUPER_ADMINS) makes the same requests and can confirm his own.
import { createHash, randomBytes } from "node:crypto";
import { db, newId, now } from "./db/index.ts";
import { savePermission } from "./permissions.ts";
import { isSuper } from "./role-policy.ts";
import { mailReady, mailTo, sendMail } from "./mail.ts";

import type { Via, Change } from "./role-policy.ts";
export { policy } from "./role-policy.ts";
export type RoleRequest = { id: string; targetId: string; targetName: string; from: string | null; to: string | null; blocked: boolean; via: Via; by: string; byId: string; at: string; state: string; who: string | null; done: string | null };

export const EXPIRES_H = 48;
const LABEL: Record<string, string> = { officer: "Officer", warrant: "Warrant Officer", aggressor: "Aggressor", cadet: "Cadetto", guest: "Ospite", showcase: "Showcase" };
export const label = (l: string | null | undefined) => (l ? LABEL[l] ?? l : "nessun ruolo");
const hash = (t: string) => createHash("sha256").update(t).digest("hex");

const row = (r: { id: string; target_id: string; target_name: string; from_level: string | null; to_level: string | null; blocked: number; via: string; by_name: string; by_id: string; at: string; state: string; who_name: string | null; done_at: string | null }): RoleRequest => ({
  id: r.id, targetId: r.target_id, targetName: r.target_name, from: r.from_level, to: r.to_level, blocked: Number(r.blocked) === 1, via: r.via as Via,
  by: r.by_name, byId: r.by_id, at: r.at, state: expired(r) ? "expired" : r.state, who: r.who_name, done: r.done_at,
});
// Requests waiting never expire (Tommy, 8/12/2026): EXPIRES_H stays only for the old mail links.
const expired = (_r: { state: string; at: string }) => false;

export async function listRequests(): Promise<RoleRequest[]> {
  const k = await db();
  return (await k.selectFrom("role_requests").selectAll().orderBy("at", "desc").limit(300).execute()).map(row);
}

/** Register line for a change made at once (no confirmation needed), so the
 *  register shows everything that happened and who did it. */
export async function logDirect(target: { id: string; name: string }, from: string | null, to: string | null, c: Change, by: { id: string; name: string }) {
  const k = await db(), at = now();
  await k.insertInto("role_requests").values({ id: newId(), target_id: target.id, target_name: target.name, from_level: from, to_level: to, level: c.level, blocked: c.blocked ? 1 : 0, note: c.note, via: "direct", token_hash: null, by_id: by.id, by_name: by.name, at, state: "applied", who_name: by.name, done_at: at }).execute();
}

export const officersChannel = () => !!(process.env.DISCORD_BOT_TOKEN && process.env.DISCORD_OFFICERS_CHANNEL_ID);
export async function toOfficers(body: object): Promise<boolean> {
  const bot = process.env.DISCORD_BOT_TOKEN, ch = process.env.DISCORD_OFFICERS_CHANNEL_ID;
  if (!bot || !ch) return false;
  const r = await fetch(`https://discord.com/api/v10/channels/${ch}/messages`, { method: "POST", headers: { Authorization: `Bot ${bot}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return !!r?.ok;
}

/** Saves the request and sends the mail or the Discord message. "mail-off" when the mail is not set up. */
export async function createRequest(via: "mail" | "discord", target: { id: string; name: string }, from: string | null, to: string | null, c: Change, by: { id: string; name: string }, site: string): Promise<{ id: string; sent: boolean } | "mail-off"> {
  if (via === "mail" && !mailReady()) return "mail-off";
  const k = await db();
  const id = newId(), token = via === "mail" ? randomBytes(24).toString("base64url") : null, at = now();
  await k.transaction().execute(async (t) => {
    // A new request for the same member replaces the one still waiting.
    await t.updateTable("role_requests").set({ state: "replaced", done_at: at }).where("target_id", "=", target.id).where("state", "=", "pending").execute();
    await t.insertInto("role_requests").values({ id, target_id: target.id, target_name: target.name, from_level: from, to_level: to, level: c.level, blocked: c.blocked ? 1 : 0, note: c.note, via, token_hash: token ? hash(token) : null, by_id: by.id, by_name: by.name, at, state: "pending", who_name: null, done_at: null }).execute();
  });
  const what = from !== to ? `da **${label(from)}** a **${label(to)}**` : c.blocked ? "**bloccato** sul sito" : "**sbloccato** sul sito";
  if (via === "mail") {
    const url = `${site}/api/zone/roles/confirm?t=${token}`;
    const sent = await sendMail(mailTo(), `527th · Conferma: ${target.name} ${from !== to ? label(to) : c.blocked ? "bloccato" : "sbloccato"}`, {
      kicker: "Sito · richiesta di conferma",
      title: to === "officer" && from !== to ? "Nuovo officer sul sito" : from === "officer" && from !== to ? "Officer rimosso dal sito" : "Officer bloccato sul sito",
      lines: [`**${by.name}** ha chiesto di cambiare **${target.name}** ${what}.`, "Il cambio vale solo dopo la conferma da questo indirizzo."],
      facts: [["Pilota", target.name], ["Da", label(from)], ["A", from !== to ? label(to) : c.blocked ? "bloccato" : "sbloccato"], ["Richiesta", new Date(at).toLocaleString("it-IT", { timeZone: "Europe/Rome", dateStyle: "short", timeStyle: "short" }) + " (ora di Roma)"], ["Scade", `tra ${EXPIRES_H} ore`]],
      buttons: [{ label: "Apri la richiesta", url, main: true }],
      foot: "Il link apre una pagina del sito con i pulsanti Conferma e Rifiuta. Se non sai di cosa si tratta, rifiuta: non cambia niente.",
    });
    return { id, sent };
  }
  const sent = await toOfficers({
    content: `🎖️ **${by.name}** chiede di cambiare **${target.name}** ${what}. Serve la conferma di un altro officer${isSuper(by.id) ? " (o di chi l'ha chiesta: super admin)" : ""}.`,
    components: [{ type: 1, components: [{ type: 2, style: 5, label: "Apri la richiesta sul sito", url: `${site}/it/zona/admin#permessi` }] }],
  });
  return { id, sent };
}

type Decided = { ok: true; request: RoleRequest } | { ok: false; error: "not-found" | "done" | "expired" | "self" };

async function decide(where: { id?: string; tokenHash?: string }, approve: boolean, who: { id?: string; name: string }): Promise<Decided> {
  const k = await db();
  let q = k.selectFrom("role_requests").selectAll();
  q = where.id ? q.where("id", "=", where.id) : q.where("token_hash", "=", where.tokenHash!);
  const r = await q.executeTakeFirst();
  if (!r) return { ok: false, error: "not-found" };
  if (r.state !== "pending") return { ok: false, error: "done" };
  if (expired(r)) return { ok: false, error: "expired" };
  if (who.id && who.id === r.by_id && !isSuper(who.id)) return { ok: false, error: "self" };
  if (approve) await savePermission(r.target_id, { level: r.level, blocked: Number(r.blocked) === 1, note: r.note }, `${r.by_name} + ${who.name}`);
  const done = now();
  await k.updateTable("role_requests").set({ state: approve ? "approved" : "denied", who_name: who.name, done_at: done, token_hash: null }).where("id", "=", r.id).execute();
  return { ok: true, request: row({ ...r, state: approve ? "approved" : "denied", who_name: who.name, done_at: done }) };
}

/** Another officer, from the admin panel (requests that went to Oberkommando). */
export async function decideByOfficer(id: string, approve: boolean, who: { id: string; name: string }): Promise<Decided> {
  const k = await db();
  const r = await k.selectFrom("role_requests").select("via").where("id", "=", id).executeTakeFirst();
  if (!r || r.via !== "discord") return { ok: false, error: "not-found" };
  const d = await decide({ id }, approve, who);
  if (d.ok) await toOfficers({ content: `${approve ? "✅" : "❌"} **${who.name}** ha ${approve ? "confermato" : "rifiutato"}: **${d.request.targetName}** ${d.request.from !== d.request.to ? `da ${label(d.request.from)} a ${label(d.request.to)}` : d.request.blocked ? "bloccato" : "sbloccato"} (chiesto da ${d.request.by}).` });
  return d;
}

/** Who asked takes back a request still waiting (Tommy, 9/12/2026): "cancelled", nothing changes. */
export async function cancelRequest(id: string, by: { id: string; name: string }): Promise<Decided> {
  const k = await db();
  const r = await k.selectFrom("role_requests").selectAll().where("id", "=", id).executeTakeFirst();
  if (!r) return { ok: false, error: "not-found" };
  if (r.state !== "pending") return { ok: false, error: "done" };
  if (r.by_id !== by.id) return { ok: false, error: "self" };
  const done = now();
  await k.updateTable("role_requests").set({ state: "cancelled", who_name: by.name, done_at: done, token_hash: null }).where("id", "=", id).where("state", "=", "pending").execute();
  const d = row({ ...r, state: "cancelled", who_name: by.name, done_at: done });
  await toOfficers({ content: `↩️ **${by.name}** ha annullato la sua richiesta: **${d.targetName}** ${d.from !== d.to ? `da ${label(d.from)} a ${label(d.to)}` : d.blocked ? "bloccato" : "sbloccato"}.` });
  return { ok: true, request: d };
}

/** From the link in the mail: whoever reads the 527 mailbox confirms. */
export const decideByMail = (token: string, approve: boolean) => decide({ tokenHash: hash(token) }, approve, { name: "mail 527" });

export async function requestByToken(token: string): Promise<RoleRequest | null> {
  const k = await db();
  const r = await k.selectFrom("role_requests").selectAll().where("token_hash", "=", hash(token)).executeTakeFirst();
  return r ? row(r) : null;
}
