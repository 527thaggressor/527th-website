import type { SquadEvent } from "./data.ts";
import { ERAS, TIMES_OF_DAY, SIDES, PARTICIPANT_ROLES, mapName } from "./dcs.ts";
import { opsT } from "./ops-text.ts";
import type { Coal } from "./ops.ts";
import { roleName } from "./ops.ts";
import { aircraftIcon } from "./discord-emoji.ts";
// Discord embed for an event, in the style of the DKS announcements: when,
// server, seats, one inline field per flight with its positions, then the
// attendance columns and the event artwork. Discord shows <t:...> timestamps
// in each reader's own time zone.
export type Embed = {
  title: string; url?: string; description?: string; color: number;
  fields: { name: string; value: string; inline?: boolean }[];
  image?: { url: string }; footer?: { text: string };
  author?: { name: string; url?: string; icon_url?: string }; thumbnail?: { url: string };
};
const RED = 0xec1b30;
const L = {
  it: { when: "Quando", server: "Server", dur: "Durata", seats: "Posti", filled: "occupati", attending: "presenti", open: "libero", yes: "Ci sono", maybe: "Forse", no: "Non ci sono", aggN: "Aggressor presenti", cadN: "Cadetti presenti", dyn: "Voli dinamici: aprite un volo dalla Zona Aggressors", site: "Iscriviti sul sito", mission: "Missione", ctl: "Controllori", side: "coalizione", srs: "SRS", muster: "Ritrovo su Discord", before: "min prima", notes: "Note", open4: "Aperto a:", brief: "Briefing", dksL: "ATO e kneeboard su DKS" },
  en: { when: "When", server: "Server", dur: "Duration", seats: "Seats", filled: "filled", attending: "attending", open: "open", yes: "Attending", maybe: "Maybe", no: "Not attending", aggN: "Aggressors attending", cadN: "Cadets attending", dyn: "Dynamic flights: open one from the Aggressors Zone", site: "Sign up on the site", mission: "Mission", ctl: "Controllers", side: "coalition", srs: "SRS", muster: "Discord muster", before: "min before", notes: "Notes", open4: "Open to:", brief: "Briefing", dksL: "ATO and kneeboards on DKS" },
};
const dur = (m: number) => `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
const list = (xs: string[]) => (xs.length ? xs.join("\n") : "—");
const pick = (rows: [string, string, string][], id: string | undefined, lang: string) => { const r = rows.find((x) => x[0] === id); return r ? (lang === "en" ? r[2] : r[1]) : undefined; };

export function eventEmbed(e: SquadEvent, site: string, lang: "it" | "en" = "it"): Embed {
  const t = L[lang];
  const unix = Math.floor(new Date(e.date).getTime() / 1000);
  const taken = e.flights.reduce((n, f) => n + f.pilots.filter(Boolean).length, 0);
  const total = e.flights.reduce((n, f) => n + f.size, 0);
  const r = e.rsvp ?? { yes: [], maybe: [], no: [] };
  const url = `${site}/${lang}/operazioni/${e.id}`;
  const logo = e.type === "training" ? "/img/embed-school.png" : "/img/embed-527th.png";
  return {
    // Header and corner logo: the Tactical School for training, the squadron otherwise.
    author: { name: e.type === "training" ? "527th Tactical School" : "527th Aggressor Squadron", url: `${site}/${lang}`, icon_url: `${site}${logo}` },
    thumbnail: { url: `${site}${logo}` },
    // The title opens the event on DKS when there is one, else its page on the site.
    title: e.title, url: e.dks && /^https?:/.test(e.dks) ? e.dks : url, color: RED,
    description: [e.brief, `[${t.site}](${url})`].filter(Boolean).join("\n\n"),
    fields: [
      { name: t.when, value: `<t:${unix}:F> (<t:${unix}:R>)` },
      { name: t.server, value: e.server ?? "—", inline: true },
      { name: t.dur, value: e.minutes ? dur(e.minutes) : "—", inline: true },
      { name: t.seats, value: `${taken}/${total} ${t.filled} · ${r.yes.length} ${t.attending}`, inline: true },
      ...(e.mission || e.era ? [{ name: t.mission, value: [[e.mission, pick(ERAS, e.era, lang), mapName(e.theatre, lang), pick(TIMES_OF_DAY, e.tod, lang), e.weather].filter(Boolean).join(" · "), [e.side && `${t.side} ${pick(SIDES, e.side, lang)?.toLowerCase()}`, e.access?.length ? `${t.open4} ${e.access.flatMap((id) => { const r = PARTICIPANT_ROLES.find((x) => x[0] === id); return r ? [lang === "en" ? r[2] : r[1]] : []; }).join(", ")}` : ""].filter(Boolean).join(" · ")].filter(Boolean).join("\n") }] : []),
      ...(e.controllers?.length ? [{ name: t.ctl, value: e.controllers.map((c) => `\`${c.role}\` ${c.callsign || "—"}${c.position ? ` · ${c.position}` : ""}${c.base ? ` · ${c.base}` : ""}`).join("\n") }] : []),
      ...(e.srs || e.muster ? [{ name: t.srs, value: [e.srs, e.muster ? `${t.muster}: ${e.muster} ${t.before}` : ""].filter(Boolean).join("\n") }] : []),
      ...e.flights.map((f) => ({
        name: `${f.name} ${f.number} · ${f.pilots.filter(Boolean).length}/${f.size}`,
        value: [`*${f.aircraft} · ${f.task}*`, ...Array.from({ length: f.size }, (_, i) => `\`${i + 1}\` ${f.pilots[i] || `*${t.open}*`}`)].join("\n"),
        inline: true,
      })),
      ...(e.mode === "dynamic" ? [{ name: "​", value: `*${t.dyn}*` }] : []),
      ...(e.dks && e.dks !== "#" || e.files?.length ? [{ name: t.brief, value: [e.dks && e.dks !== "#" ? `[${t.dksL}](${e.dks})` : "", ...(e.files ?? []).map((f) => `📎 ${f}`)].filter(Boolean).join("\n") }] : []),
      ...(e.notes ? [{ name: t.notes, value: e.notes }] : []),
      { name: `${t.yes} · ${r.yes.length}`, value: list(r.yes), inline: true },
      { name: `${t.maybe} · ${r.maybe.length}`, value: list(r.maybe), inline: true },
      { name: `${t.no} · ${r.no.length}`, value: list(r.no), inline: true },
    ],
    image: e.image ? { url: /^(https?:|data:)/.test(e.image) ? e.image : site + e.image } : undefined,
    footer: { text: "527th Aggressor Squadron" },
  };
}

