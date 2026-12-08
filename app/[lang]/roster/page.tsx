import { MembersMap } from "@/components/MembersMap";
import { pageMeta, langOf, navTitle } from "@/lib/page-meta";
import type { Metadata } from "next";
import { pilots, LEVELS } from "@/lib/data";
import { t, isLang, type Lang } from "@/lib/i18n";
import { PilotChip } from "@/components/PilotChip";
import { profiles } from "@/lib/profiles";
import { topHookId } from "@/lib/flight-log";

export const revalidate = 600;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = langOf((await params).lang);
  return pageMeta(lang, "/roster", navTitle(lang, "pilots"));
}

export default async function Roster({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const d = t(lang);
  // Main aircraft: the ones chosen in the profile, else the sheet's Combat Ready (Tommy, 6/12/2026).
  const [list, prof] = await Promise.all([pilots(), profiles().catch(() => ({} as Awaited<ReturnType<typeof profiles>>))]);
  // The Top Hook gets the gold tag on their card (Tommy 8/12/2026).
  const fs = process.env.DATABASE_URL ? await import("@/lib/db/flight-stats") : null;
  const [log, sp] = fs ? await Promise.all([fs.flightLog().catch(() => null), fs.params().catch(() => null)]) : [null, null];
  const topHook = log ? topHookId(log, Number(sp?.topHook ?? 5), Number(sp?.gpaLast ?? 10)) : null;
  const ps = list.map((p) => { const top = prof[p.discordId]?.top; return Array.isArray(top) && top.length ? { ...p, combatReady: top } : p; });
  return (
    <section className="band">
      <div className="in">
        <h1 className="disp page">{d.sections.aggressors}</h1>
        {LEVELS.filter((lv) => ps.some((p) => p.level === lv)).map((lv) => (
          <div className="lvl" key={lv}>
            <h3>{d.levels[lv]}</h3>
            <div className="pilots">{ps.filter((p) => p.level === lv).map((p) => <PilotChip key={p.discordId} p={p} lang={lang} topHook={p.discordId === topHook} />)}</div>
          </div>
        ))}
        <MembersMap pilots={ps} lang={lang} t={d.map} />
      </div>
    </section>
  );
}
