import { OpsGuide } from "@/components/guide/OpsGuide";
import { notFound } from "next/navigation";
import { LANGS, isLang, type Lang } from "@/lib/i18n";
import { zt, ZONE_PAGES } from "@/lib/zone";
import { SECTIONS, ALL_MODULES, type MatrixRow } from "@/lib/module-matrix";
import { ModuleMatrix } from "@/components/ModuleMatrix";
import { pilots, medal } from "@/lib/data";
import { MembersOnly } from "@/components/Zone";
import { ModulePicker } from "@/components/ModulePicker";
import { TimeZonePicker } from "@/components/TimeZonePicker";
import { CalendarSubscribe } from "@/components/CalendarSubscribe";
import { MottoField } from "@/components/MottoField";

const SITE = process.env.SITE_URL ?? "https://527th.it";
import { HangarFiles } from "@/components/HangarFiles";
import { AdminPanel } from "@/components/AdminPanel";
import { TopModules } from "@/components/TopModules";
import { OmmGuide } from "@/components/OmmGuide";
import { RequestDialog } from "@/components/FileRequests";
import { EventWizard, SiteEvents } from "@/components/EventWizard";
import { ZoneShell, type ZonePilot } from "@/components/zone/ZoneShell";
import { MyFlights, Plancia } from "@/components/zone/MyFlights";
import { opsItems } from "@/lib/ops-items";
import { t as dict } from "@/lib/i18n";
import { NotifyPrefs } from "@/components/ops/NotifyPrefs";
import { MyGroup } from "@/components/Allies";
import { MyDebriefs } from "@/components/zone/MyDebriefs";
import { ZoneGreenie } from "@/components/stats/ZoneGreenie";
import { withDefaults } from "@/lib/stats-params";

export function generateStaticParams() {
  return LANGS.flatMap((lang) => ZONE_PAGES.map((page) => ({ lang, page })));
}
export async function generateMetadata({ params }: { params: Promise<{ lang: string; page: string }> }) {
  const { lang: l, page } = await params;
  const t = zt(isLang(l) ? l : "it");
  const title = ({ plancia: t.plancia, profilo: t.profile, moduli: t.modules, admin: t.admin, eventi: t.events, debrief: t.debriefs, greenie: t.greenie, hangar: t.hangar, "nuovo-evento": t.newEv, gruppo: t.group } as Record<string, string>)[page];
  return { robots: { index: false }, ...(title ? { title } : {}) };
}

