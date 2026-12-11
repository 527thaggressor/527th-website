// Our events on Discord, in the shape of the DKS bot announcements the Flying
// Donkeys use (Tommy, 6/12/2026): the embed of lib/embed.ts plus buttons to
// answer (Ci sono / Forse / Non ci sono) and a menu to take a seat, all
// handled by /api/discord/interactions with no bot running all the time.
//
// The post goes out when an event is published and is edited at every sign-up
// (site or Discord), change or cancellation. The same event also appears in the
// server's Events tab (Discord scheduled event), and the sync sends a reminder
// before the muster. Channels: lib/discord-channels.ts (one or more per event, 7/12);
// bot: DISCORD_BOT_TOKEN.
import type { SquadEvent } from "./data.ts";
import type { SignupState } from "./db/signups.ts";
import { testerOnly } from "./dcs.ts";
import type { EventMeta } from "./db/events.ts";
import { compose } from "./signup-view.ts";
import { eventEmbed, opEmbed, type Embed, type SeatGroups } from "./embed.ts";
import { formatPosition } from "./callsign.ts";
import { botEmoji, type EmojiMap } from "./discord-emoji.ts";

const API = "https://discord.com/api/v10";
const SITE = () => process.env.SITE_URL ?? "https://527th.it";
const GREY = 0x6b6b6b;
/** Posts go out at most this many days ahead: a repeated series doesn't flood the channel, the sync posts the rest in time. */
export const ANNOUNCE_DAYS = 10;

/** Published and past its scheduled publication time (Crea evento > Pubblica > Programmata). */
export const isLive = (e: { published: boolean; event: SquadEvent }, now = Date.now()) => e.published && !(e.event.op?.publishAt && Date.parse(e.event.op.publishAt) > now);

/** The event as it stands with the sign-ups made on the site and on Discord. */
export function withSignups(ev: SquadEvent, st: SignupState): SquadEvent {
  const { flights, rsvp, reserves } = compose(ev, st);
  return {
    ...ev, rsvp, reserves,
    flights: flights.map((f) => ({ name: f.name, number: f.number, aircraft: f.aircraft, task: f.task, size: f.size, pilots: f.slots.map((s) => (s.pilot ? (s.aircraft && s.aircraft !== f.aircraft ? `${s.pilot} (${s.aircraft})` : s.pilot) : "")) })),
  };
}

type Button = { type: 2; style: 1 | 2 | 3 | 4 | 5; label: string; custom_id?: string; url?: string; emoji?: { name: string; id?: string } };
type Select = { type: 3; custom_id: string; placeholder: string; options: { label: string; value: string; description?: string }[] };
export type Row = { type: 1; components: (Button | Select)[] };

const L = {
  it: { yes: "Ci sono", maybe: "Forse", no: "Non ci sono", site: "Apri sul sito", seat: "Prendi un posto in un volo…", leave: "Lascia il posto", dynamic: "Apri un volo sul sito", cancelled: "ANNULLATO" },
  en: { yes: "Attending", maybe: "Maybe", no: "Not attending", site: "Open on the site", seat: "Take a seat in a flight…", leave: "Leave my seat", dynamic: "Open a flight on the site", cancelled: "CANCELLED" },
};

