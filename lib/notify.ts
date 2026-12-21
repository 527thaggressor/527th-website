// Direct messages from the bot (design of 6/12/2026): 15-minute reminder, a freed
// seat for the first reserve, an edit with its changelog, a cancelled event, a
// debrief still to do, the editor's rating. Each person switches each kind on or
// off in the profile (lib/db/items.ts prefs). Bot REST only: no gateway.
// Each message goes out in the language chosen in the profile (Tommy 8/12/2026).
import type { SquadEvent } from "./data.ts";
import type { Notice } from "./ops.ts";
import type { Prefs, DmKind } from "./db/items.ts";
import { mapName } from "./dcs.ts";

const API = "https://discord.com/api/v10";
const SITE = () => process.env.SITE_URL ?? "https://527th.it";
const RED = 0xec1b30, YEL = 0xf3b223, GREY = 0x6b6b6b, GREEN = 0x2e7d4f;

async function bot(path: string, method: string, body?: unknown): Promise<Response | null> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;
  try { return await fetch(`${API}${path}`, { method, headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(8_000) }); }
  catch { return null; }
}

export type Dm = { title: string; text: string; url?: string; color?: number; button?: string;
  /** Richer embeds ("Iscrizione confermata", Tommy 16/12): header, corner logo, fields, more link buttons. */
  author?: string; logo?: string; fields?: { name: string; value: string; inline?: boolean }[]; links?: { label: string; url: string }[];
  /** Buttons answered by the bot (app/api/discord/interactions), before the link: Modifica volo (Tommy 14/12). */
  actions?: { id: string; label: string; style: 3 | 4 }[] };
/** One DM (an embed with a link button). False when the bot can't write to that person (DMs closed). */
export async function dm(user: string, m: Dm): Promise<boolean> {
  const ch = await bot("/users/@me/channels", "POST", { recipient_id: user });
  if (!ch?.ok) return false;
  const { id } = (await ch.json()) as { id: string };
  const r = await bot(`/channels/${id}/messages`, "POST", {
    embeds: [{ title: m.title.slice(0, 256), description: m.text.slice(0, 4000), color: m.color ?? RED, url: m.url,
      ...(m.author ? { author: { name: m.author, icon_url: m.logo } } : {}), ...(m.logo ? { thumbnail: { url: m.logo } } : {}),
      ...(m.fields?.length ? { fields: m.fields.slice(0, 25).map((f) => ({ name: f.name.slice(0, 256), value: (f.value || "-").slice(0, 1024), inline: f.inline ?? true })) } : {}) }],
    components: m.url || m.actions?.length || m.links?.length ? [{ type: 1, components: [...(m.actions ?? []).map((a) => ({ type: 2, style: a.style, label: a.label, custom_id: a.id })), ...(m.url ? [{ type: 2, style: 5, label: m.button ?? "Apri sul sito", url: m.url }] : []), ...(m.links ?? []).slice(0, 3).map((l) => ({ type: 2, style: 5, label: l.label, url: l.url }))] }] : [],
  });
  return !!r?.ok;
}

/** Sends to everyone in the list who hasn't switched that kind off, each in their own language. */
/** force: sent even to who switched this kind off (a reminder from an admin, Tommy 8/12). */
export async function dmMany(users: string[], kind: DmKind, m: Dm | ((lang: L) => Dm), force = false) {
  const { prefsOf } = await import("./db/items.ts");
  const ids = [...new Set(users)];
  const prefs = await prefsOf(ids);
  for (const u of ids) {
    if (!force && prefs[u]?.[kind] === false) continue;
    const lang: L = prefs[u]?.lang === "en" ? "en" : "it";
    const msg = typeof m === "function" ? m(lang) : m;
    await dm(u, { ...msg, button: msg.button ?? (lang === "en" ? "Open on the site" : "Apri sul sito") }).catch(() => false);
  }
}

