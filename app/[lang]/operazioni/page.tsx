import { calendar, events } from "@/lib/data";
import { upcomingJatf } from "@/lib/jatf";
import { t, isLang, type Lang } from "@/lib/i18n";
import { CalendarCard } from "@/components/EventCard";
import { MonthCalendar } from "@/components/MonthCalendar";
import { NewEventButton } from "@/components/EventWizard";
import { zt } from "@/lib/zone";

export const revalidate = 600;

export default async function Events({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const d = t(lang);
  const cal = calendar(await upcomingJatf(), await events());
  return (
    <section className="band">
      <div className="in">
        <div className="phead"><h1 className="disp page">{d.sections.upcoming}</h1><NewEventButton lang={lang} label={zt(lang).newEv} /></div>
        <MonthCalendar items={cal} lang={lang} base={`/${lang}/operazioni`} />
        <p className="meta">{d.ev.calNote}</p>
        <div className="grid2 evlist">{cal.map((c) => <CalendarCard key={c.e.id} item={c} lang={lang} />)}</div>
      </div>
    </section>
  );
}
