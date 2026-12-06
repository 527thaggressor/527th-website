import type { SquadEvent } from "./data.ts";
import { ERAS, TIMES_OF_DAY, SIDES, PARTICIPANT_ROLES } from "./dcs.ts";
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
  it: { when: "Quando", server: "Server", dur: "Durata", seats: "Posti", filled: "occupati", attending: "presenti", open: "libero", yes: "Ci sono", maybe: "Forse", no: "Non ci sono", dyn: "Voli dinamici: aprite un volo dalla Zona Aggressors", site: "Iscriviti sul sito", mission: "Missione", ctl: "Controllori", side: "coalizione", srs: "SRS", muster: "Ritrovo su Discord", before: "min prima", notes: "Note", open4: "Aperto a:", brief: "Briefing", dksL: "ATO e kneeboard su DKS" },
  en: { when: "When", server: "Server", dur: "Duration", seats: "Seats", filled: "filled", attending: "attending", open: "open", yes: "Attending", maybe: "Maybe", no: "Not attending", dyn: "Dynamic flights: open one from the Aggressors Zone", site: "Sign up on the site", mission: "Mission", ctl: "Controllers", side: "coalition", srs: "SRS", muster: "Discord muster", before: "min before", notes: "Notes", open4: "Open to:", brief: "Briefing", dksL: "ATO and kneeboards on DKS" },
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
      ...(e.mission || e.era ? [{ name: t.mission, value: [[e.mission, pick(ERAS, e.era, lang), e.theatre, pick(TIMES_OF_DAY, e.tod, lang), e.weather].filter(Boolean).join(" · "), [e.side && `${t.side} ${pick(SIDES, e.side, lang)?.toLowerCase()}`, e.access?.length ? `${t.open4} ${e.access.flatMap((id) => { const r = PARTICIPANT_ROLES.find((x) => x[0] === id); return r ? [lang === "en" ? r[2] : r[1]] : []; }).join(", ")}` : ""].filter(Boolean).join(" · ")].filter(Boolean).join("\n") }] : []),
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
