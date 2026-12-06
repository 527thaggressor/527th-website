import { Avatar } from "@/components/Avatar";
import Image from "next/image";
import { notFound } from "next/navigation";
import { pilots, pilotBySlug, medal } from "@/lib/data";
import { t, formatMonth, formatMonthShort, isLang, LANGS, type Lang } from "@/lib/i18n";
import { Modex } from "@/components/PilotChip";
import { MedalBoard } from "@/components/MedalBoard";
import { capped, serviceTime } from "@/lib/stats";
import { isCampaign } from "@/lib/awards";
import { PATCHES, patchPairs } from "@/lib/patches";
import { ww2Sides } from "@/lib/module-matrix";
import { modulesOf } from "@/lib/modules-store";
import { profiles } from "@/lib/profiles";
import { StaffMotto } from "@/components/MottoField";

export const revalidate = 600;

export async function generateStaticParams() {
  const ps = await pilots();
  return LANGS.flatMap((lang) => ps.map((p) => ({ lang, slug: p.slug })));
}

export default async function PilotPage({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang: l, slug } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  const p = await pilotBySlug(slug);
  if (!p) notFound();
  const d = t(lang);
  const prof = (await profiles())[p.discordId] ?? {};
  const motto = prof.motto !== undefined ? prof.motto : p.motto;
  const fav0 = Array.isArray(prof.top) ? prof.top : [];
  // Same aircraft as Combat Ready: shown once (Tommy, 3/12/2026).
  const fav = fav0.length && fav0.every((x) => p.combatReady.includes(x)) && fav0.length === p.combatReady.length ? [] : fav0;
  const en = lang === "en";
  const items = p.medals.flatMap((a) => {
    const m = medal(a.medal);
    return m ? [{ medal: m, frame: a.frame, date: a.date ? formatMonth(a.date, lang) : "", by: a.by ?? "", description: m.description[lang] }] : [];
  });
  const founder = p.medals.some((a) => a.medal === "founder");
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
            <span className="lvl1">{d.levelOne[p.level]}</span>
            {p.level === "cadet"
              ? <Image className="wing cadet" src="/img/wing_cadet.webp" alt="527th cadet wing" width={300} height={126} />
              : <Image className="wing" src="/img/wing.webp" alt="527th wings" width={340} height={118} />}
            <div className="quals">{founder && <span className="q f">Founder</span>}{p.qualifications.map((q) => <span key={q} className={q.endsWith("instructor") ? "q i" : "q"}>{d.quals[q]}</span>)}</div>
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
              <div><b className="up">{formatMonthShort(p.joined, lang)}</b><span>{d.stat.joined}</span></div>
              <div className="wide"><b>{serviceTime(p.joined, lang)}</b><span>{d.stat.months}</span></div>
            </div>
            <div className="ready">
              <h3>{d.pilot.ready}</h3>
              <p className="sub">{d.pilot.readyD}</p>
              <div className="planes">{p.combatReady.map((a) => <span key={a}>{a}</span>)}</div>
              {p.combatReadyExample && <p className="note">{d.pilot.readyEx}</p>}
              {fav.length > 0 && <><h3>{en ? "Most flown" : "I più volati"}</h3><div className="planes fav">{fav.map((a) => <span key={a}>{a}</span>)}</div></>}
            </div>
            {campaigns.length > 0 && (
              <div className="camp">
                <h3><b>{campaigns.length}</b> {d.stat.campaigns}</h3>
                <ul>{campaigns.map((c) => <li key={c.medal.id}>{c.medal.name}</li>)}</ul>
              </div>
            )}
            <p className="note">{d.pilot.source}</p>
          </div>
          <div>
            <h2 className="disp">{d.sections.medals}</h2>
            <MedalBoard items={items} empty={d.pilot.noMedals} hint={d.pilot.openCase} awarded={d.pilot.awarded} close={d.pilot.close} views={d.pilot.views} file={p.callsign.toLowerCase()} download={lang === "en" ? "Download PNG" : "Scarica PNG"} box={box} />
          </div>
        </div>
      </section>
    </>
  );
}
