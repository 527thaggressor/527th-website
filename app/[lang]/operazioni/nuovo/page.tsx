import { OpsGuide } from "@/components/guide/OpsGuide";
import { isLang, t as dict, type Lang } from "@/lib/i18n";
import { zt } from "@/lib/zone";
import { MembersOnly } from "@/components/Zone";
import { EventWizard } from "@/components/EventWizard";

const SITE = process.env.SITE_URL ?? "https://527th.it";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  return { robots: { index: false }, title: zt(isLang(l) ? l : "it").newEv };
}

// Flight Ops › Crea evento (Tommy 21/12/2026): the address says what the menu says (it was
// /zona/nuovo-evento, which now redirects here). Only the creation: normal, from DKS, from a
// Tacview, with the drafts. Cancel and delete are on the event page, in Strumenti dell'editor.
export default async function NewEvent({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const t = zt(lang);
  return (
    <section className="band zonep">
      <div className="in">
        <span className="k">Flight Ops</span>
        <h1 className="disp page">{t.newEv}</h1>
        <p className="lead">{t.newEvD}</p>
        <div className="opact"><OpsGuide lang={lang} host={false} topic="wiz-current" label={lang === "en" ? "Create event guide" : "Guida a Crea evento"} /></div>
        <MembersOnly t={t} next={`/${lang}/operazioni/nuovo`} guests>
          <EventWizard t={t} lang={lang} types={dict(lang).types} site={SITE} />
        </MembersOnly>
      </div>
    </section>
  );
}
