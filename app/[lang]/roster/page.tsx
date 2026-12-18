import { MembersMap } from "@/components/MembersMap";
import { mapPlaces } from "@/lib/locations";
import { mapCity } from "@/lib/locations-core";
import { pageMeta, langOf, navTitle } from "@/lib/page-meta";
import type { Metadata } from "next";
import { pilots, LEVELS } from "@/lib/data";
import { t, isLang, type Lang } from "@/lib/i18n";
import { PilotChip } from "@/components/PilotChip";
import { profiles } from "@/lib/profiles";

export const revalidate = 3600;   // data changes refresh it through the tags (pilots, profiles...)

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = langOf((await params).lang);
  return pageMeta(lang, "/roster", navTitle(lang, "pilots"));
}

export default async function Roster({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const d = t(lang);
  // Main aircraft: the ones chosen in the profile, else the sheet's Combat Ready (Tommy, 6/12/2026).
  const [list, prof, places] = await Promise.all([pilots(), profiles().catch(() => ({} as Awaited<ReturnType<typeof profiles>>)), mapPlaces()]);
  // The quote: the profile's wins over the sheet's, as on the pilot page.
  const ps = list.map((p) => {
    const pr = prof[p.discordId], top = pr?.top;
    const motto = (pr?.motto !== undefined ? pr.motto : p.motto) || undefined;
    return { ...p, motto, ...(Array.isArray(top) && top.length ? { combatReady: top } : {}) };
  });
  // Map position written in the Ops desk wins over the sheet/env city (Tommy 11/12/2026).
  const mapped = ps.map((p) => (places[p.discordId] ? { ...p, city: mapCity(places[p.discordId]) } : p));
  return (
    <section className="band">
      <div className="in">
        <h1 className="disp page">{d.sections.aggressors}</h1>
        {LEVELS.filter((lv) => ps.some((p) => p.level === lv)).map((lv) => (
          <div className="lvl" key={lv}>
            <h3>{d.levels[lv]}</h3>
            <div className="pilots">{ps.filter((p) => p.level === lv).map((p) => <PilotChip key={p.discordId} p={p} lang={lang} />)}</div>
          </div>
        ))}
        <MembersMap pilots={mapped} lang={lang} t={d.map} />
      </div>
    </section>
  );
}