// ——— v2 events (Tommy 6/12/2026) ———
// No SRS, no controllers; seats split by coalition, at most 5 flights each (then a
// "+ N more · See all" link to the page); mods in use; Ci sono / Forse / Non ci sono columns.
type Row = { id: string; name: string; rsvp: string; flight: string | null; slot: number | null; coal?: string | null; /** Squadron level from the Discord roles (withDiscordNames). */ lvl?: string };
type Opened = { key: string; name: string; number: number; aircraft: string; task: string; size: number; coal?: string };
const OPL = {
  it: { kinds: { training: "Training", operation: "Operazione", campaign: "Campagna", meeting: "Riunione", impromptu: "Volo improvvisato", free: "Volo libero", jatf: "Operazione JATF" }, coal: { blue: "🟦 Coalizione blu", red: "🟥 Coalizione rossa" }, flights: "Voli", more: "+ altri {n} voli · [Vedi tutti ↗]({u})", support: "Ruoli di supporto", mods: "Mod in uso", nolimit: "senza limite", dyn: "Voli dinamici", flying: "in volo", place: "Dove", room: "🔊 Situation Room" },
  en: { kinds: { training: "Training", operation: "Operation", campaign: "Campaign", meeting: "Meeting", impromptu: "Impromptu flight", free: "Free flight", jatf: "JATF operation" }, coal: { blue: "🟦 Blue coalition", red: "🟥 Red coalition" }, flights: "Flights", more: "+ {n} more flights · [See all ↗]({u})", support: "Support roles", mods: "Mods in use", nolimit: "no limit", dyn: "Dynamic flights", flying: "flying", place: "Where", room: "🔊 Situation Room" },
};
/** Our icons as bot emoji (lib/discord-emoji.ts, keys "f_when", "ac_f16"…): fields without them keep plain text.
 *  Formatting (Tommy 7/12): names in bold, aircraft and details in italics, task and role in code. */
