import Image from "next/image";
import { pageMeta, langOf, navTitle } from "@/lib/page-meta";
import type { Metadata } from "next";
import { t, isLang, type Lang } from "@/lib/i18n";
import { SOCIAL } from "@/lib/social";
import { ModuleStats } from "@/components/ModuleStats";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = langOf((await params).lang);
  return pageMeta(lang, "/arruolamento", navTitle(lang, "recruit"));
}

export default async function Recruit({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const d = t((isLang(l) ? l : "it") as Lang);
  const j = d.join;
  const discord = SOCIAL.find((s) => s.id === "discord")!.href;
  return (
    <>
      <section className="band"><div className="in join-top">
        <div>
          <span className="k">{d.home.recruitK}</span>
          <h1 className="page">{d.nav.recruit}</h1>
          <p className="lead">{j.lead}</p>
          <p>{d.home.recruitX}</p>
          <a className="btn" href={discord} target="_blank" rel="noopener noreferrer">{j.cta}</a>
        </div>
        <Image src="/img/school.webp" alt="527th Tactical School" width={260} height={270} unoptimized />
      </div></section>
      <section className="band alt"><div className="in">
        <h2 className="disp">{j.stepsT}</h2>
        <ol className="steps">{j.steps.map(([h, p], i) => <li key={h}><b>{String(i + 1).padStart(2, "0")}</b><h3>{h}</h3><p>{p}</p></li>)}</ol>
      </div></section>
      <section className="band"><div className="in">
        <div className="grid2">
          <div>
            <h2 className="disp">{j.needT}</h2>
            <ul className="ticks">{j.need.map((x) => <li key={x}>{x}</li>)}</ul>
            <p className="meta">{j.noNeed}</p>
          </div>
          <div>
            <h2 className="disp">{j.afterT}</h2>
            <ul className="ticks">{j.after.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        </div>
        <h2 className="disp" style={{ marginTop: 48 }}>{j.faqT}</h2>
        <div className="grid2 faqcols">
          {[0, 1].map((c) => { const h = Math.ceil(j.faq.length / 2); return (
            <div key={c}>{j.faq.slice(c ? h : 0, c ? undefined : h).map(([q, a]) => <details key={q} className="faq fold"><summary>{q}</summary><p>{a}</p></details>)}</div>
          ); })}
        </div>
      </div></section>
      <section className="band alt"><div className="in">
        <ModuleStats title={d.home.hangarT} lead={j.modsD} aircraft={d.home.hangarA} maps={d.home.hangarM} lang={l} />
      </div></section>
    </>
  );
}
