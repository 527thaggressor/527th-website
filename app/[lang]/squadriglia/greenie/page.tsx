// Greenie Board of the squadron (Tommy 8/12/2026): public, also in the Zona Aggressors.
import { pageMeta, langOf } from "@/lib/page-meta";
import type { Metadata } from "next";
import { isLang, type Lang } from "@/lib/i18n";
import { GreenieBoard } from "@/components/stats/Squad";
import { withDefaults } from "@/lib/stats-params";

export const revalidate = 600;
const TITLE = { it: "Greenie Board", en: "Greenie Board" };

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = langOf((await params).lang);
  return pageMeta(lang, "/squadriglia/greenie", TITLE[lang]);
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const fs = process.env.DATABASE_URL ? await import("@/lib/db/flight-stats") : null;
  const [log, prm] = fs ? await Promise.all([fs.flightLog().catch(() => null), fs.params().catch(() => ({}))]) : [null, {}];
  return (
    <section className="band">
      <div className="in">
        <h1 className="disp page">{TITLE[lang]}</h1>
        {log ? <GreenieBoard log={log} lang={lang} params={withDefaults(prm)} /> : <p className="meta">{lang === "en" ? "Statistics need the database." : "Le statistiche hanno bisogno del database."}</p>}
      </div>
    </section>
  );
}
