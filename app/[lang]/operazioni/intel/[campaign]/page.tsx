import { isLang, type Lang } from "@/lib/i18n";
import { IntelPage } from "@/components/ops/IntelPage";

export const metadata = { robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ lang: string; campaign: string }> }) {
  const { lang: l, campaign } = await params;
  const lang = (isLang(l) ? l : "it") as Lang;
  return <section className="band"><div className="in"><IntelPage lang={lang} campaign={decodeURIComponent(campaign)} /></div></section>;
}
