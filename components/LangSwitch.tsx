"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Lang } from "@/lib/i18n";

export function LangSwitch({ lang }: { lang: Lang }) {
  const path = usePathname() ?? `/${lang}`;
  const rest = path.replace(/^\/(it|en)/, "");
  return (
    <span className="lang">
      <Link className="fl it" href={`/it${rest}`} aria-current={lang === "it" ? "true" : undefined}><span>IT</span></Link>
      <Link className="fl en" href={`/en${rest}`} aria-current={lang === "en" ? "true" : undefined}><span>EN</span></Link>
    </span>
  );
}
