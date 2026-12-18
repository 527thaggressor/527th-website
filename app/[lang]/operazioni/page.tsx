import { pageMeta, langOf, navTitle } from "@/lib/page-meta";
import type { Metadata } from "next";
import { t, isLang, type Lang } from "@/lib/i18n";
import { DebriefBar } from "@/components/ops/DebriefBar";
import { OpsGuide } from "@/components/guide/OpsGuide";
import { OpsList } from "@/components/ops/OpsList";
import { endsAt } from "@/lib/ops";
import { opsItems } from "@/lib/ops-items";
import { NewEventButton } from "@/components/EventWizard";
import { zt } from "@/lib/zone";
import { CalendarSubscribe } from "@/components/CalendarSubscribe";

const SITE = process.env.SITE_URL ?? "https://527th.it";

export const revalidate = 900;   // the JATF calendar has no tag: 15 minutes (Vercel ISR Writes, 18/12/2026)

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = langOf((await params).lang);
  return pageMeta(lang, "/operazioni", navTitle(lang, "events"));
}

export default async function Events({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const d = t(lang);
  const { items, all } = await opsItems(lang);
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
