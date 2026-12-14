"use client";
import { GuideHost, openGuide } from "./guide/Guide";
import { topicOf } from "@/lib/guide/ops-guide";
import type { Lang } from "@/lib/i18n";

type T = ReturnType<typeof import("@/lib/zone").zt>["omm"];
// The Open Mod Manager guide in the Hangar (members and cadets), from the JATF manual 4.5 brought up
// to date (Tommy 14/12/2026): two cards (start, repositories) and under them every page of the
// guide; they open the site's guide window as in Operations. Text in lib/guide/ops-guide.ts.
export function OmmGuide({ t, lang }: { t: T; lang: Lang }) {
  const inner = (ic: string, title: string, d: string) => <><span className="ic">{ic}</span><span className="tx"><b>{title}</b><small>{d}</small></span><span className="go">{t.openG} ›</span></>;
  const pg = (id: string) => ({ type: "button" as const, onClick: () => openGuide("hangar-omm", id), children: topicOf("hangar-omm")?.sections.find((x) => x.id === id)?.title[lang] });
  return (
    <>
      <p className="k hk">{t.guides}</p>
      <div className="hguides">
        <button type="button" className="hgc" data-guide="hangar-omm/prima" data-guide-open onClick={() => openGuide("hangar-omm", "prima")}>{inner("OMM", t.g1c, t.g1s)}</button>
        <button type="button" className="hgc" data-guide="hangar-omm/repos" data-guide-open onClick={() => openGuide("hangar-omm", "repos")}>{inner("REPO", t.g2c, t.g2s)}</button>
      </div>
      <p className="hgidx"><span className="meta">{t.idx}</span>
        <button {...pg("prima")} data-guide="hangar-omm/prima" data-guide-open />
        <button {...pg("install")} data-guide="hangar-omm/install" data-guide-open />
        <button {...pg("canali")} data-guide="hangar-omm/canali" data-guide-open />
        <button {...pg("repos")} data-guide="hangar-omm/repos" data-guide-open />
        <button {...pg("pacchetti")} data-guide="hangar-omm/pacchetti" data-guide-open />
        <button {...pg("problemi")} data-guide="hangar-omm/problemi" data-guide-open />
      </p>
      <GuideHost lang={lang} />
    </>
  );
}
