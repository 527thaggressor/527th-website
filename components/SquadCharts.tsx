import type { YearRow, SectionStats } from "@/lib/squad-stats";
import { mapName } from "@/lib/dcs";

type T = ReturnType<typeof import("@/lib/zone").zt>["st"];

// Squadron charts in the Zona Aggressors: one hue (the squadron red) on the
// site's dark surface, values written next to the bars, a tooltip on hover.
export function SquadCharts({ t, lang, joins, levels, sections, pilots }: { t: T; lang: string; joins: YearRow[]; levels: Record<string, number>; sections: SectionStats[]; pilots: number }) {
  const members = Object.values(levels).reduce((a, b) => a + b, 0);
  const owned = sections.reduce((n, s) => n + s.owned, 0);
  const maxJ = Math.max(1, ...joins.map((j) => j.joined));
  const maxL = Math.max(1, ...Object.values(levels));
  const name = (s: SectionStats) => (lang === "en" ? s.en : s.it);
  return (
    <div className="sqst">
      <div className="kpi">
        <div><b>{members || "—"}</b><span>{t.members}</span></div>
        <div><b>{pilots}</b><span>{t.pilots}</span></div>
        <div><b>{pilots ? (Math.round((owned / pilots) * 10) / 10).toLocaleString(lang === "en" ? "en-GB" : "it-IT") : "—"}</b><span>{t.avg}</span></div>
      </div>

      <h3 className="sub">{t.joinsT}</h3>
      <p className="meta">{t.joinsD}</p>
      {joins.length ? (
        <div className="cols" role="img" aria-label={joins.map((j) => `${j.year}: ${j.joined} ${t.joined}, ${t.total} ${j.total}`).join("; ")}>
          {joins.map((j) => (
            <div key={j.year} className="col" title={`${j.year}: ${j.joined} ${t.joined} · ${t.total} ${j.total}`}>
              <span className="v">{j.joined}</span>
              <span className="bar"><i style={{ height: `${(j.joined / maxJ) * 100}%` }} /></span>
              <b>{j.year}</b>
              <small>{t.total} {j.total}</small>
            </div>
          ))}
        </div>
      ) : <p className="meta">{t.noBot}</p>}

      {members > 0 && <>
        <h3 className="sub">{t.levelsT}</h3>
        <p className="meta">{t.levelsD}</p>
        <div className="mods">{(["officer", "warrant", "aggressor", "cadet"] as const).map((l) => (
          <div key={l} className="mod" title={`${t.levels[l]}: ${levels[l]}`}><b>{t.levels[l]}</b><span className="t"><i style={{ width: `${(levels[l] / maxL) * 100}%` }} /></span><span className="v">{levels[l]}</span></div>
        ))}</div>
      </>}

      <h3 className="sub">{t.modsT}</h3>
      <p className="meta">{t.modsD}</p>
      {sections.map((s) => (
        <section key={s.id} className="sqsec">
          <h4 className="mk">{name(s)} <small className="meta">{s.owned} {t.owned} · {s.avg.toLocaleString(lang === "en" ? "en-GB" : "it-IT")} {t.perPilot}</small></h4>
          <div className="mods">{s.top.map((m) => (
            <div key={m.name} className="mod" title={`${mapName(m.name, lang)}: ${m.owners}/${pilots}`}><b>{mapName(m.name, lang)}</b><span className="t"><i style={{ width: `${(m.owners / Math.max(1, pilots)) * 100}%` }} /></span><span className="v">{m.owners}/{pilots}</span></div>
          ))}</div>
        </section>
      ))}
    </div>
  );
}