export type SeatGroups = { role: string; name: string; short: string }[];
export function opEmbed(e: SquadEvent, st: { rows: Row[]; flights: Opened[] }, site: string, lang: "it" | "en" = "it", emoji: Record<string, string> = {}, groups: SeatGroups = []): Embed {
  const ic = (k: string) => (emoji[k] ? `${emoji[k]} ` : "");
  const plane = (a: string) => { const k = aircraftIcon(a); return k ? ic(`ac_${k}`) : ""; };
  const op = e.op!;
  const t = L[lang], o = OPL[lang];
  const unix = Math.floor(new Date(e.date).getTime() / 1000);
  const url = `${site}/${lang}/operazioni/${e.id}`;
  const logo = op.kind === "training" ? "/img/embed-school.png" : "/img/embed-527th.png";
  const by = (k: string) => st.rows.filter((r) => r.rsvp === k).map((r) => r.name);
  const who = (key: string, i: number) => st.rows.find((r) => r.flight === key && r.slot === i)?.name;
  const fields: Embed["fields"] = [
    { name: `${ic("f_when")}${t.when}`, value: `<t:${unix}:F> (<t:${unix}:R>)` },
    { name: `${ic("f_dur")}${t.dur}`, value: op.hours ? dur(op.hours * 60) : "—", inline: true },
  ];
  if (op.kind === "meeting") fields.push({ name: `${ic("f_mission")}${o.place}`, value: op.meeting?.place.kind === "discord" ? o.room : "🔒", inline: true });
  else fields.push({ name: `${ic("f_mission")}${t.mission}`, value: [`**${o.kinds[op.kind]}**`, op.missionKind && `\`${op.missionKind}\``, mapName(e.theatre, lang), op.wx?.length && `*${op.wx.map((w) => opsT(lang).wx[w]).join(", ")}*`].filter(Boolean).join(" · "), inline: true });
  for (const c of op.coals as Coal[]) {
    if (op.kind === "meeting") break;
    const fl = [...op.fixed.filter((f) => f.coal === c).map((f) => ({ ...f, key: f.id })), ...st.flights.filter((f) => (f.coal ?? "blue") === c).map((f) => ({ ...f, id: f.key }))];
    const rule = op.dyn.find((r) => r.coal === c);
    // Seats kept for the squadron or one allied group (cooperation, Tommy 8/12): "🔒 FD" next to the flight.
    const kept = (f?: string) => { const g = groups.find((x) => x.role === f); const n = !f ? "" : f === "527" ? "527th" : g?.short || g?.name || ""; return n ? ` · 🔒 ${n}` : ""; };
    const forOf = (f: { key: string; for?: string }) => (op.fixed.some((x) => x.id === f.key) ? f.for : rule?.for);
    const taken = st.rows.filter((r) => r.flight && (fl.some((f) => f.key === r.flight) || op.support.some((s) => `s:${s.id}` === r.flight && s.coal === c))).length;
    // Support seats count in both numbers (before, only in the taken ones: "10/10" with a seat still free).
    const supSeats = op.support.filter((s) => s.coal === c).length;
    const total = rule ? (rule.max == null ? null : fl.filter((f) => op.fixed.some((x) => x.id === f.key)).reduce((n, f) => n + f.size, 0) + rule.max * rule.perFlight + supSeats) : fl.reduce((n, f) => n + f.size, 0) + supSeats;
    // No limit (only unlimited dynamic flights): no "0 posti", just how many are already flying (Tommy 7/12).
    const seats = total != null ? `${taken}/${total} ${t.seats.toLowerCase()}` : taken ? `${taken} ${o.flying}` : "";
    const dynLine = rule ? `*${o.dyn}: ${rule.max == null ? o.nolimit : `max ${rule.max}`}*${kept(rule.for)}` : "";
    fields.push({ name: `${op.coals.length > 1 ? o.coal[c] : `${ic("f_flights")}${o.flights}`}${seats ? ` · ${seats}` : ""}`, value: dynLine || "​" });
    for (const f of fl.slice(0, 5)) fields.push({
      name: `${plane(f.aircraft)}${f.name} ${f.number} · ${Array.from({ length: f.size }, (_, i) => who(f.key, i)).filter(Boolean).length}/${f.size}`,
      value: [`*${f.aircraft}*${f.task ? ` · \`${f.task}\`` : ""}${kept(forOf(f))}`, ...Array.from({ length: f.size }, (_, i) => { const n = who(f.key, i); return `\`${i + 1}\` ${n ? `**${n}**` : `*${t.open}*`}`; })].join("\n"), inline: true,
    });
    if (fl.length > 5) fields.push({ name: "​", value: o.more.replace("{n}", String(fl.length - 5)).replace("{u}", `${url}?coal=${c}#voli`) });
    const sup = op.support.filter((s) => s.coal === c);
    if (sup.length) fields.push({ name: `${ic("f_support")}${o.support}`, value: sup.map((s) => `\`${roleName(s.role, lang)}\` **${s.callsign}${s.number ? ` ${s.number}` : ""}**${s.station ? ` · *${s.station}*` : ""}${kept(s.for)} — ${who(`s:${s.id}`, 0) ?? `*${t.open}*`}`).join("\n") });
  }
  if (op.mods.length) fields.push({ name: `${ic("f_mods")}${o.mods}`, value: op.mods.map((m) => `• **${m.name}**${m.info ? ` · *${m.info}*` : ""}`).join("\n") });
  const r = { yes: by("yes"), maybe: by("maybe"), no: by("no") };
  // «Ci sono» full width (one name per line, no wrapping), «Forse» and «Non ci sono» side by side below (Tommy 9/12).
  fields.push({ name: `${ic("f_yes")}${t.yes} · ${r.yes.length}`, value: list(r.yes) }, { name: `${ic("f_maybe")}${t.maybe} · ${r.maybe.length}`, value: list(r.maybe), inline: true }, { name: `${ic("f_no")}${t.no} · ${r.no.length}`, value: list(r.no), inline: true });
  // Squadron counter under the answers, in small grey subtext (Tommy 9/12): cadets only when there are some.
  const yesLvl = st.rows.filter((x) => x.rsvp === "yes").map((x) => x.lvl);
  const agg = yesLvl.filter((l) => l === "officer" || l === "warrant" || l === "aggressor").length, cad = yesLvl.filter((l) => l === "cadet").length;
  if (agg || cad) fields.push({ name: "\u200b", value: `-# ${t.aggN} · ${agg}${cad ? ` · ${t.cadN} · ${cad}` : ""}` });
  return {
    author: { name: op.kind === "training" ? "527th Tactical School" : "527th Aggressor Squadron", url: `${site}/${lang}`, icon_url: `${site}${logo}` },
    thumbnail: { url: `${site}${logo}` }, title: e.title, url, color: RED,
    description: e.brief || undefined,
    fields: fields.slice(0, 25).map((f) => ({ ...f, value: f.value.length > 1024 ? `${f.value.slice(0, 1020)}…` : f.value })),
    image: e.image ? { url: /^(https?:|data:)/.test(e.image) ? e.image : site + e.image } : undefined,
    footer: { text: "527th Aggressor Squadron" },
  };
}
