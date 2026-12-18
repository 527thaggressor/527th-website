import Image from "next/image";
import { pageMeta, langOf } from "@/lib/page-meta";
import type { Metadata } from "next";
import { mapName } from "@/lib/dcs";
import Link from "next/link";
import { events, nextEvent, pilots, calendar, isUpcoming } from "@/lib/data";
import { upcomingJatf } from "@/lib/jatf";
import { t, isLang, type Lang } from "@/lib/i18n";
import { CalendarCard, ExternalCard } from "@/components/EventCard";
import { SOCIAL } from "@/lib/social";
import { RosterFaces } from "@/components/RosterFaces";
import { HeroReel } from "@/components/HeroReel";
import { CalendarStrip } from "@/components/CalendarStrip";
import { Liveries } from "@/components/Liveries";
import { ModuleStats } from "@/components/ModuleStats";
import { liveriesView } from "@/lib/media-view";
import { When } from "@/components/When";

export const revalidate = 900;   // the JATF calendar has no tag: 15 minutes (Vercel ISR Writes, 18/12/2026)

const TILE_IMG = ["/img/patch.webp", "/img/jatf.webp", "/img/coin.webp", "/img/school.webp", "/img/wing.webp", "/medals/full-medals/food-meets.webp"];

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = langOf((await params).lang);
  return pageMeta(lang, "");
}

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const d = t(lang);
  const h = d.home;
  const ps = await pilots();
  const jatf = await upcomingJatf();
  const [evs, liv] = await Promise.all([events(), liveriesView()]);
  // "Prossime operazioni": only what is still to come (Tommy 7/12/2026: no past nights).
  const theirs = await import("@/lib/allies-store").then((m) => m.upcomingAllyEvents()).catch(() => []);
  const cal = calendar([...jatf, ...theirs], evs).filter((c) => isUpcoming(c.e));
  const flying = ps.filter((p) => p.level !== "cadet");
  const next = nextEvent(evs);
  const total = (k: "squadron" | "jatf") => ps.reduce((n, p) => n + p.attendance[k], 0);
  const ribbons = ps.reduce((n, p) => n + p.medals.length, 0);
  const years = new Date().getFullYear() - 2020;
  const fmt = (n: number) => n.toLocaleString(lang === "it" ? "it-IT" : "en-GB");
  return (
    <>
      {/* 1. Opening */}
      <section className="band hero">
        <HeroReel />
        <div className="in">
          <div>
            <h1 className="disp gname">527<sup>th</sup> <span>aggressor</span> squadron</h1>
            <p className="lead">{h.tagline}</p>
            <div className="acts">
              <Link className="btn" href={next ? `/${lang}/operazioni/${next.id}` : `/${lang}/operazioni`}>{h.nextOp}</Link>
              <Link className="btn o" href={`/${lang}/arruolamento`}>{h.join}</Link>
            </div>
            {next && <Link className="next" href={`/${lang}/operazioni/${next.id}`}>
              <span className="meta">{h.nextOp}</span><br />
              <b>{next.title}</b> · <When iso={next.date} lang={lang} /> · {mapName(next.theatre, lang)}
            </Link>}
          </div>
          <Image className="patch" src="/img/patch_emb.webp" alt="527th Aggressor Squadron" width={460} height={460} quality={92} sizes="(max-width: 820px) 300px, 460px" priority />
        </div>
      </section>

      {/* 2. Who we are (from the Operations Manual, sec. 1) */}
      <section className="band alt about">
        <div className="in">
          <div>
            <h2 className="disp">{h.aboutT}</h2>
            {h.about.map((x) => <p key={x.slice(0, 20)}>{x}</p>)}
          </div>
          <div className="facts">{h.facts.map(([n, s]) => <div key={s}><b>{n}</b><span>{s}</span></div>)}</div>
        </div>
      </section>

      {/* 3. Upcoming operations: ours + JATF and friends' Google Calendars */}
      <section className="band">
        <div className="in">
          <div className="sh"><h2 className="disp">{h.upcoming}</h2><Link href={`/${lang}/operazioni`}>{h.allOps} →</Link></div>
          <CalendarStrip items={cal} lang={lang} days={14} base={`/${lang}/operazioni`} />
          <p className="meta">{h.calNote}</p>
          <div className="grid2">{cal.slice(0, 4).map((c) => <CalendarCard key={c.e.id} item={c} lang={lang} />)}</div>
        </div>
      </section>

      {/* 4. Roster */}
      <section className="band">
        <div className="in">
          <div className="sh"><h2 className="disp">{h.roster}</h2><Link href={`/${lang}/roster`}>{h.seeRoster} →</Link></div>
          <p className="big-n"><b>{flying.length}</b> {h.pilots}</p>
          <RosterFaces base={`/${lang}/roster`} faces={flying.map((p) => ({ id: p.discordId, slug: p.slug, avatar: p.avatar, callsign: p.callsign, modex: p.modex ?? "", level: d.levelOne[p.level] }))} />
          <p className="meta center">{h.cadets}</p>
        </div>
      </section>

      {/* 5. What we do */}
      <section className="band alt">
        <div className="in">
          <h2 className="disp">{h.what}</h2>
          <div className="tiles">
            {h.tiles.map((x, i) => (
              <div className="tile" key={x.k}>
                <Image src={TILE_IMG[i]} alt="" width={64} height={64} />
                <div className="hd"><span className="k">{x.k}</span><h3>{x.t}</h3></div>
                <p>{x.d}</p>
              </div>
            ))}
          </div>
          <h3 className="sub">{h.fly}</h3>
          <Liveries aircraft={liv.aircraft} liveries={liv.liveries} all={h.all} empty={h.liveriesEmpty} />
          <ModuleStats title={h.hangarT} lead={h.hangarD} aircraft={h.hangarA} maps={h.hangarM} lang={lang} />
        </div>
      </section>

      {/* 6. JATF and external activities */}
      <section className="band jatf">
        <div className="in">
          <div>
            <span className="k">{h.jatfK}</span>
            <h2 className="disp">{h.jatfT}</h2>
            {h.jatf.map((x) => <p key={x.slice(0, 20)}>{x}</p>)}
            <ul className="jl">{h.jatfList.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
          <div>
            <div className="jlogos">
              <Image src="/img/jatf.webp" alt="Joint Air Task Force" width={120} height={120} />
              <figure><Image src="/img/jatf_council.webp" alt="JATF Board of Directors" width={120} height={120} /><figcaption>{h.council}</figcaption></figure>
              <figure><Image src="/img/jatf_cyber.webp" alt="JATF Cyber Operations" width={120} height={120} /><figcaption>{h.cyber}</figcaption></figure>
            </div>
            <div className="jn"><b>{fmt(total("jatf"))}</b><span>{d.counters.jatf}</span></div>
          </div>
          <div className="jev">
            <h3 className="sub">{h.jatfNext}</h3>
            <div className="jrow">{jatf.slice(0, 4).map((e) => <ExternalCard key={e.id} e={e} lang={lang} />)}</div>
          </div>
        </div>
      </section>

      {/* 7. Numbers */}
      <section className="band nums"><div className="in stats">
        <div><b>{years}</b><span>{d.counters.years}</span></div>
        <div><b>{fmt(total("squadron"))}</b><span>{d.counters.events}</span></div>
        <div><b>{fmt(total("jatf"))}</b><span>{d.counters.jatf}</span></div>
        <div><b>{fmt(ribbons)}</b><span>{h.medals}</span></div>
      </div></section>

      {/* 8. Recruitment */}
      <section className="band recruit">
        <div className="in">
          <Image src="/img/school.webp" alt="" width={110} height={114} />
          <div>
            <span className="k">{h.recruitK}</span>
            <h2 className="disp">{h.recruitT}</h2>
            <p>{h.recruitD}</p>
            <p>{h.recruitX}</p>
          </div>
          <Link className="btn" href={`/${lang}/arruolamento`}>{h.recruitB}</Link>
        </div>
      </section>

      {/* 9. Media and social */}
      <section className="band">
        <div className="in">
          <h2 className="disp">{h.media}</h2>
          <div className="soc big">{SOCIAL.map((x) => <a key={x.id} className={`sb s-${x.id}`} href={x.href} target="_blank" rel="noopener noreferrer">{x.name}</a>)}</div>
        </div>
      </section>
    </>
  );
}
