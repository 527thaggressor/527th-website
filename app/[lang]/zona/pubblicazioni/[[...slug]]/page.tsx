import { isLang, LANGS, type Lang } from "@/lib/i18n";
import { t as dict } from "@/lib/i18n";
import { zt } from "@/lib/zone";
import { pilots, medal } from "@/lib/data";
import { MembersOnly } from "@/components/Zone";
import { ZoneShell, type ZonePilot } from "@/components/zone/ZoneShell";
import { PubsIndex, PubReader } from "@/components/pubs/Pubs";

// Pubblicazioni (Tommy 8/12/2026): /zona/pubblicazioni is the section, /zona/pubblicazioni/<manual>/<page> reads a manual.
// The pages are the same for everyone; what each member may see comes from /api/zone/pubs.
export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang, slug: [] }));
}
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return { robots: { index: false }, title: zt(isLang(lang) ? lang : "it").pubs };
}
// The texts are read in the browser (/api/zone/pubs): the page only carries the menu of the Zona,
// refreshed through the tags. Once a day is enough (Vercel ISR Writes, 18/12/2026: 42% of all writes).
export const revalidate = 86400;

export default async function Pubs({ params }: { params: Promise<{ lang: string; slug?: string[] }> }) {
  const { lang: l, slug = [] } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const t = zt(lang);
  const all = await pilots();
  const zp: ZonePilot[] = all.map((p) => ({ discordId: p.discordId, callsign: p.callsign, modex: p.modex ?? "", slug: p.slug, level: p.level, quals: p.qualifications, attendance: p.attendance,
    ribbons: p.medals.flatMap((m) => { const d = medal(m.medal, lang); return d ? [{ id: d.id, name: d.name, src: d.ribbon }] : []; }) }));
  const [book, sid] = slug;
  return (
    <>
      <ZoneShell lang={lang} page="pubblicazioni" title={t.pubs} pilots={zp} quals={dict(lang).quals} t={{ zone: t.zone, plancia: t.plancia, profile: t.profile, modules: t.modules, events: t.events, debriefs: t.debriefs, greenie: "Landing Board", hangar: t.hangar, pubs: t.pubs, admin: t.admin }} />
      <section className="band zonep">
        <div className="in">
          <MembersOnly t={t} next={`/${lang}/zona/pubblicazioni${book ? `/${book}${sid ? `/${sid}` : ""}` : ""}`}>
            {book ? <PubReader lang={lang} bookKey={book} sid={sid} /> : <PubsIndex lang={lang} title={t.pubs} lead={t.pubsD} />}
          </MembersOnly>
        </div>
      </section>
    </>
  );
}
