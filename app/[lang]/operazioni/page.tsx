import { calendar, events } from "@/lib/data";
import { upcomingJatf } from "@/lib/jatf";
import { t, isLang, type Lang } from "@/lib/i18n";
import { DebriefBar } from "@/components/ops/DebriefBar";
import { OpsList, type ListItem, type ListKind } from "@/components/ops/OpsList";
import { seats, seatLabel, endsAt } from "@/lib/ops";
import { NewEventButton } from "@/components/EventWizard";
import { zt } from "@/lib/zone";
import { CalendarSubscribe } from "@/components/CalendarSubscribe";

const SITE = process.env.SITE_URL ?? "https://527th.it";

export const revalidate = 300;

export default async function Events({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const d = t(lang);
  const all = await events();
  const cal = calendar(await upcomingJatf(), all);
  const ids = all.filter((e) => e.op).map((e) => e.id);
  let taken: Record<string, { blue: number; red: number }> = {};
  if (ids.length && process.env.DATABASE_URL) { try { taken = await (await import("@/lib/db/op")).takenByCoal(ids); } catch { /* list without numbers */ } }
  const items: ListItem[] = cal.map((c): ListItem => {
    if (c.kind === "external") {
      const jatf = /jatf/i.test(c.e.org);
      return { id: `x-${c.e.id}`, kind: jatf ? "jatf" : "allies", title: c.e.title, date: c.e.date, end: Date.parse(c.e.date) + 3 * 3600_000, href: c.e.url, external: true, org: jatf ? "JATF" : c.e.org, seats: [], theatre: c.e.location };
    }
    const e = c.e, op = e.op;
    const kind: ListKind = op?.kind ?? (e.type === "training" ? "training" : e.type === "campaign" ? "campaign" : "operation");
    const seatsL = op && op.kind !== "meeting" ? op.coals.map((coal) => ({ coal: op.coals.length > 1 ? coal : null, label: seatLabel(seats(op, coal, [], taken[e.id]?.[coal] ?? 0)) })) : [];
    const last = op?.changes.at(-1);
    return { id: e.id, kind, title: e.title, date: e.date, end: op ? endsAt(e.date, op.hours) : Date.parse(e.date) + (e.minutes ?? 180) * 60_000, href: `/${lang}/operazioni/${e.id}`, image: e.image, theatre: e.theatre || undefined, mission: op?.missionKind ?? e.mission, seats: seatsL, cancelled: e.cancelled, updated: !!last && Date.now() - Date.parse(last.at) < 48 * 3600_000, campaign: op?.campaign };
  });
  const now = Date.now();
  const next = items.find((i) => !i.external && !i.cancelled && i.kind !== "meeting" && i.end > now);
  const days = next?.campaign ? all.filter((e) => e.op?.campaign?.name === next.campaign!.name).map((e) => ({ id: e.id, day: e.op!.campaign!.day, date: e.date, done: endsAt(e.date, e.op!.hours) < now })).sort((a, b) => a.day - b.day) : [];
  return (
    <>
    <DebriefBar lang={lang} />
    <section className="band">
      <div className="in">
        <div className="phead"><h1 className="disp page">{lang === "en" ? "Operations" : "Operazioni"}</h1><div className="phead-act"><CalendarSubscribe site={SITE} lang={lang} t={d.ev.sub} /><NewEventButton lang={lang} label={zt(lang).newEv} /></div></div>
        <OpsList items={items} lang={lang} next={next} days={days} />
      </div>
    </section>
    </>
  );
}
