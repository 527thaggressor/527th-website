import { topAircraft, topMaps, MODULES_ACTIVE, type ModuleCount } from "@/lib/modules";
import { mapName } from "@/lib/dcs";

const Bars = ({ list, lang }: { list: ModuleCount[]; lang: string }) => (
  <div className="mods">{list.map((m) => (
    <div key={m.name} className="mod"><b>{mapName(m.name, lang)}</b><span className="t"><i style={{ width: `${(m.owners / MODULES_ACTIVE) * 100}%` }} /></span><span className="v">{m.owners}/{MODULES_ACTIVE}</span></div>
  ))}</div>
);

// The squadron's most owned Full Fidelity modules and maps (home and Arruolamento).
export function ModuleStats({ title, lead, aircraft, maps, lang }: { title: string; lead: string; aircraft: string; maps: string; lang: string }) {
  return (
    <>
      <h3 className="sub">{title}</h3>
      <p className="meta">{lead}</p>
      <h4 className="mk">{aircraft}</h4>
      <Bars list={topAircraft()} lang={lang} />
      <h4 className="mk">{maps}</h4>
      <Bars list={topMaps()} lang={lang} />
    </>
  );
}
