import { notFound } from "next/navigation";
import { mapName } from "@/lib/dcs";
import { LANGS, isLang, type Lang } from "@/lib/i18n";
import { zt, ZONE_PAGES } from "@/lib/zone";
import { SECTIONS, ALL_MODULES, type MatrixRow } from "@/lib/module-matrix";
import { ModuleMatrix } from "@/components/ModuleMatrix";
import { events, AIRCRAFT, pilots } from "@/lib/data";
import { MembersOnly } from "@/components/Zone";
import { ModulePicker } from "@/components/ModulePicker";
import { Signup } from "@/components/Signup";
import { DiscordEmbed } from "@/components/DiscordEmbed";
import { TimeZonePicker } from "@/components/TimeZonePicker";
import { CalendarSubscribe } from "@/components/CalendarSubscribe";
import { MottoField } from "@/components/MottoField";
import { eventEmbed } from "@/lib/embed";
import { localTime, zulu } from "@/lib/time";

const SITE = process.env.SITE_URL ?? "https://527th.it";
import { When } from "@/components/When";
import { HangarFiles } from "@/components/HangarFiles";
import { AdminPanel } from "@/components/AdminPanel";
import { TopModules } from "@/components/TopModules";
import { OmmGuide } from "@/components/OmmGuide";
import { RequestDialog } from "@/components/FileRequests";
import { HangarManage } from "@/components/FtpBrowser";
import { EventWizard, NewEventButton, SiteEvents } from "@/components/EventWizard";
import { t as dict } from "@/lib/i18n";
import { NotifyPrefs } from "@/components/ops/NotifyPrefs";
import { MyGroup } from "@/components/Allies";

export function generateStaticParams() {
  return LANGS.flatMap((lang) => ZONE_PAGES.map((page) => ({ lang, page })));
}
export async function generateMetadata({ params }: { params: Promise<{ lang: string; page: string }> }) {
  const { lang: l, page } = await params;
  const t = zt(isLang(l) ? l : "it");
  const title = ({ profilo: t.profile, moduli: t.modules, admin: t.admin, eventi: t.events, hangar: t.hangar, "nuovo-evento": t.newEv } as Record<string, string>)[page];
  return { robots: { index: false }, ...(title ? { title } : {}) };
}

export const revalidate = 300;
// The static preview has no server and no database: there the table gets made-up
// ticks (never the real ones, which are private and only in the database).
const PREVIEW = process.env.PREVIEW_EXPORT === "1";
const sample = (list: { callsign: string; modex?: string | null }[]): MatrixRow[] => list.slice(0, 18).map((p, i) => ({
  name: p.callsign, modex: p.modex ?? "", has: ALL_MODULES.filter((_, j) => ((i + 3) * 7 + j * 13) % 5 < 2),
}));
const F = (path: string, size: number, date: string, source: "ftp" | "drive" = "ftp") => ({ path, name: path.split("/").pop()!, dir: path.split("/").slice(0, -1).join("/"), size, date, source });
const HANGAR_SAMPLE = process.env.PREVIEW_EXPORT === "1" ? [
  F("Livree/F-16C/527th_Viper_Aggressor.zip", 84e6, "2026-11-12"), F("Livree/F-A-18C/527th_Hornet_Grey.zip", 112e6, "2026-10-03"), F("Livree/AH-64D/527th_Apache.zip", 66e6, "2026-09-21"),
  F("Missioni/Silent Strait 2026/SS26_Giornata09.miz", 7.4e6, "2026-11-28"), F("Missioni/Training/Formazione_Caucaso.miz", 2.1e6, "2026-11-02"),
  F("Kneeboard/527th_SOP_Kneeboard.zip", 14e6, "2026-08-15"), F("Mod/A-4E-C_v2.3.zip", 410e6, "2026-07-30"), F("Manuali/JATF-OM-R04.pdf", 5.6e6, "2026-11-30", "drive"), F("Manuali/Regolamento 527th.pdf", 0.9e6, "2026-11-20", "drive"), F("Silent Strait 2026/Briefing giornata 9.pdf", 3.2e6, "2026-11-29", "drive"),
] : undefined;

