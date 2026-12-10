import Link from "next/link";
import Image from "next/image";
import type { PilotView } from "@/lib/data";
import { medal } from "@/lib/data";
import { rackRows } from "@/lib/rack";
import { Avatar } from "@/components/Avatar";
import type { Lang } from "@/lib/i18n";

export function Modex({ value }: { value: string | null }) {
  if (!value) return null;
  return <span className={value === "CDT" ? "modex cdt" : "modex"}>{value}</span>;
}

export function RibbonRack({ p, lang = "it" }: { p: PilotView; lang?: Lang }) {
  // p.medals is already in rack order (sheet columns)
  const list = p.medals.flatMap((a) => { const m = medal(a.medal, lang); return m ? [{ ...m, frame: a.frame }] : []; });
  if (!list.length) return null;
  return (
    <div className="rack">
      {rackRows(list).map((row, i) => (
        <div className="rr" key={i}>
          {row.map((m) => (
            <span className="rib" key={m.id} title={m.name}>
              <Image src={m.ribbon} alt={m.name} width={30} height={10} />
              {m.frame && <Image className="frame" src={m.frame} alt="" width={30} height={10} />}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

// jail: in the Gulag now (lib/gulag.ts). The tag row is always there, so the cards stay
// level; it will also hold Top Hook, Top Landing and the like (Tommy 9/12/2026).
export function PilotChip({ p, lang, jail }: { p: PilotView; lang: Lang; jail?: boolean }) {
  return (
    <Link className="pc" href={`/${lang}/roster/${p.slug}`}>
      {/* Top: modex, name and up to 3 aircraft, centred. Below: avatar and rack, half each. */}
      <div className="pt">
        <b><Modex value={p.modex} /><span className="cs">{p.callsign}</span></b>
        {p.combatReady.length > 0 && <span className="cr">{p.combatReady.slice(0, 3).join(" · ")}</span>}
        <span className="ptags">{jail && <span className="gtag">⛓ Gulag</span>}</span>
      </div>
      <div className="pb">
        <Avatar src={p.avatar} name={p.callsign} />
        <div className="pr"><RibbonRack p={p} lang={lang} /></div>
      </div>
    </Link>
  );
}
