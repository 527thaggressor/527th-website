// The list items of Flight Ops › Operazioni (our events, JATF and allies), shared by
// the Operazioni page and the Zona Aggressors (Plancia, I miei voli). Moved out of the page 8/12/2026.
import { calendar, events } from "@/lib/data";
import { upcomingJatf } from "@/lib/jatf";
import { mapName } from "@/lib/dcs";
import type { Lang } from "@/lib/i18n";
import type { ListItem, ListKind, SeatLine } from "@/components/ops/OpsList";
import { seats, endsAt, type Coal, type OpData } from "@/lib/ops";
import { opsT } from "@/lib/ops-text";
import type { ListStats } from "@/lib/db/op";

const TX = {
  it: { seats: "posti", in: "iscritti", fixed: "fissi", dyn: "dinamici", flights: "voli", openNoLimit: "senza limite ({n} {o})", o1: "aperto", on: "aperti", noLimit: "nessun limite", opened: "voli aperti", opened1: "volo aperto", present: "presenti" },
  en: { seats: "seats", in: "signed up", fixed: "fixed", dyn: "dynamic", flights: "flights", openNoLimit: "no limit ({n} {o})", o1: "open", on: "open", noLimit: "no limit", opened: "flights open", opened1: "flight open", present: "flew" },
};

/** The seat line of one coalition (design "Come si contano i posti", 6/12/2026). */
function seatLine(op: OpData, coal: Coal, st: ListStats | undefined, lang: Lang): SeatLine {
  const L = TX[lang];
  const taken = st?.taken[coal] ?? 0, fixedTaken = st?.fixedTaken[coal] ?? 0, open = st?.open[coal] ?? 0;
  const sup = op.support.filter((x) => x.coal === coal).length;
  const s = seats(op, coal, [], taken);
  const fixedTotal = s.fixedTotal + sup;
  const rule = op.dyn.find((r) => r.coal === coal);
  if (!rule) return { coal, text: `${taken} / ${fixedTotal} ${L.seats}`, pct: fixedTotal ? taken / fixedTotal : 0 };
  if (rule.max == null) {
    if (!fixedTotal) return { coal, text: `${taken} ${L.in} · ${open} ${open === 1 ? L.opened1 : L.opened} · ${L.noLimit}`, pct: null };
    return { coal, text: `${taken} ${L.in} · ${L.fixed} ${fixedTaken}/${fixedTotal} · ${L.dyn} ${L.openNoLimit.replace("{n}", String(open)).replace("{o}", open === 1 ? L.o1 : L.on)}`, pct: fixedTaken / fixedTotal };
  }
  const total = fixedTotal + rule.max * rule.perFlight;
  if (!fixedTotal) return { coal, text: `${taken} / ${total} ${L.seats} · ${open}/${rule.max} ${L.flights}`, pct: total ? taken / total : 0 };
  return { coal, text: `${taken} ${L.in} · ${L.fixed} ${fixedTaken}/${fixedTotal} · ${L.dyn} ${open}/${rule.max} ${L.flights}`, pct: total ? taken / total : 0 };
}

/** Our events and the external ones, by date, as list items; `all` is our events. */
export async function opsItems(lang: Lang) {
  const T = opsT(lang);
  const all = await events();
  // Allied groups' events (read from the channel where their bot posts them): listed like JATF, a click opens their link.
  const [jatf, theirs] = await Promise.all([upcomingJatf(), import("@/lib/allies-store").then((m) => m.upcomingAllyEvents()).catch(() => [])]);
  // A JATF operation we imported from a Tacview (Tommy 12/12) replaces the same event of the JATF calendar.
  const cal = calendar([...dedupeJatf(jatf, all), ...theirs], all);
  const ops = all.filter((e) => e.op);
  let stats: Record<string, ListStats> = {};
  if (ops.length && process.env.DATABASE_URL) {
    try { stats = await (await import("@/lib/db/op")).listStats(ops.map((e) => ({ id: e.id, fixed: e.op!.fixed, support: e.op!.support, files: e.op!.files.length }))); } catch { /* list without numbers */ }
  }
  const items: ListItem[] = cal.map((c): ListItem => {
    if (c.kind === "external") {
      const jatf = /jatf/i.test(c.e.org);
      return { id: `x-${c.e.id}`, kind: jatf ? "jatf" : "allies", title: c.e.title, date: c.e.date, end: Date.parse(c.e.date) + 3 * 3600_000, href: c.e.url, external: true, org: jatf ? "JATF" : c.e.org, seats: [], theatre: c.e.location, mission: /PvPvE/.test(c.e.location ?? "") ? "PvPvE" : /PvP/.test(c.e.location ?? "") ? "PvP" : /PvE/.test(c.e.location ?? "") ? "PvE" : undefined };
    }
    const e = c.e, op = e.op;
    const kind: ListKind = op?.kind ?? (e.type === "training" ? "training" : e.type === "campaign" ? "campaign" : "operation");
    const st = stats[e.id];
    const meeting = op?.kind === "meeting";
    const seatsL = op && !meeting ? op.coals.map((coal) => seatLine(op, coal, st, lang)) : [];
    const last = op?.changes.at(-1);
    const tags = op && !meeting ? [op.missionKind, op.era ? T.era[op.era] : "", ...(op.wx ?? []).map((w) => T.wx[w])].filter(Boolean) as string[] : [];
    return {
      id: e.id, kind, title: e.title, date: e.date, end: op ? endsAt(e.date, op.hours) : Date.parse(e.date) + (e.minutes ?? 180) * 60_000,
      href: `/${lang}/operazioni/${e.id}`, image: e.image, theatre: mapName(e.theatre, lang) || undefined, mission: op?.missionKind ?? e.mission, seats: seatsL,
      cancelled: e.cancelled, test: e.test, updated: !!last && Date.now() - Date.parse(last.at) < 48 * 3600_000, campaign: op?.campaign,
      hours: op ? op.hours ?? null : e.minutes ? e.minutes / 60 : undefined, coals: op && !meeting ? op.coals : undefined, tags,
      names: st?.names, aircraft: op ? [...new Set(op.fixed.map((f) => f.aircraft))] : undefined,
      done: st ? { flown: st.flown, blue: st.taken.blue, red: st.taken.red, files: st.files, tacview: st.tacview, debriefs: op?.debrief ? st.debriefs : null, flights: st.flightsFlown } : undefined,
    };
  });
  return { items, all };
}

/** JATF calendar events left out when one of our "Operazione JATF" is the same event: same link, or within 3 hours. */
export function dedupeJatf<T extends { date: string; url?: string }>(jatf: T[], ours: { date: string; op?: { kind?: string; jatfUrl?: string } }[]): T[] {
  const mine = ours.filter((e) => e.op?.kind === "jatf");
  if (!mine.length) return jatf;
  return jatf.filter((j) => !mine.some((e) => (e.op?.jatfUrl && j.url && e.op.jatfUrl === j.url) || Math.abs(Date.parse(e.date) - Date.parse(j.date)) <= 3 * 3600_000));
}
