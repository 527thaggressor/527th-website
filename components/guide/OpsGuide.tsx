"use client";
// "Guida alle operazioni" on the Operations page: only for who is signed in (members, cadets,
// allies who may join), never for visitors (Tommy 8/12).
import type { Lang } from "@/lib/i18n";
import { useMe } from "../Zone";
import { GuideButton, GuideHost } from "./Guide";

// The same big button opens the guide at the top of the other Operations pages too (Tommy 8/12):
// the event page (topic "event", or "after" once it is over); host=false where the page already has its GuideHost.
export function OpsGuide({ lang, topic = "ops", label, host = true }: { lang: Lang; topic?: string; label?: string; host?: boolean }) {
  const me = useMe();
  if (!me) return null;
  return <><GuideButton topic={topic} lang={lang} big label={label ?? (lang === "en" ? "Operations guide" : "Guida alle operazioni")} />{host && <GuideHost lang={lang} />}</>;
}
