import { MembersMap } from "@/components/MembersMap";
import { pilots, LEVELS } from "@/lib/data";
import { t, isLang, type Lang } from "@/lib/i18n";
import { PilotChip } from "@/components/PilotChip";

export const revalidate = 600;

export default async function Roster({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const d = t(lang);
  const ps = await pilots();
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
        <MembersMap pilots={ps} lang={lang} t={d.map} />
      </div>
    </section>
  );
}
