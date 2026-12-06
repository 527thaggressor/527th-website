import { calendar, events } from "@/lib/data";
import { upcomingJatf } from "@/lib/jatf";
import { t, isLang, type Lang } from "@/lib/i18n";
import { CalendarCard, EventIcon } from "@/components/EventCard";
import { When } from "@/components/When";
import Link from "next/link";
import { MonthCalendar } from "@/components/MonthCalendar";
import { NewEventButton } from "@/components/EventWizard";
import { zt } from "@/lib/zone";
import { CalendarSubscribe } from "@/components/CalendarSubscribe";

const SITE = process.env.SITE_URL ?? "https://527th.it";

export const revalidate = 600;

export default async function Events({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const d = t(lang);
  const all = await events();
  const cal = calendar(await upcomingJatf(), all);
  // Upcoming in the list (the month grid shows everything); the past ones go to the archive below.
  const cut = Date.now() - 3 * 3600_000;
  const upcoming = cal.filter((c) => Date.parse(c.e.date) > cut);
  const past = all.filter((e) => Date.parse(e.date) <= cut && !e.cancelled).reverse().slice(0, 12);
  let flew: Record<string, number> = {};
  if (past.length && process.env.DATABASE_URL) {
    try { flew = await (await import("@/lib/db/signups")).yesCounts(past.map((e) => e.id)); } catch { /* archive without numbers */ }
  }
  return (
    <section className="band">
      <div className="in">
        <div className="phead"><h1 className="disp page">{d.sections.upcoming}</h1><div className="phead-act"><CalendarSubscribe site={SITE} lang={lang} t={d.ev.sub} /><NewEventButton lang={lang} label={zt(lang).newEv} /></div></div>
        <MonthCalendar items={cal} lang={lang} base={`/${lang}/operazioni`} />
        <p className="meta">{d.ev.calNote}</p>
        {!upcoming.length && <p className="lead">{d.ev.none}</p>}
        <div className="grid2 evlist">{upcoming.map((c) => <CalendarCard key={c.e.id} item={c} lang={lang} />)}</div>
        {past.length > 0 && <>
          <h2 className="disp sub">{d.ev.past}</h2>
          <ul className="evpast">{past.map((e) => {
            const n = flew[e.id] ?? e.rsvp?.yes.length ?? 0;
            return (
              <li key={e.id}><Link href={`/${lang}/operazioni/${e.id}`}>
                <span className="ico"><EventIcon e={e} /></span><b>{e.title}</b>
                <span className="meta"><When iso={e.date} lang={lang} day={false} />{n ? ` · ${n} ${d.ev.flew}` : ""}</span>
              </Link></li>
            );
          })}</ul>
        </>}
      </div>
    </section>
  );
}
