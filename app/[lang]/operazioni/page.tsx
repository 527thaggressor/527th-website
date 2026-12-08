import { calendar, events } from "@/lib/data";
import { pageMeta, langOf, navTitle } from "@/lib/page-meta";
import type { Metadata } from "next";
import { mapName } from "@/lib/dcs";
import { upcomingJatf } from "@/lib/jatf";
import { t, isLang, type Lang } from "@/lib/i18n";
import { DebriefBar } from "@/components/ops/DebriefBar";
import { OpsGuide } from "@/components/guide/OpsGuide";
import { OpsList, type ListItem, type ListKind, type SeatLine } from "@/components/ops/OpsList";
import { seats, endsAt, type Coal, type OpData } from "@/lib/ops";
import { opsT } from "@/lib/ops-text";
import { NewEventButton } from "@/components/EventWizard";
import { zt } from "@/lib/zone";
import { CalendarSubscribe } from "@/components/CalendarSubscribe";
import type { ListStats } from "@/lib/db/op";

const SITE = process.env.SITE_URL ?? "https://527th.it";

export const revalidate = 300;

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

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = langOf((await params).lang);
  return pageMeta(lang, "/operazioni", navTitle(lang, "events"));
}

export default async function Events({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const d = t(lang), T = opsT(lang);
  const all = await events();
  // Allied groups' events (read from the channel where their bot posts them): listed like JATF, a click opens their link.
  const [jatf, theirs] = await Promise.all([upcomingJatf(), import("@/lib/allies-store").then((m) => m.upcomingAllyEvents()).catch(() => [])]);
  const cal = calendar([...jatf, ...theirs], all);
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
      cancelled: e.cancelled, updated: !!last && Date.now() - Date.parse(last.at) < 48 * 3600_000, campaign: op?.campaign,
      hours: op ? op.hours ?? null : e.minutes ? e.minutes / 60 : undefined, coals: op && !meeting ? op.coals : undefined, tags,
      names: st?.names, aircraft: op ? [...new Set(op.fixed.map((f) => f.aircraft))] : undefined,
      done: st ? { flown: st.flown, blue: st.taken.blue, red: st.taken.red, files: st.files, tacview: st.tacview, debriefs: op?.debrief ? st.debriefs : null, flights: st.flightsFlown } : undefined,
    };
  });
  const now = Date.now();
  const next = items.find((i) => !i.external && !i.cancelled && i.kind !== "meeting" && i.end > now);
  const days = next?.campaign ? all.filter((e) => e.op?.campaign?.name === next.campaign!.name).map((e) => ({ id: e.id, day: e.op!.campaign!.day, date: e.date, done: endsAt(e.date, e.op!.hours) < now })).sort((a, b) => a.day - b.day) : [];
  return (
    <>
    <DebriefBar lang={lang} />
    <section className="band">
      <div className="in">
        <p className="opk">{lang === "en" ? "Operations" : "Operazioni"}</p>
        <h1 className="disp page">{lang === "en" ? "Operations" : "Operazioni"}</h1>
        <div className="phead-act opact"><NewEventButton lang={lang} label={zt(lang).newEv} /><CalendarSubscribe site={SITE} lang={lang} t={d.ev.sub} /><OpsGuide lang={lang} /></div>
        <OpsList items={items} lang={lang} next={next} days={days} />
      </div>
    </section>
    </>
  );
}
