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
  return (
    <div className="strip" role="list">
      {cells.map(({ d, key, ev }, k) => (
        <div role="listitem" key={key} className={`day${k === 0 ? " today" : ""}${d.getUTCDay() === 0 || d.getUTCDay() === 6 ? " we" : ""}${ev.length ? " has" : ""}`}>
          <span className="wd">{d.toLocaleDateString(loc, { weekday: "short", timeZone: "UTC" })}</span>
          <b>{d.getUTCDate()}</b>
          {(k === 0 || d.getUTCDate() === 1) && <span className="mo">{d.toLocaleDateString(loc, { month: "short", timeZone: "UTC" })}</span>}
          <div className="evs">
            {ev.map((c) => {
              const src = icon(c);
              const body = src ? <Image src={src} alt="" width={34} height={34} /> : <span className="org">{c.kind === "external" ? c.e.org : ""}</span>;
              return c.kind === "ours"
                ? <Link key={c.e.id} href={`${base}/${c.e.id}`} title={c.e.title}>{body}</Link>
                : <span key={c.e.id} title={`${c.e.org}: ${c.e.title}`}>{body}</span>;
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
