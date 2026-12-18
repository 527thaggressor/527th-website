import { events } from "@/lib/data";
import { isOver } from "@/lib/ops";
import { mapName } from "@/lib/dcs";
import { isLang, type Lang } from "@/lib/i18n";
import { IntelIndex, type Camp } from "@/components/ops/IntelIndex";
import { OpsGuide } from "@/components/guide/OpsGuide";

export const revalidate = 3600;
export const metadata = { robots: { index: false } };

const LIVE_GAP = 21 * 86400_000;   // a campaign with no Day left to fly stays "in corso" for 3 weeks after the last one

// Flight Ops › Intel (Tommy 8/12/2026, version 2 of the previews): campaigns in progress on top
// (one = a wide card, two side by side, three per row), the concluded ones below, three per row.
// The Day bar: filled = flown (by Day number, so the days before the site count too), outlined = next
// Day already created, grey = later Days already created; a Day without an event has no block.
export default async function IntelIndexPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const now = Date.now();
  const by = new Map<string, { name: string; days: { n: number; date: string; over: boolean }[]; theatre?: string; image?: string; imgAt?: string; pvp: boolean }>();
  for (const e of await events()) {
    const c = e.op?.campaign;
    if (!c || e.cancelled) continue;
    const o = by.get(c.name) ?? { name: c.name, days: [], pvp: false };
    o.days.push({ n: c.day, date: e.date, over: isOver(e.date, e.op?.hours, now) });
    if (e.image && (!o.imgAt || e.date > o.imgAt)) { o.image = e.image; o.imgAt = e.date; }
    o.theatre ||= e.theatre || undefined;
    o.pvp ||= (e.op?.coals.length ?? 0) > 1;
    by.set(c.name, o);
  }
  const camps: Camp[] = [...by.values()].map((o) => {
    const days = o.days.sort((a, b) => a.n - b.n || a.date.localeCompare(b.date));
    const flown = Math.max(0, ...days.filter((d) => d.over).map((d) => d.n));
    const ahead = days.filter((d) => !d.over && d.n > flown);
    const lastDate = days.reduce((m, d) => (d.date > m ? d.date : m), "");
    return {
      name: o.name, theatre: mapName(o.theatre, lang) || undefined, image: o.image, pvp: o.pvp, flown,
      ahead: ahead.map((d) => d.n), next: ahead[0] ? { day: ahead[0].n, date: ahead[0].date } : undefined,
      live: ahead.length > 0 || now - Date.parse(lastDate) < LIVE_GAP, last: lastDate,
    };
  }).sort((a, b) => b.last.localeCompare(a.last));
  const en = lang === "en";
  return (
    <section className="band"><div className="in">
      <div className="iidx-top">
        <div>
          <p className="k">Flight Ops</p>
          <h1 className="disp page">Intel</h1>
          <p className="lead">{en ? "The intel gathered in flight, campaign by campaign: threats, targets and what has already been destroyed." : "L'Intel raccolta in volo, campagna per campagna: minacce, obiettivi e cosa è già stato distrutto."}</p>
        </div>
        <div className="opact"><OpsGuide lang={lang} topic="intel" label={en ? "Intel guide" : "Guida all'Intel"} /></div>
      </div>
      {!camps.length ? <p className="meta">{en ? "No campaign yet." : "Ancora nessuna campagna."}</p> : <IntelIndex lang={lang} camps={camps} />}
    </div></section>
  );
}
