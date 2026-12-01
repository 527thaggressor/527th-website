import Image from "next/image";
import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";
import { SOCIAL } from "@/lib/social";

// Three columns: logo and name, social links exactly at the page centre, motto.
export function Footer({ lang }: { lang: Lang }) {
  const d = t(lang).footer;
  return (
    <footer className="band">
      <div className="in foot">
        <div className="fbrand"><Image src="/img/patch.webp" alt="" width={38} height={43} /><div><b>527th Aggressor Squadron</b><br />{d.tagline}</div></div>
        <div className="soc">{SOCIAL.map((s) => <a key={s.id} href={s.href} target="_blank" rel="noopener noreferrer">{s.name}</a>)}</div>
        <div className="motto" lang="la" title={d.mottoT}>In arduis intrepidus</div>
        <nav className="legalnav"><Link href={`/${lang}/privacy`}>{d.privacy}</Link><Link href={`/${lang}/cookie`}>{d.cookie}</Link><a href="mailto:527thaggressor@gmail.com">527thaggressor@gmail.com</a></nav>
      </div>
    </footer>
  );
}
