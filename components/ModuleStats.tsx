import { topAircraft, topMaps, MODULES_ACTIVE, type ModuleCount } from "@/lib/modules";

const Bars = ({ list }: { list: ModuleCount[] }) => (
  <div className="mods">{list.map((m) => (
    <div key={m.name} className="mod"><b>{m.name}</b><span className="t"><i style={{ width: `${(m.owners / MODULES_ACTIVE) * 100}%` }} /></span><span className="v">{m.owners}/{MODULES_ACTIVE}</span></div>
  ))}</div>
);

// The squadron's most owned Full Fidelity modules and maps (home and Arruolamento).
export function ModuleStats({ title, lead, aircraft, maps }: { title: string; lead: string; aircraft: string; maps: string }) {
  return (
    <>
      <h3 className="sub">{title}</h3>
      <p className="meta">{lead}</p>
      <h4 className="mk">{aircraft}</h4>
      <Bars list={topAircraft()} />
      <h4 className="mk">{maps}</h4>
      <Bars list={topMaps()} />
    </>
  );
}
