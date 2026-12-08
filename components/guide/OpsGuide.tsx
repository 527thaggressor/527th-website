"use client";
// "Guida alle operazioni" on the Operations page: only for who is signed in (members, cadets,
// allies who may join), never for visitors (Tommy 8/12).
import type { Lang } from "@/lib/i18n";
import { useMe } from "../Zone";
import { GuideButton, GuideHost } from "./Guide";

export function OpsGuide({ lang }: { lang: Lang }) {
  const me = useMe();
  if (!me) return null;
  return <><GuideButton topic="ops" lang={lang} big label={lang === "en" ? "Operations guide" : "Guida alle operazioni"} /><GuideHost lang={lang} /></>;
}
