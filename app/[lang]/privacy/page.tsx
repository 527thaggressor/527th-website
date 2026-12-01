import type { Metadata } from "next";
import { isLang, LANGS } from "@/lib/i18n";
import { legal } from "@/lib/legal";

export function generateStaticParams() { return LANGS.map((lang) => ({ lang })); }
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return { title: legal(lang).privacy.title };
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const L = legal(isLang(l) ? l : "it"), d = L.privacy;
  return (
    <section className="band"><div className="in legal">
      <h1 className="page">{d.title}</h1>
      <p className="lead">{d.lead}</p>
      {d.sections.map(([h, ps]) => <section key={h}><h2 className="disp">{h}</h2>{ps.map((p) => <p key={p}>{p}</p>)}</section>)}
      <p className="meta">{L.updated}</p>
    </div></section>
  );
}