type L = "it" | "en";
const url = (ev: { id: string }, lang: L, hash = "") => `${SITE()}/${lang}/operazioni/${ev.id}${hash}`;
const loc = (lang: L) => (lang === "en" ? "en-GB" : "it-IT");
const when = (iso: string, lang: L) => new Date(iso).toLocaleString(loc(lang), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
const place = (ev: SquadEvent, lang: L) => (ev.theatre ? ` · ${mapName(ev.theatre, lang)}` : "");

/** An edit of a published event: who's told depends on what changed (Tommy 6/12). */
export async function notifyChange(ev: SquadEvent, kinds: Notice[], touched: string[], text: string) {
  if (!kinds.length) return;
  const { readSignups } = await import("./db/signups.ts");
  const st = await readSignups(ev.id);
  const rows = st.rows.filter((r) => r.rsvp === "yes" || r.rsvp === "maybe" || r.flight || r.reserve);
  const to = rows.filter((r) => kinds.includes("brief") || kinds.includes("time")
    || (kinds.includes("brief-blue") && r.coal !== "red") || (kinds.includes("brief-red") && r.coal === "red")
    || (kinds.includes("flight") && !!r.flight && touched.includes(r.flight))).map((r) => r.id);
  const WHAT = {
    it: { brief: "briefing", "brief-blue": "briefing blu", "brief-red": "briefing rosso", time: "data e ora", flight: "il tuo volo", cancel: "" },
    en: { brief: "briefing", "brief-blue": "blue briefing", "brief-red": "red briefing", time: "date and time", flight: "your flight", cancel: "" },
  };
  await dmMany(to, "updated", (lang) => {
    const what = kinds.map((k) => WHAT[lang][k]).filter(Boolean).join(", ");
    return lang === "en"
      ? { title: `✏️ Updated · ${ev.title}`, text: `**${text}**\nChanged: ${what}.\n${when(ev.date, lang)}`, url: url(ev, lang), color: YEL }
      : { title: `✏️ Aggiornato · ${ev.title}`, text: `**${text}**\nCambia: ${what}.\n${when(ev.date, lang)}`, url: url(ev, lang), color: YEL };
  });
}

export async function notifyCancel(ev: SquadEvent, editor: string | null) {
  const { readSignups } = await import("./db/signups.ts");
  const st = await readSignups(ev.id);
  const to = st.rows.filter((r) => r.rsvp !== "no").map((r) => r.id);
  await dmMany(editor ? [...to, editor] : to, "cancelled", (lang) => lang === "en"
    ? { title: `❌ Event cancelled · ${ev.title}`, text: `The event of ${when(ev.date, lang)} has been cancelled.`, url: url(ev, lang), color: GREY }
    : { title: `❌ Evento cancellato · ${ev.title}`, text: `L'evento del ${when(ev.date, lang)} è stato cancellato.`, url: url(ev, lang), color: GREY });
}

export async function notifyFreed(user: string, ev: SquadEvent, seat: string, until: string) {
  await dmMany([user], "freed", (lang) => {
    const t = new Date(until).toLocaleTimeString(loc(lang), { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
    return lang === "en"
      ? { title: `🟢 Seat free · ${ev.title}`, text: `**${seat}** is free. It's held for you until ${t} (Italian time): confirm it on the site, then it's open to everyone.`, url: url(ev, lang, "#voli"), color: GREEN, button: "Confirm the seat" }
      : { title: `🟢 Posto libero · ${ev.title}`, text: `Si è liberato **${seat}**. È tenuto per te fino alle ${t}: confermalo sul sito, poi è libero per tutti.`, url: url(ev, lang, "#voli"), color: GREEN, button: "Conferma il posto" };
  });
}

/** "Iscrizione confermata" (Tommy 16/12, version B): the seat you took, with the ATO line in a code block. */
export async function notifyConfirmed(user: string, ev: SquadEvent, opened: import("./db/signups.ts").ExtraFlight[], key: string, slot: number) {
  const { seatInfo } = await import("./ato.ts");
  const s = seatInfo(ev, opened, key, slot);
  if (!s || !ev.op) return;
  const t = Math.floor(Date.parse(ev.date) / 1000), meet = t - 15 * 60;
  const hours = ev.op.hours;
  const logo = `${SITE()}${ev.op.kind === "training" ? "/img/embed-school.png" : "/img/embed-527th.png"}`;
  const brief = ev.op.files.find((f) => f.slot);
  await dmMany([user], "confirm", (lang) => {
    const en = lang === "en";
    const task = [s.task, s.task2].filter(Boolean).join(" / ") + (s.objective ? ` · ${s.objective}` : "");
    const fields = [
      { name: en ? "Flight" : "Volo", value: `${s.flight}${s.lead ? " · Lead" : ""}` },
      { name: en ? "Aircraft" : "Velivolo", value: s.aircraft },
      { name: "Task", value: task },
      ...(s.pack ? [{ name: en ? "Package" : "Pacchetto", value: `${s.pack}${s.mc ? ` · MC ${s.mc}${s.mcMe ? (en ? " (you)" : " (tu)") : ""}` : ""}` }] : []),
      { name: en ? "When" : "Quando", value: `<t:${t}:F>` },
      { name: en ? "Duration" : "Durata", value: hours ? (en ? `${hours} h` : `${String(hours).replace(".", ",")} ${hours === 1 ? "ora" : "ore"}`) : (en ? "Not given" : "Non specificata") },
      { name: en ? "Briefing on Discord" : "Ritrovo su Discord", value: `<t:${meet}:t>` },
    ];
    return {
      author: "527th Aggressor Squadron · Flight Ops", logo, color: GREEN,
      title: `✅ ${en ? "Sign-up confirmed" : "Iscrizione confermata"}`,
      text: `**${ev.title}**\n\`\`\`\n${s.lines.join("\n")}\n\`\`\``,
      fields, url: url(ev, lang), button: en ? "Open the event" : "Apri l'evento",
      links: [{ label: en ? "Add to calendar" : "Aggiungi al calendario", url: `${SITE()}/api/events/${ev.id}/ics?lang=${lang}` },
        ...(brief ? [{ label: en ? "Open the briefing" : "Apri il briefing", url: url(ev, lang, "#file") }] : [])],
    };
  });
}

/** The editor (or an officer/warrant) moved or removed you (Tommy 6/12). */
export async function notifyMoved(user: string, ev: SquadEvent, by: string, seat: string | null) {
  await dmMany([user], "updated", (lang) => lang === "en"
    ? { title: `🔀 Seat changed · ${ev.title}`, text: seat ? `${by} moved you to **${seat}**.` : `${by} took you off your seat (you stay among those who answered).`, url: url(ev, lang, "#voli"), color: YEL }
    : { title: `🔀 Posto cambiato · ${ev.title}`, text: seat ? `${by} ti ha spostato in **${seat}**.` : `${by} ti ha tolto dal tuo posto (resti tra chi ha risposto).`, url: url(ev, lang, "#voli"), color: YEL });
}

/** "Evento da DKS" (Tommy 8/12): said "Ci sono" on the site an hour ago, still no seat on DKS. Sent once. */
export async function notifySeatToTake(user: string, ev: SquadEvent, link: string): Promise<boolean> {
  const { prefsOf } = await import("./db/items.ts");
  const p = (await prefsOf([user]))[user];
  if (p?.updated === false) return true;   // switched off: never asked again
  const lang: L = p?.lang === "en" ? "en" : "it";
  return dm(user, lang === "en"
    ? { title: `🎯 Seat still to take · ${ev.title}`, text: `You said you're coming (${when(ev.date, lang)}${place(ev, lang)}), but you have no seat on DKS yet. The flights are planned there: pick yours and the site follows within 10 minutes.`, url: link, color: YEL, button: "Take your seat on DKS" }
    : { title: `🎯 Posto da prendere · ${ev.title}`, text: `Hai detto che ci sei (${when(ev.date, lang)}${place(ev, lang)}), ma su DKS non hai ancora un posto. I voli si pianificano lì: scegli il tuo e il sito si aggiorna entro 10 minuti.`, url: link, color: YEL, button: "Prendi il posto su DKS" });
}

/** "Posto da scegliere" (Tommy 11/12): confirmed, still no seat; every 24 h until the deadline (lib/seat-nudge.ts). */
export async function notifySeat(user: string, ev: SquadEvent, free: number, deadline: number) {
  await dmMany([user], "seat", (lang) => {
    const by = when(new Date(deadline).toISOString(), lang);
    return lang === "en"
      ? { title: `⚠️ Pick your flight · ${ev.title}`, text: `You confirmed you're coming but you have no seat yet. ${free === 1 ? "There is 1 free seat" : `There are ${free} free seats`}. Pick it by ${by} (Italian time).`, url: url(ev, lang, "#voli"), color: YEL, button: "Pick your flight" }
      : { title: `⚠️ Scegli il tuo ruolo · ${ev.title}`, text: `Hai confermato la presenza ma non hai ancora un posto. ${free === 1 ? "C'è ancora 1 posto libero" : `Ci sono ancora ${free} posti liberi`}. Scegli entro ${by}.`, url: url(ev, lang, "#voli"), color: YEL, button: "Scegli il tuo ruolo" };
  });
}

/** The early reminder, 3 hours before (suggested by Ludo, 7/12). */
export async function notifyReminder3h(users: string[], ev: SquadEvent) {
  await dmMany(users, "remind3h", (lang) => ({ title: `🗓️ ${lang === "en" ? "In 3 hours" : "Tra 3 ore"} · ${ev.title}`, text: `${when(ev.date, lang)}${place(ev, lang)}`, url: url(ev, lang), color: YEL }));
}
export async function notifyReminder(users: string[], ev: SquadEvent) {
  // The muster time, once in the channel reminder (removed 14/12/2026), now in the DM.
  const muster = (lang: L) => (ev.muster ? `\n${lang === "en" ? `Muster on Discord ${ev.muster} minutes before` : `Ritrovo su Discord ${ev.muster} minuti prima`} (<t:${Math.floor(Date.parse(ev.date) / 1000) - ev.muster * 60}:t>).` : "");
  await dmMany(users, "remind", (lang) => ({ title: `⏰ ${lang === "en" ? "In 15 minutes" : "Tra 15 minuti"} · ${ev.title}`, text: `${when(ev.date, lang)}${place(ev, lang)}${muster(lang)}`, url: url(ev, lang), color: RED }));
}

export async function notifyDebrief(users: string[], ev: SquadEvent, flight: string, force = false) {
  await dmMany(users, "debrief", (lang) => lang === "en"
    ? { title: `📝 Debrief to complete · ${flight}`, text: `${ev.title}: your flight's debrief is still missing. One pilot of the flight is enough.`, url: url(ev, lang, "#debrief"), color: RED, button: "Fill in the debrief" }
    : { title: `📝 Debrief da completare · ${flight}`, text: `${ev.title}: il debrief del tuo volo manca ancora. Basta che lo faccia uno del volo.`, url: url(ev, lang, "#debrief"), color: RED, button: "Compila il debrief" }, force);
}

/** A debrief deleted by someone else (the editor or an admin): its author is asked to write it again (Tommy 8/12). */
export async function notifyDebriefDeleted(user: string, ev: SquadEvent, flight: string, by: string) {
  await dmMany([user], "debrief", (lang) => lang === "en"
    ? { title: `🗑️ Debrief deleted · ${flight}`, text: `${ev.title}: ${by} deleted the debrief you wrote for ${flight}. It needs to be filled in again.`, url: url(ev, lang, "#debrief"), color: RED, button: "Fill in the debrief" }
    : { title: `🗑️ Debrief eliminato · ${flight}`, text: `${ev.title}: ${by} ha eliminato il debrief che avevi compilato per ${flight}. Va compilato di nuovo.`, url: url(ev, lang, "#debrief"), color: RED, button: "Compila il debrief" });
}

export async function notifyFeedback(editor: string, ev: SquadEvent, flight: string, vote: number, comment?: string) {
  await dmMany([editor], "feedback", (lang) => ({ title: `⭐ ${vote}/10 ${lang === "en" ? "from" : "da"} ${flight} · ${ev.title}`, text: comment || (lang === "en" ? "No comment." : "Nessun commento."), url: url(ev, lang, "#debrief"), color: vote <= 7 ? YEL : GREEN }));
}

/** "Modifica volo" (Tommy 14/12): who opened a dynamic flight asks the editor to change aircraft or task. Always sent. */
export async function notifyFlightReq(editor: string, ev: SquadEvent, reqId: string, r: { byName: string; label: string; from: { aircraft: string; task: string; task2?: string }; aircraft: string; task: string; task2?: string; why?: string }) {
  const tk = (x: { task: string; task2?: string }) => [x.task, x.task2].filter(Boolean).join(" / ");
  const chg = (lang: L) => [r.aircraft !== r.from.aircraft ? `${r.from.aircraft} → **${r.aircraft}**` : "", tk(r) !== tk(r.from) ? `${tk(r.from)} → **${tk(r)}**` : ""].filter(Boolean).join(" · ") || (lang === "en" ? "no change" : "nessun cambio");
  await dmMany([editor], "updated", (lang) => ({
    title: lang === "en" ? `⚠️ Change request · ${r.label}` : `⚠️ Richiesta di modifica · ${r.label}`,
    text: `${lang === "en" ? `${r.byName} asks to change the flight in **${ev.title}**:` : `${r.byName} chiede di cambiare il volo in **${ev.title}**:`}\n${chg(lang)}${r.why ? `\n«${r.why}»` : ""}`,
    url: url(ev, lang, "#voli"), color: YEL, button: lang === "en" ? "Open the event" : "Apri l'evento",
    actions: [{ id: `fr:ok:${ev.id}:${reqId}`, label: lang === "en" ? "Approve" : "Approva", style: 3 }, { id: `fr:no:${ev.id}:${reqId}`, label: lang === "en" ? "Reject" : "Rifiuta", style: 4 }],
  }), true);
}
/** The flight changed (approved request, or changed by the editor/staff): to the others in it. `missing`: who hasn't got the new aircraft. */
export async function notifyFlightChanged(users: string[], ev: SquadEvent, label: string, from: { aircraft: string; task: string }, to: { aircraft: string; task: string }, missing: string[] = []) {
  for (const u of users) await dmMany([u], "updated", (lang) => ({
    title: lang === "en" ? `✈️ Your flight changed · ${label}` : `✈️ Il tuo volo è cambiato · ${label}`,
    text: (lang === "en" ? `${ev.title}: now ${to.aircraft} · ${to.task} (was ${from.aircraft} · ${from.task}). Your seat stays yours.` : `${ev.title}: ora ${to.aircraft} · ${to.task} (prima ${from.aircraft} · ${from.task}). Il posto resta tuo.`)
      + (missing.includes(u) ? (lang === "en" ? ` You don't have the ${to.aircraft} in your modules: if you can't fly it, leave the seat and pick another one.` : ` Non hai l'${to.aircraft} tra i tuoi moduli: se non puoi volarlo, lascia il posto e scegline un altro.`) : ""),
    url: url(ev, lang, "#voli"), color: YEL,
  }));
}
/** The editor answered a request: to who asked. */
export async function notifyFlightReqDone(user: string, ev: SquadEvent, label: string, ok: boolean, by: string) {
  await dmMany([user], "updated", (lang) => ({
    title: lang === "en" ? `${ok ? "✅ Approved" : "❌ Rejected"} · ${label}` : `${ok ? "✅ Approvata" : "❌ Rifiutata"} · ${label}`,
    text: lang === "en" ? `${by} ${ok ? "approved" : "rejected"} your change of aircraft/task in ${ev.title}.` : `${by} ha ${ok ? "approvato" : "rifiutato"} il cambio di aereo/task in ${ev.title}.`,
    url: url(ev, lang, "#voli"), color: ok ? GREEN : GREY,
  }), true);
}