/** Embed + buttons for the announcement. A cancelled or past event keeps the embed, without buttons. */
export function announcement(ev: SquadEvent, st: SignupState, lang: "it" | "en" = "it", now = Date.now(), emoji: EmojiMap = {}, groups: SeatGroups = []): { embeds: Embed[]; components: Row[] } {
  if (ev.op) return opAnnouncement(ev, st, lang, now, emoji, groups);
  const t = L[lang];
  const full = withSignups(ev, st);
  const embed = eventEmbed(full, SITE(), lang);
  embed.fields = embed.fields.slice(0, 25).map((f) => ({ ...f, value: f.value.length > 1024 ? `${f.value.slice(0, 1020)}…` : f.value }));
  const url = `${SITE()}/${lang}/operazioni/${ev.id}`;
  if (ev.cancelled) return { embeds: [{ ...embed, title: `❌ ${t.cancelled} · ${ev.title}`, color: GREY }], components: [] };
  if (Date.parse(ev.date) + (ev.minutes ?? 120) * 60_000 < now) return { embeds: [embed], components: [{ type: 1, components: [{ type: 2, style: 5, label: t.site, url }] }] };
  const rows: Row[] = [{
    type: 1, components: [
      { type: 2, style: 3, label: t.yes, custom_id: `ev:yes:${ev.id}` },
      { type: 2, style: 2, label: t.maybe, custom_id: `ev:maybe:${ev.id}` },
      { type: 2, style: 4, label: t.no, custom_id: `ev:no:${ev.id}` },
      { type: 2, style: 5, label: ev.mode === "dynamic" ? t.dynamic : t.site, url },
    ],
  }];
  // Free seats, up to Discord's 25 options (24 + "leave").
  const { flights } = compose(ev, st);
  const free = flights.flatMap((f) => f.slots.flatMap((s, i) => (s.pilot ? [] : [{
    label: `${formatPosition(f.name, f.number, i + 1)} · ${f.aircraft}`.slice(0, 100), value: `${f.key}:${i}`, description: f.task.slice(0, 100),
  }]))).slice(0, 24);
  if (free.length) rows.push({ type: 1, components: [{ type: 3, custom_id: `ev:seat:${ev.id}`, placeholder: t.seat, options: [...free, { label: t.leave, value: "leave" }] }] });
  return { embeds: [embed], components: rows };
}

/** v2 events: seats are taken only on the site (Tommy 6/12): three answer buttons, then links
 *  to choose the seat, add this event to the calendar and open the mission files. */
const L2 = {
  it: { seat: "Scegli il posto", cal: "Aggiungi al calendario", files: "File di missione", agenda: "Ordine del giorno" },
  en: { seat: "Choose your seat", cal: "Add to calendar", files: "Mission files", agenda: "Agenda" },
};
/** A bot emoji "<:name:id>" as a button emoji. */
const btnEmoji = (e?: string) => { const m = e?.match(/^<:(\w+):(\d+)>$/); return m ? { emoji: { name: m[1], id: m[2] } } : {}; };
export function opAnnouncement(ev: SquadEvent, st: SignupState, lang: "it" | "en" = "it", now = Date.now(), emoji: EmojiMap = {}, groups: SeatGroups = []): { embeds: Embed[]; components: Row[] } {
  const t = L[lang], t2 = L2[lang];
  const embed = opEmbed(ev, st, SITE(), lang, emoji, groups);
  const url = `${SITE()}/${lang}/operazioni/${ev.id}`;
  if (ev.cancelled) return { embeds: [{ ...embed, title: `❌ ${t.cancelled} · ${ev.title}`, color: GREY }], components: [] };
  const end = Date.parse(ev.date) + (ev.op!.hours ?? 6) * 3600_000;
  const links: Button[] = [
    { type: 2, style: 5, label: ev.op!.kind === "meeting" ? t2.agenda : t2.seat, url: `${url}#voli` },
    { type: 2, style: 5, label: t2.cal, url: `${SITE()}/api/events/${ev.id}/ics?lang=${lang}` },
    ...(ev.op!.files.length ? [{ type: 2 as const, style: 5 as const, label: t2.files, url: `${url}#file` }] : []),
  ];
  if (end < now) return { embeds: [embed], components: [{ type: 1, components: [{ type: 2, style: 5, label: t.site, url }] }] };
  // From DKS: seats are taken there; our post only links to it (no answer buttons, they'd be overwritten by DKS).
  if (ev.op!.dks) return { embeds: [embed], components: [{ type: 1, components: [
    { type: 2, style: 5, label: lang === "en" ? "Take your seat on DKS" : "Prendi il posto su DKS", url: ev.op!.dks.link },
    { type: 2, style: 5, label: t.site, url }, links[1],
  ] }] };
  return { embeds: [embed], components: [
    { type: 1, components: [{ type: 2, style: 3, label: t.yes, custom_id: `ev:yes:${ev.id}`, ...btnEmoji(emoji.f_yes) }, { type: 2, style: 2, label: t.maybe, custom_id: `ev:maybe:${ev.id}`, ...btnEmoji(emoji.f_maybe) }, { type: 2, style: 4, label: t.no, custom_id: `ev:no:${ev.id}`, ...btnEmoji(emoji.f_no) }] },
    { type: 1, components: links },
  ] };
}

