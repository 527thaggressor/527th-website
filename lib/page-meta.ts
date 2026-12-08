// Tab title and the it/en links between the two versions of a page (hreflang),
// so the browser tab says which page it is and Google pairs /it and /en (8/12/2026).
import type { Metadata } from "next";
import { isLang, t, type Lang } from "./i18n.ts";

export const langOf = (l: string): Lang => (isLang(l) ? l : "it");
/** path: the part after /it or /en, "" for the home. */
export function pageMeta(lang: Lang, path: string, title?: string): Metadata {
  return {
    ...(title ? { title } : {}),
    alternates: { canonical: `/${lang}${path}`, languages: { it: `/it${path}`, en: `/en${path}`, "x-default": `/it${path}` } },
  };
}
export const navTitle = (lang: Lang, k: keyof ReturnType<typeof t>["nav"]) => t(lang).nav[k];
