import Link from "next/link";
import Image from "next/image";
import { t, type Lang } from "@/lib/i18n";
import { LangSwitch } from "./LangSwitch";
import { ZoneMenu } from "./Zone";
import { zt } from "@/lib/zone";
import { MenuReset } from "./MenuReset";

export function Header({ lang }: { lang: Lang }) {
  const d = t(lang).nav;
  return (
    <>
      <header className="site">
        <div className="in">
          <Link href={`/${lang}`} className="brand">
            <Image src="/img/patch.webp" alt="527th" width={44} height={50} priority />
            <span className="disp gname brandname">527<sup>th</sup> aggressor<br />squadron</span>
          </Link>
          {/* Phones: the menu folds behind a button (CSS-only toggle). */}
          <input type="checkbox" id={`navt-${lang}`} className="navt" aria-hidden />
          <label htmlFor={`navt-${lang}`} className="burger" aria-label={lang === "en" ? "Menu" : "Menu"}><i /><i /><i /></label>
          <MenuReset id={`navt-${lang}`} />
          <nav>
            {/* The home is the logo; "Squadriglia" opens the roster, with the liveries under it. */}
            <div className="navdd">
              <Link href={`/${lang}/roster`} className="ndbtn">{d.squadron} <span aria-hidden>▾</span></Link>
              <div className="dd">
                <Link href={`/${lang}/roster`}>{d.pilotsMenu}</Link>
                <Link href={`/${lang}/media/livree`}>{d.liveries}</Link>
              </div>
            </div>
            <Link href={`/${lang}/operazioni`}>{d.events}</Link>
            <Link href={`/${lang}/arruolamento`}>{d.recruit}</Link>
            <Link href={`/${lang}/media`}>{d.media}</Link>
            {/* Debriefing (DCSServerBot stats) stays hidden until switched on. */}
            <ZoneMenu lang={lang} t={zt(lang)} />
            <LangSwitch lang={lang} />
          </nav>
        </div>
      </header>
      <div className="tri" aria-hidden />
    </>
  );
}