/** On Discord the names are the members' full server nicknames ("141 | {527th} iena er beduino"), as Discord
 *  shows them (Tommy 8/12); the site keeps its own names. From the members copy the sync refreshes every 10 min. */
export async function withDiscordNames(st: SignupState): Promise<SignupState> {
  try {
    const { readSnapshot } = await import("./db/snapshots.ts");
    const snap = await readSnapshot("discord.members");
    if (!snap) return st;
    const { fromRoles } = await import("./discord.ts");
    const list = JSON.parse(snap.data) as { nick?: string | null; roles?: string[]; user: { id: string; global_name?: string | null; username: string } }[];
    const nick = new Map(list.map((m) => [m.user.id, m.nick || m.user.global_name || m.user.username]));
    // The squadron level too, for the "Aggressor presenti" counter (Tommy 9/12).
    const lvl = new Map(list.map((m) => [m.user.id, fromRoles(m.roles).level]));
    return { ...st, rows: st.rows.map((r) => ({ ...r, name: nick.get(r.id) ?? r.name, lvl: lvl.get(r.id) })) };
  } catch { return st; }
}

// ——— Discord REST ———

async function bot(path: string, method: string, body?: unknown): Promise<Response | null> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;
  try {
    return await fetch(`${API}${path}`, { method, headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(8_000) });
  } catch { return null; }
}

const imageUrl = (ev: SquadEvent) => (ev.image ? (/^https?:/.test(ev.image) ? ev.image : `${SITE()}${ev.image}`) : undefined);

/** The server's Events tab: an "external" event with the server as place. Needs the bot's Manage Events permission. */
function guildEventBody(ev: SquadEvent) {
  const start = new Date(ev.date), end = new Date(+start + (ev.minutes ?? 120) * 60_000);
  return {
    name: ev.title.slice(0, 100), privacy_level: 2, entity_type: 3,
    entity_metadata: { location: (ev.server || "DCS World").slice(0, 100) },
    scheduled_start_time: start.toISOString(), scheduled_end_time: end.toISOString(),
    description: [ev.brief, `${SITE()}/it/operazioni/${ev.id}`].filter(Boolean).join("\n\n").slice(0, 1000),
  };
}

/** The announcements of an event, one per channel; older events kept the first one in channel/message/removed. */
export function postsOf(meta: EventMeta): Record<string, { message?: string; removed?: boolean; thread?: string }> {
  if (meta.posts) return { ...meta.posts };
  return meta.channel ? { [meta.channel]: { message: meta.message, removed: meta.removed } } : {};
}
/** Some channel of the event still waits for its first post (not deleted by hand). */
export const pendingPost = (meta: EventMeta, targets: string[]) => { const p = postsOf(meta); return targets.some((c) => !p[c]?.message && !p[c]?.removed); };

