import Image from "next/image";
import Link from "next/link";
import type { CalendarItem } from "@/lib/data";
import type { Lang } from "@/lib/i18n";
import { When } from "./When";

// Month by month calendar for the Operations page (the home keeps the compact strip).
// Prev/next are radio labels, so it works without JavaScript.
const icon = (c: CalendarItem) =>
  c.kind === "external" ? (/jatf/i.test(c.e.org) ? "/img/jatf.webp" : null)
  : c.e.ww2 ? "/img/angreifer.webp" : c.e.type === "training" ? "/img/school.webp" : "/img/patch.webp";

export function MonthCalendar({ items, lang, base, months = 4 }: { items: CalendarItem[]; lang: Lang; base: string; months?: number }) {
  const loc = lang === "it" ? "it-IT" : "en-GB";
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const wd = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(loc, { weekday: "short", timeZone: "UTC" }));
  const list = Array.from({ length: months }, (_, k) => {
    const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + k, 1));
    const lead = (first.getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    const cells = Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => {
      const n = i - lead + 1;
      if (n < 1 || n > days) return null;
      const key = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), n)).toISOString().slice(0, 10);
      return { n, key, ev: items.filter((c) => c.e.date.slice(0, 10) === key) };
    });
    return { title: first.toLocaleDateString(loc, { month: "long", year: "numeric", timeZone: "UTC" }), cells };
  });
  return (
    <div className="mcal">
      {list.map((_, k) => <input key={k} type="radio" name={`mcal-${lang}`} id={`mcal-${lang}-${k}`} defaultChecked={k === 0} className={`r${k}`} />)}
      {list.map((m, k) => (
        <div key={k} className={`month m${k}`}>
          <div className="mh">
            {k > 0 ? <label htmlFor={`mcal-${lang}-${k - 1}`} aria-label="prev">‹</label> : <span />}
            <b>{m.title}</b>
            {k < list.length - 1 ? <label htmlFor={`mcal-${lang}-${k + 1}`} aria-label="next">›</label> : <span />}
          </div>
          <div className="mg">
            {wd.map((w) => <span key={w} className="wd">{w}</span>)}
            {m.cells.map((c, i) => c === null ? <span key={i} className="pad" /> : (
              <div key={c.key} className={`d${c.key === today ? " today" : ""}${c.key < today ? " past" : ""}${c.ev.length ? " has" : ""}`}>
                <span className="n">{c.n}</span>
                {c.ev.map((it) => {
                  const src = icon(it);
                  const body = <>{src && <Image src={src} alt="" width={22} height={22} />}<span className="tt">{it.kind === "external" ? `${it.e.org}: ${it.e.title}` : it.e.title}</span><When iso={it.e.date} lang={lang} day={false} /></>;
                  return it.kind === "ours"
                    ? <Link key={it.e.id} className={`ce t-${it.e.type}`} href={`${base}/${it.e.id}`}>{body}</Link>
                    : <span key={it.e.id} className="ce ext">{body}</span>;
                })}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
