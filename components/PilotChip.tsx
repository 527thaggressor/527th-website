import Link from "next/link";
import Image from "next/image";
import type { PilotView } from "@/lib/data";
import { medal } from "@/lib/data";
import { rackRows } from "@/lib/rack";
import { Avatar } from "@/components/Avatar";
import { MottoButton } from "@/components/PilotMotto";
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

export function PilotChip({ p, lang }: { p: PilotView; lang: Lang }) {
  return (
    <Link prefetch={false} className="pc" href={`/${lang}/roster/${p.slug}`}>
      {/* Top: modex, name and up to 3 aircraft, centred. Below: avatar and rack, half each. */}
      <div className="pt">
        <b><Modex value={p.modex} /><span className="cs">{p.callsign}</span></b>
        {p.combatReady.length > 0 && <span className="cr">{p.combatReady.slice(0, 3).join(" · ")}</span>}
      </div>
      {/* The quote (if any) covers avatar and rack, from under the aircraft to the card edges. */}
      <div className="pb">
        <Avatar src={p.avatar} name={p.callsign} />
        <div className="pr"><RibbonRack p={p} lang={lang} /></div>
        {p.motto && <span className="mt"><span>“{p.motto}”</span></span>}
      </div>
      {p.motto && <MottoButton label={lang === "en" ? "Show the pilot's quote" : "Mostra la frase del pilota"} />}
    </Link>
  );
}