/** Posts or edits the announcements (one per chosen channel) and the server event of a site event. Quiet when Discord isn't set up. */
export async function refreshAnnouncement(id: string, o: { force?: boolean } = {}): Promise<{ posted: boolean; error?: string }> {
  const guild = process.env.DISCORD_GUILD_ID;
  if (!process.env.DISCORD_BOT_TOKEN || !process.env.DATABASE_URL) return { posted: false, error: "not-configured" };
  const [{ getEvent, setEventMeta }, { readSignups }, { listChannels, targetsOf, eventChannels }] = await Promise.all([import("./db/events.ts"), import("./db/signups.ts"), import("./discord-channels.ts")]);
  const stored = await getEvent(id);
  if (!stored) return { posted: false, error: "not-found" };
  const { meta } = stored;
  // Missions imported from an old Tacview (Pannello admin) are never announced.
  if (meta.imported) return { posted: false };
  // Testers' events (Tommy 11/12): never on Discord.
  if (testerOnly(stored.event)) { if (Object.keys(postsOf(meta)).length) await withdraw(id, meta); return { posted: false }; }
  const ev = { ...stored.event, image: imageFor(stored) };
  // Unpublished (back to draft): the posts and the server event go away.
  if (!stored.published) { await withdraw(id, meta); return { posted: false }; }
  // Scheduled publication not reached yet: nothing on Discord until then (the sync posts it).
  if (!isLive(stored)) return { posted: false };
  // "Evento da DKS" (Tommy 8/12): the DKS bot announces it; ours only if the editor said so, and never
  // in the channels where the DKS bot already posts the op.
  const dks = ev.op?.dks;
  if (dks && !dks.announce) { if (Object.keys(postsOf(meta)).length) await withdraw(id, meta); return { posted: false }; }
  const targets = targetsOf(ev.op?.channels, eventChannels(await listChannels())).filter((c) => !dks?.botChannels?.includes(c));
  if (!targets.length) return { posted: false, error: "not-configured" };
  const st = await readSignups(id);
  const msg = announcement(ev, ev.op ? await withDiscordNames(st) : st, "it", Date.now(), ev.op ? await botEmoji() : {}, ev.op ? await seatGroups() : []);
  const posts = postsOf(meta);
  const tooEarly = !o.force && Date.parse(ev.date) - Date.now() > ANNOUNCE_DAYS * 864e5;
  let posted = false, error: string | undefined, removedAll = true;
  // Once posted, each announcement is only ever edited. Deleted by hand on Discord (404): it stays
  // deleted (no new post at the next change); the editor can put it back with "Ripubblica" (force).
  for (const ch of targets) {
    const p = posts[ch] ?? {};
    let ok = false;
    if (p.message) {
      const r = await bot(`/channels/${ch}/messages/${p.message}`, "PATCH", msg);
      if (r?.ok) ok = true;
      else if (r?.status === 404) posts[ch] = { removed: true };
      else { error = `edit ${r?.status ?? "network"}`; continue; }
    }
    if (!ok && !tooEarly && (o.force || !posts[ch]?.removed)) {
      const r = await bot(`/channels/${ch}/messages`, "POST", { ...msg, allowed_mentions: { parse: [] } });
      if (r?.ok) { posts[ch] = { message: ((await r.json()) as { id: string }).id }; ok = true; }
      else error = `post ${r?.status ?? "network"}`;
    }
    if (ok) posted = true;
    // Thread under the announcement (editor's choice, Tommy 7/12): opened once; if someone deletes it on
    // Discord it isn't opened again. Renamed with the event.
    const m = posts[ch];
    if (ok && m?.message && ev.op?.thread && !m.thread) {
      const r = await bot(`/channels/${ch}/messages/${m.message}/threads`, "POST", { name: threadName(ev.title), auto_archive_duration: 10080 });
      if (r?.ok) m.thread = ((await r.json()) as { id: string }).id;
      else if (r?.status === 400 && ((await r.json().catch(() => ({}))) as { code?: number }).code === 160004) m.thread = m.message;   // already has one (thread id = message id)
      else error ??= `thread ${r?.status ?? "network"}`;
    } else if (ok && m?.thread && ev.op?.thread && meta.title !== ev.title && meta.title) {
      await bot(`/channels/${m.thread}`, "PATCH", { name: threadName(ev.title) });
    }
    if (!posts[ch]?.removed) removedAll = false;
  }
  // A channel the editor took off the list: its announcement goes away.
  for (const [ch, p] of Object.entries(posts)) {
    if (targets.includes(ch)) continue;
    if (p.message) await bot(`/channels/${ch}/messages/${p.message}`, "DELETE");
    delete posts[ch];
  }
  const first = targets.find((c) => posts[c]?.message);
  await setEventMeta(id, { posts, title: ev.title, channel: first, message: first ? posts[first].message : undefined, removed: undefined });
  if (!posted && !error && removedAll) error = "removed";
  // Server Events tab (our server only): created once, then kept in step; cancelled with the event.
  if (guild && Date.parse(ev.date) > Date.now()) {
    if (meta.guildEvent) {
      await bot(`/guilds/${guild}/scheduled-events/${meta.guildEvent}`, "PATCH", ev.cancelled ? { status: 4 } : guildEventBody(ev));
    } else if (!ev.cancelled) {
      const img = await imageData(ev);
      const r = await bot(`/guilds/${guild}/scheduled-events`, "POST", { ...guildEventBody(ev), ...(img ? { image: img } : {}) });
      if (r?.ok) await setEventMeta(id, { guildEvent: ((await r.json()) as { id: string }).id });
    }
  }
  return { posted, error };
}

