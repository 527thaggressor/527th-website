import { Avatar } from "@/components/Avatar";
import { pageMeta, langOf } from "@/lib/page-meta";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { pilots, pilotBySlug, medal, MEDAL_BY_QUAL } from "@/lib/data";
import { t, formatMonth, formatMonthShort, isLang, LANGS, type Lang } from "@/lib/i18n";
import { Modex } from "@/components/PilotChip";
import { MedalBoard } from "@/components/MedalBoard";
import { capped, serviceTime } from "@/lib/stats";
import { isCampaign, CATALOG, medalName, medalText } from "@/lib/awards";
import { PATCHES, patchPairs } from "@/lib/patches";
import { ww2Sides } from "@/lib/module-matrix";
import { modulesOf } from "@/lib/modules-store";
import { profiles } from "@/lib/profiles";
import { StaffMotto } from "@/components/MottoField";
import { PilotFlightStats } from "@/components/stats/FlightStats";
import { PilotSummary } from "@/components/stats/PilotSummary";
import { topHooks, topLandings } from "@/lib/flight-log";
import { topRule } from "@/lib/top-rule";
import { withDefaults } from "@/lib/stats-params";
import type { FlightLog } from "@/lib/flight-log";
import { gulag } from "@/lib/gulag";
import { releaseText, plateDate } from "@/lib/gulag-core";

export const revalidate = 3600;   // data changes refresh it through the tags (pilots, flight-stats...)

