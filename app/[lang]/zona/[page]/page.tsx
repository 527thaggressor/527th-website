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
import { ZoneShell, type ZonePilot } from "@/components/zone/ZoneShell";
import { MyFlights, Plancia } from "@/components/zone/MyFlights";
import { opsItems } from "@/lib/ops-items";
import { t as dict } from "@/lib/i18n";
import { NotifyPrefs } from "@/components/ops/NotifyPrefs";
import { MyGroup } from "@/components/Allies";
import { ZoneGreenie } from "@/components/stats/ZoneGreenie";
import { withDefaults } from "@/lib/stats-params";

export function generateStaticParams() {
  return LANGS.flatMap((lang) => ZONE_PAGES.map((page) => ({ lang, page })));
}
export async function generateMetadata({ params }: { params: Promise<{ lang: string; page: string }> }) {
  const { lang: l, page } = await params;
  const t = zt(isLang(l) ? l : "it");
  const title = ({ plancia: t.plancia, profilo: t.profile, moduli: t.modules, admin: t.admin, eventi: t.events, greenie: t.greenie, hangar: t.hangar, gruppo: t.group } as Record<string, string>)[page];
  return { robots: { index: false }, ...(title ? { title } : {}) };
}

export const revalidate = 3600;   // data changes refresh it through the tags (pilots, profiles, modules...)
// The static preview has no server and no database: there the table gets made-up
// ticks (never the real ones, which are private and only in the database).
const PREVIEW = process.env.PREVIEW_EXPORT === "1";
const sample = (list: { callsign: string; modex?: string | null }[]): MatrixRow[] => list.slice(0, 18).map((p, i) => ({
  name: p.callsign, modex: p.modex ?? "", has: ALL_MODULES.filter((_, j) => ((i + 3) * 7 + j * 13) % 5 < 2),
}));
const F = (path: string, size: number, date: string, source: "ftp" | "drive" = "drive") => ({ path, name: path.split("/").pop()!, dir: path.split("/").slice(0, -1).join("/"), size, date, source });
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
  const title = { plancia: t.plancia, profilo: t.profile, moduli: t.modules, admin: t.admin, eventi: t.events, greenie: t.greenie, hangar: t.hangar, gruppo: t.group }[page as (typeof ZONE_PAGES)[number]];
  const lead = { plancia: "", profilo: t.profileD, moduli: t.modulesD, admin: t.adminD, eventi: t.eventsD, greenie: t.greenieD, hangar: t.hangarD, gruppo: t.groupD }[page as (typeof ZONE_PAGES)[number]];
  return (
    <>
    <ZoneShell lang={lang} page={page} title={title} pilots={zp} quals={dict(lang).quals} t={{ zone: t.zone, plancia: t.plancia, profile: t.profile, modules: t.modules, events: t.events, debriefs: t.debriefs, greenie: "Landing Board", hangar: t.hangar, pubs: t.pubs, admin: t.admin, group: t.group }} />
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
          {page === "greenie" && (glog ? <ZoneGreenie log={glog} lang={lang} params={withDefaults(gprm)} /> : <p className="meta">{lang === "en" ? "Statistics need the database." : "Le statistiche hanno bisogno del database."}</p>)}
          {page === "hangar" && <OmmGuide t={t.omm} lang={lang} />}
          {page === "hangar" && <HangarFiles t={t.hf} lang={lang} preset={HANGAR_SAMPLE} />}
          {page === "hangar" && HANGAR_SAMPLE && <p className="meta">{t.hfSample}</p>}
        </MembersOnly>
      </div>
    </section>
    </>
  );
}