const threadName = (t: string) => (t.length > 100 ? `${t.slice(0, 99)}…` : t);

/** Removes the posts and the server event (event deleted or back to draft). */
export async function withdraw(id: string, meta?: EventMeta) {
  const guild = process.env.DISCORD_GUILD_ID;
  for (const [ch, p] of Object.entries(postsOf(meta ?? {}))) if (p.message) await bot(`/channels/${ch}/messages/${p.message}`, "DELETE");
  if (meta?.guildEvent && guild) await bot(`/guilds/${guild}/scheduled-events/${meta.guildEvent}`, "DELETE");
  if (process.env.DATABASE_URL) {
    try { await (await import("./db/events.ts")).setEventMeta(id, { channel: undefined, message: undefined, guildEvent: undefined, posts: undefined }); } catch { /* deleted already */ }
  }
}

// The wizard's picture is kept in the draft and served by /api/events/<id>/image.
const imageFor = (s: { id: string; draft: Record<string, unknown>; event: SquadEvent; at: string }) =>
  typeof s.draft.image === "string" && s.draft.image.startsWith("data:") ? `/api/events/${s.id}/image?v=${Date.parse(s.at)}` : s.event.image;

async function imageData(ev: SquadEvent): Promise<string | null> {
  const url = imageUrl(ev);
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(6_000) });
    const type = r.headers.get("content-type") ?? "";
    if (!r.ok || !/^image\/(png|jpe?g|gif|webp)/.test(type)) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    return buf.length < 7_000_000 ? `data:${type};base64,${buf.toString("base64")}` : null;
  } catch { return null; }
}