export async function generateStaticParams() {
  const ps = await pilots();
  return LANGS.flatMap((lang) => ps.map((p) => ({ lang, slug: p.slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string; slug: string }> }): Promise<Metadata> {
  const { lang: l, slug } = await params;
  const p = await pilotBySlug(slug);
  return pageMeta(langOf(l), `/roster/${slug}`, p?.callsign);
}

export default async function PilotPage({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang: l, slug } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const p = await pilotBySlug(slug);
  if (!p) notFound();
  const d = t(lang);
  const prof = (await profiles())[p.discordId] ?? {};
  const motto = prof.motto !== undefined ? prof.motto : p.motto;
  // One list (Tommy, 6/12/2026): the main aircraft chosen in the profile; if none, the sheet's.
  const fav = Array.isArray(prof.top) ? prof.top : [];
  const ready = fav.length ? fav : p.combatReady;
  const en = lang === "en";
  const items = p.medals.flatMap((a) => {
    const m = medal(a.medal, lang);
    return m ? [{ medal: m, frame: a.frame, date: a.date ? formatMonth(a.date, lang) : "", by: a.by ?? "", description: m.description[lang] }] : [];
  });
  const founder = p.medals.some((a) => a.medal === "founder");
  // Tacview statistics (only with the database; empty log otherwise).
  const fs = process.env.DATABASE_URL ? await import("@/lib/db/flight-stats") : null;
  const log: FlightLog | null = fs ? await fs.flightLog().catch(() => null) : null;
  const sp = fs ? await fs.params().catch(() => null) : null;
  const P = withDefaults(sp ?? {});
  const hooks = log ? topHooks(log, topRule(P, "th"))[p.discordId] ?? [] : [];
  const lands = log ? topLandings(log, topRule(P, "tl"))[p.discordId] ?? [] : [];
  const jail = (await gulag())[p.discordId];
  const campaigns = items.filter((it) => isCampaign(it.medal.id));
  const patch = (k: keyof typeof PATCHES) => ({ src: PATCHES[k].src, name: PATCHES[k].name, text: PATCHES[k][lang] });
  const box = {
    slug: p.slug, download: lang === "en" ? "Download PNG" : "Scarica PNG",
    callsign: p.callsign, modex: p.modex ?? "", cadet: p.level === "cadet",
    pairs: patchPairs(p.slug, p.medals.map((a) => a.medal), p.qualifications, ww2Sides(await modulesOf(p))).map(([a, b]) => [patch(a), patch(b)] as [ReturnType<typeof patch>, ReturnType<typeof patch>]),
  };
  return (
    <>
      <section className="band ph">
        <div className="in">
          <Avatar src={p.avatar} name={p.callsign} />
          <div>
            <h1 className="disp"><Modex value={p.modex} /> {p.callsign}</h1>
            {p.aka && <span className="aka">AKA {p.aka} <small>{lang === "en" ? "on Discord" : "su Discord"}</small></span>}
            <span className="lvl1">{d.levelOne[p.level]}{hooks.map((k) => <span key={k} className="tophook">TOP HOOK · {k}</span>)}{lands.map((k) => <span key={"l" + k} className="tophook">TOP LANDING · {k}</span>)}{jail && <span className="gtag gt" tabIndex={0}>⛓ {en ? "Soon in the gulag" : "Presto nel gulag"}<span className="qtip" role="tooltip"><b>{releaseText(jail.until, Date.now(), en)}</b>{en ? "Jailed since" : "Incarcerato dal"} {plateDate(jail.since)}</span></span>}</span>
            {p.level === "cadet"
              ? <Image className="wing cadet" src="/img/wing_cadet.webp" alt="527th cadet wing" width={300} height={126} />
              : <Image className="wing" src="/img/wing.webp" alt="527th wings" width={340} height={118} />}
            <div className="quals">{founder && <QualTip cls="q f" label="Founder" medal="founder" en={lang === "en"} />}{p.qualifications.map((q) => <QualTip key={q} cls={q.endsWith("instructor") ? "q i" : "q"} label={d.quals[q]} medal={MEDAL_BY_QUAL[q]} en={lang === "en"} />)}</div>
          </div>
        </div>
      </section>
      <StaffMotto id={p.discordId} motto={motto} t={{ edit: en ? "Edit quote" : "Modifica frase", save: en ? "Save" : "Salva", cancel: en ? "Cancel" : "Annulla", hint: en ? "The pilot's quote" : "La frase del pilota" }} />
      <section className="band">
        <div className="in grid2 pilot">
          <div>
            <h2 className="disp">{d.sections.stats}</h2>
            <div className="kpi">
              <div><b>{capped(p.attendance.squadron)}</b><span>{d.stat.squadron}</span></div>
              <div><b>{capped(p.attendance.jatf)}</b><span>{d.stat.jatf}</span></div>
              <div><b>{p.attendance.food}</b><span>{d.stat.food}</span></div>
              {p.joined && <div><b className="up">{formatMonthShort(p.joined, lang)}</b><span>{d.stat.joined}</span></div>}
              {p.joined && <div className="wide"><b>{serviceTime(p.joined, lang)}</b><span>{d.stat.months}</span></div>}
            </div>
            {log && <PilotSummary log={log} pilotId={p.discordId} lang={lang} last={Number(sp?.gpaLast ?? 10)} />}
            <div className="ready">
              <h3>{d.pilot.ready}</h3>
              <p className="sub">{d.pilot.readyD}</p>
              <div className="planes">{ready.map((a) => <span key={a}>{a}</span>)}</div>
              {!fav.length && p.combatReadyExample && <p className="note">{d.pilot.readyEx}</p>}
            </div>
            {campaigns.length > 0 && (
              <div className="camp">
                <div>
                  <h3>{d.stat.campaigns}</h3>
                  <ul>{campaigns.map((c) => <li key={c.medal.id}>{c.medal.name}</li>)}</ul>
                </div>
                <b>{campaigns.length}</b>
              </div>
            )}
            <p className="note">{d.pilot.source}</p>
          </div>
          <div>
            <h2 className="disp" id="medagliere">{d.sections.medals}</h2>
            <MedalBoard items={items} empty={d.pilot.noMedals} hint={d.pilot.openCase} awarded={d.pilot.awarded} close={d.pilot.close} views={d.pilot.views} file={p.callsign.toLowerCase()} download={lang === "en" ? "Download PNG" : "Scarica PNG"} box={box} />
          </div>
        </div>
      </section>
      {log && <PilotFlightStats log={log} pilotId={p.discordId} lang={lang} />}
    </>
  );
}

// Qualification badge with a text-only bubble: medal name, its description and
// a pointer to the Medagliere below (Tommy 6/12).
function QualTip({ cls, label, medal, en }: { cls: string; label: string; medal?: string; en: boolean }) {
  const m = medal ? CATALOG.find((c) => c.id === medal) : undefined;
  if (!m) return <span className={cls}>{label}</span>;
  return (
    <span className={cls + " qt"} tabIndex={0}>{label}
      <span className="qtip" role="tooltip"><b>{medalName(m, en ? "en" : "it")}</b>{medalText(m, en ? "en" : "it")}<a href="#medagliere">{en ? "All the details: click (tap) the medal in the Medal case below" : "Tutti i dettagli: clicca (tocca) la medaglia nel Medagliere qui sotto"}</a></span>
    </span>
  );
}
