// Landing Board of the squadron (Tommy 8/12/2026): public, two tabs, "Greenie Board ·
// appontaggi" (also in the Zona Aggressors) and "Atterraggi" (runway landings, points 5 → 1).
import { pageMeta, langOf } from "@/lib/page-meta";
import type { Metadata } from "next";
import { isLang, type Lang } from "@/lib/i18n";
import { GreenieBoard } from "@/components/stats/Squad";
import { LandingBoard, LandingTabs } from "@/components/stats/Landing";
import { withDefaults } from "@/lib/stats-params";

export const revalidate = 3600;   // a new Tacview refreshes it through the tags
const TITLE = { it: "Landing Board", en: "Landing Board" };

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = langOf((await params).lang);
  return pageMeta(lang, "/squadriglia/greenie", TITLE[lang]);
}

export default async function Page({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ t?: string }> }) {
  const { lang: l } = await params;
  const { t } = await searchParams;
  const lang = (isLang(l) ? l : "it") as Lang;
  const fs = process.env.DATABASE_URL ? await import("@/lib/db/flight-stats") : null;
  const [log, prm] = fs ? await Promise.all([fs.flightLog().catch(() => null), fs.params().catch(() => ({}))]) : [null, {}];
  return (
    <section className="band">
      <div className="in">
        <h1 className="disp page">{TITLE[lang]}</h1>
        {log ? <LandingTabs lang={lang} start={t === "atterraggi" ? "l" : t === "elicotteri" ? "h" : "g"} greenie={<GreenieBoard log={log} lang={lang} params={withDefaults(prm)} />} landings={<LandingBoard log={log} lang={lang} params={withDefaults(prm)} />} helis={<LandingBoard heli log={log} lang={lang} params={withDefaults(prm)} />} /> : <p className="meta">{lang === "en" ? "Statistics need the database." : "Le statistiche hanno bisogno del database."}</p>}
      </div>
    </section>
  );
}