/** Sync job: one reminder per event, an hour before the start (with the muster time), tagging who said yes. */
export async function sendReminders(now = Date.now()): Promise<number> {
  if (!process.env.DISCORD_BOT_TOKEN) return 0;
  const [{ listEvents, setEventMeta }, { readSignups }, { listChannels, targetsOf, eventChannels }] = await Promise.all([import("./db/events.ts"), import("./db/signups.ts"), import("./discord-channels.ts")]);
  const channels = eventChannels(await listChannels());
  if (!channels.length) return 0;
  let sent = 0;
  for (const e of await listEvents()) {
    const start = Date.parse(e.event.date), left = (start - now) / 60_000;
    if (!isLive(e)) continue;
    // DM 3 hours before to who said yes (suggested by Ludo, 7/12); not when published less than 3 h ahead.
    const remind = e.event.op?.dks?.remind !== false;   // "Evento da DKS": the editor may leave the DM reminders off
    if (remind && e.published && !e.event.cancelled && !e.meta.dm3h && left > 165 && left <= 180) {
      await setEventMeta(e.id, { dm3h: new Date(now).toISOString() });
      const st = await readSignups(e.id);
      try { await (await import("./notify.ts")).notifyReminder3h(st.rows.filter((r) => r.rsvp === "yes" && /^\d{15,21}$/.test(r.id)).map((r) => r.id), e.event); } catch { /* bot down */ }
    }
    // DM 15 minutes before to who said yes (each can switch it off in the profile); the sync runs every 10 minutes.
    if (remind && e.published && !e.event.cancelled && !e.meta.dm15 && left > 0 && left <= 25) {
      await setEventMeta(e.id, { dm15: new Date(now).toISOString() });
      const st = await readSignups(e.id);
      try { await (await import("./notify.ts")).notifyReminder(st.rows.filter((r) => r.rsvp === "yes" && /^\d{15,21}$/.test(r.id)).map((r) => r.id), e.event); } catch { /* bot down */ }
    }
    // "Posto da scegliere" (Tommy 11/12): confirmed without a seat, every 24 h (8:00–24:00) until the deadline.
    if (e.published && !e.event.cancelled && e.event.op?.seatBy && !e.event.op.seatBy.off && left > 0) {
      try {
        const sn = await import("./seat-nudge.ts");
        if (sn.seatExpected(e.event.op)) {
          const st = await readSignups(e.id);
          const sent = { ...(e.meta.seatDm ?? {}) };
          let changed = false;
          for (const r of st.rows.filter((x) => sn.seatless(x) && /^\d{15,21}$/.test(x.id))) {
            const yes = Date.parse(r.at ?? "") || now, dl = sn.seatDeadline(e.event.op, e.event.date, yes);
            const due = sn.nudgeDue(now, yes, dl, sent[r.id]);
            if (!due || dl == null) continue;
            await (await import("./notify.ts")).notifySeat(r.id, e.event, sn.freeSeats(e.event.op, st, r.coal), dl);
            sent[r.id] = { last: new Date(now).toISOString(), final: due === "final" || sent[r.id]?.final };
            changed = true;
          }
          if (changed) await setEventMeta(e.id, { seatDm: sent });
        }
      } catch { /* bot down: next round */ }
    }
    // Its turn to be announced (published long in advance, or part of a series).
    if (e.published && !e.event.cancelled && pendingPost(e.meta, targetsOf(e.event.op?.channels, channels)) && left > 0 && left < ANNOUNCE_DAYS * 1440) {
      await refreshAnnouncement(e.id);
    }
    // Over, debrief on: one DM to the pilots of each flight without a debrief (each can switch it off).
    if (e.published && e.event.op?.debrief && !e.meta.debriefDm && start + (e.event.op.hours ?? 6) * 3600_000 < now && now - start < 3 * 864e5) {
      await setEventMeta(e.id, { debriefDm: new Date(now).toISOString() });
      try {
        const [{ items }, notify, { flightName }] = await Promise.all([import("./db/items.ts"), import("./notify.ts"), import("./ops.ts")]);
        const st = await readSignups(e.id);
        const done = (await items(e.id, ["debrief"])).map((d) => d.ref);
        for (const f of [...e.event.op.fixed.map((x) => ({ key: x.id, label: flightName(x) })), ...st.flights.map((x) => ({ key: x.key, label: flightName(x) }))]) {
          if (done.includes(f.key)) continue;
          const ids = st.rows.filter((r) => r.flight === f.key).map((r) => r.id);
          if (ids.length) await notify.notifyDebrief(ids, e.event, f.label);
        }
      } catch { /* bot down */ }
    }
    // Over: the post loses its buttons (once).
    if (e.published && Object.values(postsOf(e.meta)).some((p) => p.message) && !e.meta.closed && start + (e.event.minutes ?? 120) * 60_000 < now) {
      await refreshAnnouncement(e.id);
      await setEventMeta(e.id, { closed: new Date(now).toISOString() });
      continue;
    }
    if (!e.published || e.event.cancelled || e.meta.reminded || left <= 0 || left > 60) continue;
    if (e.event.op?.dks && (!e.event.op.dks.announce || !e.meta.message)) continue;   // DKS reminds in its own channel
    const st = await readSignups(e.id);
    const ids = st.rows.filter((r) => r.rsvp === "yes" && /^\d{15,21}$/.test(r.id)).map((r) => r.id);
    const unix = Math.floor(start / 1000);
    const content = [
      `⏰ **${e.event.title}** <t:${unix}:R>${e.event.server ? ` · ${e.event.server}` : ""}`,
      e.event.muster ? `Ritrovo su Discord ${e.event.muster} minuti prima (<t:${unix - e.event.muster * 60}:t>).` : "",
      ids.map((id) => `<@${id}>`).join(" "),
    ].filter(Boolean).join("\n");
    // The reminder goes to the first channel only, so nobody is tagged twice.
    const r = await bot(`/channels/${e.meta.channel ?? targetsOf(e.event.op?.channels, channels)[0]}/messages`, "POST", {
      content, allowed_mentions: { users: ids.slice(0, 100) },
      ...(e.meta.message ? { message_reference: { message_id: e.meta.message, fail_if_not_exists: false } } : {}),
    });
    if (r?.ok) { await setEventMeta(e.id, { reminded: new Date(now).toISOString() }); sent++; }
  }
  return sent;
}

/** Allied groups for the "🔒 FD" seat marks of the announcement. */
export async function seatGroups(): Promise<SeatGroups> {
  try { return (await (await import("./allies-store.ts")).allies()).map((a) => ({ role: a.role, name: a.name, short: a.short })); } catch { return []; }
}
