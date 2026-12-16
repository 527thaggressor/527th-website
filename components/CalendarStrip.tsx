import Image from "next/image";
import Link from "next/link";
import type { CalendarItem } from "@/lib/data";
import type { Lang } from "@/lib/i18n";

// One row of days from today, with the logo of each event on its day.
const icon = (c: CalendarItem) =>
  c.kind === "external" ? (/jatf/i.test(c.e.org) ? "/img/jatf.webp" : null)
  : c.e.ww2 ? "/img/angreifer.webp"
  : c.e.type === "training" ? "/img/school.webp"
  : "/img/patch.webp";

export function CalendarStrip({ items, lang, days = 30, base }: { items: CalendarItem[]; lang: Lang; days?: number; base: string }) {
  const loc = lang === "it" ? "it-IT" : "en-GB";
  const now = new Date();
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const cells = Array.from({ length: days }, (_, k) => {
    const d = new Date(start + k * 86400000);
    const key = d.toISOString().slice(0, 10);
    return { d, key, ev: items.filter((c) => c.e.date.slice(0, 10) === key) };
  });
  // The whole square opens the event (Tommy 14/12/2026): ours → its page, external → its link
  // (JATF and friends), or Operazioni if it has none. A day with more events keeps one link per logo.
  const hrefOf = (c: CalendarItem) => (c.kind === "ours" ? `${base}/${c.e.id}` : c.e.url || base);
  const isOut = (c: CalendarItem) => c.kind === "external" && !!c.e.url;
  const titleOf = (c: CalendarItem) => (c.kind === "ours" ? c.e.title : `${c.e.org}: ${c.e.title}`);
  return (
    <div className="strip" role="list">
      {cells.map(({ d, key, ev }, k) => {
        const one = ev.length === 1 ? ev[0] : null;
        const cls = `day${k === 0 ? " today" : ""}${d.getUTCDay() === 0 || d.getUTCDay() === 6 ? " we" : ""}${ev.length ? " has" : ""}${one ? " go" : ""}`;
        const inner = <>
          <span className="wd">{d.toLocaleDateString(loc, { weekday: "short", timeZone: "UTC" })}</span>
          <b>{d.getUTCDate()}</b>
          {(k === 0 || d.getUTCDate() === 1) && <span className="mo">{d.toLocaleDateString(loc, { month: "short", timeZone: "UTC" })}</span>}
          <div className="evs">
            {ev.map((c) => {
              const src = icon(c);
              const body = src ? <Image src={src} alt="" width={34} height={34} /> : <span className="org">{c.kind === "external" ? c.e.org : ""}</span>;
              if (one) return <span key={c.e.id}>{body}</span>;
              return isOut(c)
                ? <a key={c.e.id} href={hrefOf(c)} target="_blank" rel="noopener noreferrer" title={titleOf(c)}>{body}</a>
                : <Link key={c.e.id} href={hrefOf(c)} title={titleOf(c)}>{body}</Link>;
            })}
          </div>
        </>;
        if (!one) return <div role="listitem" key={key} className={cls}>{inner}</div>;
        return isOut(one)
          ? <a role="listitem" key={key} className={cls} href={hrefOf(one)} target="_blank" rel="noopener noreferrer" title={titleOf(one)}>{inner}</a>
          : <Link role="listitem" key={key} className={cls} href={hrefOf(one)} title={titleOf(one)}>{inner}</Link>;
      })}
    </div>
  );
}
