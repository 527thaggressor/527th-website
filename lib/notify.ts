// Direct messages from the bot (design of 6/12/2026): 15-minute reminder, a freed
// seat for the first reserve, an edit with its changelog, a cancelled event, a
// debrief still to do, the editor's rating. Each person switches each kind on or
// off in the profile (lib/db/items.ts prefs). Bot REST only: no gateway.
import type { SquadEvent } from "./data.ts";
import type { Notice } from "./ops.ts";
import type { Prefs } from "./db/items.ts";

const API = "https://discord.com/api/v10";
const SITE = () => process.env.SITE_URL ?? "https://527th.it";
const RED = 0xec1b30, YEL = 0xf3b223, GREY = 0x6b6b6b, GREEN = 0x2e7d4f;

async function bot(path: string, method: string, body?: unknown): Promise<Response | null> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;
  try { return await fetch(`${API}${path}`, { method, headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(8_000) }); }
  catch { return null; }
}

export type Dm = { title: string; text: string; url?: string; color?: number; button?: string };
/** One DM (an embed with a link button). False when the bot can't write to that person (DMs closed). */
export async function dm(user: string, m: Dm): Promise<boolean> {
  const ch = await bot("/users/@me/channels", "POST", { recipient_id: user });
  if (!ch?.ok) return false;
  const { id } = (await ch.json()) as { id: string };
  const r = await bot(`/channels/${id}/messages`, "POST", {
    embeds: [{ title: m.title.slice(0, 256), description: m.text.slice(0, 4000), color: m.color ?? RED, url: m.url }],
    components: m.url ? [{ type: 1, components: [{ type: 2, style: 5, label: m.button ?? "Apri sul sito", url: m.url }] }] : [],
  });
  return !!r?.ok;
}

/** Sends to everyone in the list who hasn't switched that kind off. */
export async function dmMany(users: string[], kind: keyof Prefs, m: Dm) {
  const { prefsOf } = await import("./db/items.ts");
  const ids = [...new Set(users)];
  const prefs = await prefsOf(ids);
  for (const u of ids) if (prefs[u]?.[kind] !== false) await dm(u, m).catch(() => false);
}

const url = (ev: { id: string }, hash = "") => `${SITE()}/it/operazioni/${ev.id}${hash}`;
const when = (iso: string) => new Date(iso).toLocaleString("it-IT", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });

/** An edit of a published event: who's told depends on what changed (Tommy 6/12). */
export async function notifyChange(ev: SquadEvent, kinds: Notice[], touched: string[], text: string) {
  if (!kinds.length) return;
  const { readSignups } = await import("./db/signups.ts");
  const st = await readSignups(ev.id);
  const rows = st.rows.filter((r) => r.rsvp === "yes" || r.rsvp === "maybe" || r.flight || r.reserve);
  const to = rows.filter((r) => kinds.includes("brief") || kinds.includes("time")
    || (kinds.includes("brief-blue") && r.coal !== "red") || (kinds.includes("brief-red") && r.coal === "red")
    || (kinds.includes("flight") && !!r.flight && touched.includes(r.flight))).map((r) => r.id);
  const what = kinds.map((k) => ({ brief: "briefing", "brief-blue": "briefing blu", "brief-red": "briefing rosso", time: "data e ora", flight: "il tuo volo", cancel: "" })[k]).filter(Boolean).join(", ");
  await dmMany(to, "updated", { title: `✏️ Aggiornato · ${ev.title}`, text: `**${text}**\nCambia: ${what}.\n${when(ev.date)}`, url: url(ev), color: YEL });
}

export async function notifyCancel(ev: SquadEvent, editor: string | null) {
  const { readSignups } = await import("./db/signups.ts");
  const st = await readSignups(ev.id);
  const to = st.rows.filter((r) => r.rsvp !== "no").map((r) => r.id);
  await dmMany(editor ? [...to, editor] : to, "cancelled", { title: `❌ Evento cancellato · ${ev.title}`, text: `L'evento del ${when(ev.date)} è stato cancellato.`, url: url(ev), color: GREY });
}

export async function notifyFreed(user: string, ev: SquadEvent, seat: string, until: string) {
  await dmMany([user], "freed", { title: `🟢 Posto libero · ${ev.title}`, text: `Si è liberato **${seat}**. È tenuto per te fino alle ${new Date(until).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" })}: confermalo sul sito, poi è libero per tutti.`, url: url(ev, "#voli"), color: GREEN, button: "Conferma il posto" });
}

/** The editor (or an officer/warrant) moved or removed you (Tommy 6/12). */
export async function notifyMoved(user: string, ev: SquadEvent, by: string, seat: string | null) {
  await dmMany([user], "updated", { title: `🔀 Posto cambiato · ${ev.title}`, text: seat ? `${by} ti ha spostato in **${seat}**.` : `${by} ti ha tolto dal tuo posto (resti tra chi ha risposto).`, url: url(ev, "#voli"), color: YEL });
}

/** The early reminder, 3 hours before (suggested by Ludo, 7/12). */
export async function notifyReminder3h(users: string[], ev: SquadEvent) {
  await dmMany(users, "remind3h", { title: `🗓️ Tra 3 ore · ${ev.title}`, text: `${when(ev.date)}${ev.theatre ? ` · ${ev.theatre}` : ""}`, url: url(ev), color: YEL });
}
export async function notifyReminder(users: string[], ev: SquadEvent) {
  await dmMany(users, "remind", { title: `⏰ Tra 15 minuti · ${ev.title}`, text: `${when(ev.date)}${ev.theatre ? ` · ${ev.theatre}` : ""}`, url: url(ev), color: RED });
}

export async function notifyDebrief(users: string[], ev: SquadEvent, flight: string) {
  await dmMany(users, "debrief", { title: `📝 Debrief da completare · ${flight}`, text: `${ev.title}: il debrief del tuo volo manca ancora. Basta che lo faccia uno del volo.`, url: url(ev, "#debrief"), color: RED, button: "Compila il debrief" });
}

/** A debrief deleted by someone else (the editor or an admin): its author is asked to write it again (Tommy 8/12). */
export async function notifyDebriefDeleted(user: string, ev: SquadEvent, flight: string, by: string) {
  await dmMany([user], "debrief", { title: `🗑️ Debrief eliminato · ${flight}`, text: `${ev.title}: ${by} ha eliminato il debrief che avevi compilato per ${flight}. Va compilato di nuovo.`, url: url(ev, "#debrief"), color: RED, button: "Compila il debrief" });
}

export async function notifyFeedback(editor: string, ev: SquadEvent, flight: string, vote: number, comment?: string) {
  await dmMany([editor], "feedback", { title: `⭐ ${vote}/10 da ${flight} · ${ev.title}`, text: comment || "Nessun commento.", url: url(ev, "#debrief"), color: vote <= 7 ? YEL : GREEN });
}
