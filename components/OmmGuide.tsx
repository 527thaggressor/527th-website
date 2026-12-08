"use client";
import { GuideHost, openGuide } from "./guide/Guide";
import type { Lang } from "@/lib/i18n";

type T = ReturnType<typeof import("@/lib/zone").zt>["omm"];
// Two short guides in the Hangar (members and cadets): set up Open Mod Manager, then add the
// 527th repositories (steps from the JATF manual, 4.5). Two cards that open the site's guide
// window, the same as in Operations (Tommy 8/12/2026); the text is in lib/guide/ops-guide.ts.
export function OmmGuide({ t, lang }: { t: T; lang: Lang }) {
  const inner = (ic: string, title: string, d: string) => <><span className="ic">{ic}</span><span className="tx"><b>{title}</b><small>{d}</small></span><span className="go">{t.openG} ›</span></>;
  return (
    <>
      <p className="k hk">{t.guides}</p>
      <div className="hguides">
        <button type="button" className="hgc" data-guide="hangar-omm/install" data-guide-open onClick={() => openGuide("hangar-omm", "install")}>{inner("OMM", t.g1c, t.g1s)}</button>
        <button type="button" className="hgc" data-guide="hangar-omm/repos" data-guide-open onClick={() => openGuide("hangar-omm", "repos")}>{inner("REPO", t.g2c, t.g2s)}</button>
      </div>
      <GuideHost lang={lang} />
    </>
  );
}