export const revalidate = 3600;   // data changes refresh it through the tags (pilots, profiles, modules...)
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
  const all = await pilots();
  // Small Discord pictures next to each pilot in the module table (public data).
  const avatars = page === "moduli" ? Object.fromEntries(all.flatMap((p) => (p.avatar && p.modex ? [[p.modex, p.avatar]] : []))) : {};
  const PRESET = PREVIEW && (page === "moduli" || page === "profilo") ? sample(all) : undefined;
  // The pilot header of the Zona (layout B, Tommy 8/12/2026): public roster data only.
  const zp: ZonePilot[] = all.map((p) => ({ discordId: p.discordId, callsign: p.callsign, modex: p.modex ?? "", slug: p.slug, level: p.level, quals: p.qualifications, attendance: p.attendance,
    ribbons: p.medals.flatMap((m) => { const d = medal(m.medal, lang); return d ? [{ id: d.id, name: d.name, src: d.ribbon }] : []; }) }));
  const gfs = (page === "greenie" || page === "plancia") && process.env.DATABASE_URL ? await import("@/lib/db/flight-stats") : null;
  const [glog, gprm] = gfs ? await Promise.all([gfs.flightLog().catch(() => null), gfs.params().catch(() => ({}))]) : [null, {}];
  // Plancia: how many sorties and traps each pilot has, for the numbers on the two flight tiles.
  const fcount: Record<string, [number, number]> = {};
  if (page === "plancia" && glog) {
    glog.pilots.forEach((x) => { fcount[x.id] = [0, 0]; });
    for (const x of glog.sorties) { const id = glog.pilots[x.p]?.id; if (id) fcount[id][0]++; }
    for (const x of glog.passes) { const id = glog.pilots[x.p]?.id; if (id && x.result === "trap") fcount[id][1]++; }
  }
  const items = page === "plancia" || page === "eventi" ? (await opsItems(lang)).items.filter((i) => i.end > Date.now() - 60 * 86400_000) : [];
  const title = { plancia: t.plancia, profilo: t.profile, moduli: t.modules, admin: t.admin, eventi: t.events, debrief: t.debriefs, greenie: t.greenie, hangar: t.hangar, "nuovo-evento": t.newEv, gruppo: t.group }[page as (typeof ZONE_PAGES)[number]];
  const lead = { plancia: "", profilo: t.profileD, moduli: t.modulesD, admin: t.adminD, eventi: t.eventsD, debrief: t.debriefsD, greenie: t.greenieD, hangar: t.hangarD, "nuovo-evento": t.newEvD, gruppo: t.groupD }[page as (typeof ZONE_PAGES)[number]];
  // Nuovo evento now lives under Flight Ops (Tommy 8/12/2026): no Zona header there.
  if (page === "nuovo-evento") return (
    <section className="band zonep">
      <div className="in">
        <span className="k">Flight Ops</span>
        <h1 className="disp page">{title}</h1>
        <p className="lead">{lead}</p>
        <div className="opact"><OpsGuide lang={lang} host={false} topic="wiz-current" label={lang === "en" ? "Create event guide" : "Guida a Crea evento"} /></div>
        <MembersOnly t={t} next={`/${lang}/zona/${page}`} guests>
          {/* Serata già volata, anche fuori dagli eventi (Tommy 8/12/2026): dal Tacview nasce l'evento passato. */}
          <p className="zcard" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}><span>{lang === "en" ? "Already flown, maybe on another server? Upload the Tacview: it becomes a past event with name matching, attendance, statistics and debriefs." : "Già volata, magari su un altro server? Carica il Tacview: diventa un evento passato con abbinamento dei nomi, presenze, statistiche e debrief."}</span><a className="btn s o" href={`/${lang}/zona/admin#tacview`}>{lang === "en" ? "Event from a Tacview" : "Evento da Tacview"}</a></p>
          <SiteEvents t={t.db} lang={lang} />
          <EventWizard t={t} lang={lang} types={dict(lang).types} site={SITE} />
        </MembersOnly>
      </div>
    </section>
  );
  return (
    <>
    <ZoneShell lang={lang} page={page} title={title} pilots={zp} quals={dict(lang).quals} t={{ zone: t.zone, plancia: t.plancia, profile: t.profile, modules: t.modules, events: t.events, debriefs: t.debriefs, greenie: "Landing Board", hangar: t.hangar, pubs: t.pubs, admin: t.admin }} />
    <section className="band zonep">
      <div className="in">
        <MembersOnly t={t} next={`/${lang}/zona/${page}`} guests={page === "eventi" || page === "gruppo"}>
          {/* Pannello admin (Tommy 9/12/2026): no double header, each section has its own title. */}
          {page !== "plancia" && page !== "admin" && <h2 className="disp zh">{title}</h2>}
          {lead && page !== "admin" && <p className="lead">{lead}</p>}
          {page === "plancia" && <Plancia items={items} lang={lang} pilots={zp} count={all.length} fcount={fcount} t={{ profile: t.profile, modules: t.modules, events: t.events, hangar: t.hangar, menuD: t.menuD }} />}
          {page === "profilo" && <div className="zprof">
            <div className="zcol">
              <div className="zcard"><MottoField label={t.motto} hint={t.mottoHint} saved={t.mottoNote} save={t.mottoSave} done={t.mottoDone} local={t.mottoLocal} />
                <TopModules options={SECTIONS.filter((s) => s.id !== "map" && s.id !== "addon").flatMap((s) => s.cols)} t={t.top} /></div>
              <div className="zcard"><TimeZonePicker label={t.tz} auto={t.tzAuto} note={t.tzNote} lang={lang} /></div>
              <div className="zcard"><CalendarSubscribe site={SITE} lang={lang} t={dict(lang).ev.sub} open /></div>
              <div className="zcard"><NotifyPrefs lang={lang} /></div>
            </div>
            <div className="zcard zmods"><ModulePicker sections={SECTIONS} data={PRESET} lang={lang} t={t.db} owned={t.owned} /></div>
          </div>}
          {page === "moduli" && <ModuleMatrix sections={SECTIONS} groups={[["jet", "fc"], ["helo", "ww2", "mod"], ["map", "addon"]]} data={PRESET} avatars={avatars} lang={lang} t={t} />}
          {page === "admin" && <AdminPanel t={t} lang={lang} levelNames={t.adm.lv} qualNames={dict(lang).quals} />}
          {page === "eventi" && <MyFlights items={items} lang={lang} />}
          {page === "gruppo" && <MyGroup lang={lang} />}
          {page === "debrief" && <MyDebriefs lang={lang} />}
          {page === "greenie" && (glog ? <ZoneGreenie log={glog} lang={lang} params={withDefaults(gprm)} /> : <p className="meta">{lang === "en" ? "Statistics need the database." : "Le statistiche hanno bisogno del database."}</p>)}
          {page === "hangar" && <OmmGuide t={t.omm} lang={lang} />}
          {page === "hangar" && <RequestDialog t={t.adm.fm} lang={lang} />}
          {page === "hangar" && <HangarFiles t={t.hf} lang={lang} preset={HANGAR_SAMPLE} ftpT={t.adm.ftp} />}
          {page === "hangar" && HANGAR_SAMPLE && <p className="meta">{t.hfSample}</p>}
        </MembersOnly>
      </div>
    </section>
    </>
  );
}
