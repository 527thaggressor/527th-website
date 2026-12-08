import Link from "next/link";
import { events } from "@/lib/data";
import { isLang, type Lang } from "@/lib/i18n";

export const revalidate = 300;
export const metadata = { robots: { index: false } };

// Flight Ops › Intel (Tommy 8/12/2026): the campaigns that have an Intel page, the latest first.
export default async function IntelIndex({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const by = new Map<string, { name: string; days: number; last: string; theatre?: string }>();
  for (const e of await events()) {
    const c = e.op?.campaign;
    if (!c || e.cancelled) continue;
    const o = by.get(c.name) ?? { name: c.name, days: 0, last: e.date, theatre: e.theatre || undefined };
    o.days = Math.max(o.days, c.day);
    if (e.date > o.last) o.last = e.date;
    by.set(c.name, o);
  }
  const list = [...by.values()].sort((a, b) => b.last.localeCompare(a.last));
  const en = lang === "en";
  return (
    <section className="band"><div className="in">
      <p className="k">Flight Ops</p>
      <h1 className="disp page">Intel</h1>
      <p className="lead">{en ? "The intel of each campaign, day by day, with the map." : "L'Intel di ogni campagna, giornata per giornata, con la mappa."}</p>
      {!list.length && <p className="meta">{en ? "No campaign yet." : "Ancora nessuna campagna."}</p>}
      <div className="intelidx">{list.map((c) => (
        <Link key={c.name} href={`/${lang}/operazioni/intel/${encodeURIComponent(c.name)}`} className="zcard">
          <b className="disp">{c.name}</b>
          <span className="meta">{[c.theatre, `Day 1–${c.days}`].filter(Boolean).join(" · ")}</span>
        </Link>
      ))}</div>
    </div></section>
  );
}