export default async function Zone({ params }: { params: Promise<{ lang: string; page: string }> }) {
  const { lang: l, page } = await params;
  if (!(ZONE_PAGES as readonly string[]).includes(page)) notFound();
  const lang = (isLang(l) ? l : "it") as Lang;
  const t = zt(lang);
  // Small Discord pictures next to each pilot in the module table (public data).
  const avatars = page === "moduli" ? Object.fromEntries((await pilots()).flatMap((p) => (p.avatar && p.modex ? [[p.modex, p.avatar]] : []))) : {};
  const PRESET = PREVIEW && (page === "moduli" || page === "profilo") ? sample(await pilots()) : undefined;
  const title = { profilo: t.profile, moduli: t.modules, admin: t.admin, eventi: t.events, hangar: t.hangar, "nuovo-evento": t.newEv, gruppo: t.group }[page as (typeof ZONE_PAGES)[number]];
  const lead = { profilo: t.profileD, moduli: t.modulesD, admin: t.adminD, eventi: t.eventsD, hangar: t.hangarD, "nuovo-evento": t.newEvD, gruppo: t.groupD }[page as (typeof ZONE_PAGES)[number]];
  return (
    <section className="band zonep">
      <div className="in">
        <span className="k">{t.zone}</span>
        <h1 className="disp page">{title}</h1>
        <p className="lead">{lead}</p>
        <MembersOnly t={t} next={`/${lang}/zona/${page}`} guests={page === "eventi" || page === "gruppo" || page === "nuovo-evento"}>
          {page === "profilo" && <MottoField label={t.motto} hint={t.mottoHint} saved={t.mottoNote} save={t.mottoSave} done={t.mottoDone} local={t.mottoLocal} />}
          {page === "profilo" && <TopModules options={SECTIONS.filter((s) => s.id !== "map" && s.id !== "addon").flatMap((s) => s.cols)} t={t.top} />}
          {page === "profilo" && <CalendarSubscribe site={SITE} lang={lang} t={dict(lang).ev.sub} open />}
          {page === "profilo" && <NotifyPrefs lang={lang} />}
          {page === "profilo" && <TimeZonePicker label={t.tz} auto={t.tzAuto} note={t.tzNote} lang={lang} />}
          {page === "profilo" && <ModulePicker sections={SECTIONS} data={PRESET} lang={lang} t={t.db} owned={t.owned} />}
          {page === "moduli" && <ModuleMatrix sections={SECTIONS} groups={[["jet", "fc"], ["helo", "ww2", "mod"], ["map", "addon"]]} data={PRESET} avatars={avatars} lang={lang} t={t} />}
          {page === "admin" && <AdminPanel t={t} lang={lang} levelNames={t.adm.lv} qualNames={dict(lang).quals} />}
          {page === "eventi" && <NewEventButton lang={lang} label={t.newEv} />}
          {page === "eventi" && <SiteEvents t={t.db} lang={lang} />}
          {page === "gruppo" && <MyGroup lang={lang} />}
          {page === "nuovo-evento" && <EventWizard t={t} lang={lang} types={dict(lang).types} site={SITE} />}
          {page === "eventi" && (await events()).slice(0, 4).map((e) => (
            <article key={e.id} className="zev">
              <h3>{e.title}</h3>
              <p className="meta"><When iso={e.date} lang={lang} /> · {mapName(e.theatre, lang)}</p>
              {e.op ? <a className="btn s" href={`/${lang}/operazioni/${e.id}#voli`}>{lang === "en" ? "Sign up on the event page" : "Iscriviti nella pagina dell'evento"} →</a> : <Signup ev={e} t={t} aircraft={AIRCRAFT} />}
              {!e.dksOp && !e.op && <details className="embed">
                <summary>{t.embedT}</summary>
                <DiscordEmbed embed={eventEmbed(e, SITE, lang)} when={`${localTime(e.date, lang, "Europe/Rome")} (${zulu(e.date)})`} labels={{ copy: t.copy, copied: t.copied, post: t.post, note: t.embedNote }} />
              </details>}
            </article>
          ))}
          {page === "hangar" && <OmmGuide t={t.omm} />}
          {page === "hangar" && <RequestDialog t={t.adm.fm} lang={lang} />}
          {page === "hangar" && <HangarManage t={t.adm.ftp} lang={lang} label={t.manage} />}
          {page === "hangar" && <HangarFiles t={t.hf} lang={lang} preset={HANGAR_SAMPLE} />}
          {page === "hangar" && HANGAR_SAMPLE && <p className="meta">{t.hfSample}</p>}
        </MembersOnly>
      </div>
    </section>
  );
}
