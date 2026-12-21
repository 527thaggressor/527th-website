import Link from "next/link";
import { pageMeta, langOf, navTitle } from "@/lib/page-meta";
import type { Metadata } from "next";
import { t, isLang, LANGS, type Lang } from "@/lib/i18n";
import { liveryPacks } from "@/lib/media-view";
import { LiveryCard } from "@/components/LiveryCard";
import { LIVERY_GROUPS, LIVERY_MODULE_LIST } from "@/lib/liveries";
import { MediaManage, LiveryAdd } from "@/components/media/MediaManage";

export function generateStaticParams() { return LANGS.map((lang) => ({ lang })); }
export const revalidate = 3600;   // liveries dropped in the Drive folder show up on their own (within an hour: Vercel ISR Writes, 18/12/2026)
const anchor = (m: string) => `liv-${m.replace(/\W+/g, "")}`;

// Public showcase: one card per livery, grouped by module; a click opens its pictures.
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = langOf((await params).lang);
  return pageMeta(lang, "/media/livree", navTitle(lang, "liveries"));
}

export default async function Liveries({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const d = t(lang).media;
  const { modules: LIVERY_MODULES, packs: LIVERY_PACKS } = await liveryPacks();
  const count = (m: string) => LIVERY_PACKS.filter((x) => x.module === m).length;
  const info = (m: string) => LIVERY_MODULE_LIST.find((x) => x.name === m);
  // Modules grouped as on the nav (jets, helicopters, support, warbirds); a folder not in the list goes last.
  const groups = [...LIVERY_GROUPS.map((g) => ({ label: g[lang], mods: LIVERY_MODULES.filter((m) => info(m)?.group === g.id) })),
    { label: lang === "en" ? "Other" : "Altri", mods: LIVERY_MODULES.filter((m) => !info(m)) }].filter((g) => g.mods.length);
  const ordered = groups.flatMap((g) => g.mods);
  return (
    <section className="band"><div className="in">
      <Link className="meta" href={`/${lang}/media`}>{d.back}</Link>
      <h1 className="page">{d.liveries}</h1>
      <p className="lead">{d.livPride}</p>
      <p className="meta">{d.livLead}</p>
      <MediaManage lang={lang} kind="livery">
      <nav className="livnav">{groups.map((g) => (
        <div key={g.label} className="livgrp"><span className="gl">{g.label}</span>
          <div>{g.mods.map((m) => <a key={m} href={`#${anchor(m)}`} className={count(m) ? "" : "none"}>{m}{count(m) ? <b>{count(m)}</b> : null}</a>)}</div>
        </div>
      ))}</nav>
      {ordered.map((m) => {
        const list = LIVERY_PACKS.filter((x) => x.module === m);
        return (
          <section key={m} id={anchor(m)} className="livset">
            <h2 className="disp">{m} <small className="meta">{info(m)?.full[lang]}{list.length ? ` · ${list.length} ${d.livCount}` : ""}</small> <LiveryAdd lang={lang} module={m} /></h2>
            <div className="livgrid">
              {list.map((x) => <LiveryCard key={x.name} l={x} close={lang === "en" ? "Close" : "Chiudi"} />)}
              {!list.length && <div className="livcard empty"><span>{d.livSoon}</span></div>}
            </div>
          </section>
        );
      })}
      </MediaManage>
    </div></section>
  );
}
