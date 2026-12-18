import Link from "next/link";
import { mapName } from "@/lib/dcs";
import Image from "next/image";
import type { SquadEvent, CalendarItem } from "@/lib/data";
import type { ExternalEvent } from "@/lib/ics";
import { t, type Lang } from "@/lib/i18n";
import { When } from "./When";

export function EventIcon({ e }: { e: SquadEvent }) {
  if (e.ww2) return <Image src="/img/angreifer.webp" alt="" width={46} height={46} />;
  if (e.type === "training") return <Image src="/img/school.webp" alt="" width={46} height={48} />;
  return <Image src="/img/patch.webp" alt="" width={44} height={50} />;
}

export const slotCount = (e: SquadEvent) => ({
  taken: e.flights.reduce((n, f) => n + f.pilots.length, 0),
  total: e.flights.reduce((n, f) => n + f.size, 0),
});

export function EventCard({ e, lang }: { e: SquadEvent; lang: Lang }) {
  const d = t(lang);
  const { taken, total } = slotCount(e);
  return (
    <div className={e.cancelled ? "ev off" : "ev"}>
      <div className="ico"><EventIcon e={e} /></div>
      <div>
        <span className={`tag t-${e.type}`}>{d.types[e.type]}</span>
        <span className="meta"><When iso={e.date} lang={lang} /> · {mapName(e.theatre, lang)}</span>
        <h3>{e.cancelled && <span className="tag no">{d.ev.cancelled}</span>} {e.title}</h3>
        <div className="fill"><i style={{ width: `${(taken / Math.max(total, 1)) * 100}%` }} /></div>
        <span className="meta">{taken}/{total} {d.ev.slots}</span>
      </div>
      <Link prefetch={false} className="btn s" href={`/${lang}/operazioni/${e.id}`}>{d.ev.details}</Link>
    </div>
  );
}

export function ExternalCard({ e, lang }: { e: ExternalEvent; lang: Lang }) {
  const d = t(lang);
  return (
    <div className="ev ext">
      <div className="ico">{/jatf/i.test(e.org) ? <Image src="/img/jatf.webp" alt="" width={46} height={46} /> : <span>{e.org.slice(0, 4)}</span>}</div>
      <div>
        <span className="tag t-ext">{e.org}</span>
        <span className="meta"><When iso={e.date} lang={lang} />{e.location ? ` · ${e.location}` : ""}</span>
        <h3>{e.title}</h3>
        <span className="meta">{d.ev.external}</span>
      </div>
      {e.url && <a className="btn s o" href={e.url} target="_blank" rel="noopener noreferrer">{d.ev.details}</a>}
    </div>
  );
}

export function CalendarCard({ item, lang }: { item: CalendarItem; lang: Lang }) {
  return item.kind === "ours" ? <EventCard e={item.e} lang={lang} /> : <ExternalCard e={item.e} lang={lang} />;
}
