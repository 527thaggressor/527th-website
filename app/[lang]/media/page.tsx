import Link from "next/link";
import { t, isLang, type Lang } from "@/lib/i18n";
import { SOCIAL, PROMO_VIDEO } from "@/lib/social";
import { shotsView, liveriesView } from "@/lib/media-view";
import { Slideshow } from "@/components/Slideshow";
import { MediaCover } from "@/components/MediaCover";

export const revalidate = 600;   // new pictures in the Drive folder show up on their own

export default async function Media({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const [SHOTS, { liveries: LIVERIES }] = await Promise.all([shotsView(), liveriesView()]);
  const d = t((isLang(l) ? l : "it") as Lang);
  return (
    <section className="band"><div className="in">
      <MediaCover pics={SHOTS.map((s) => s.src)}>
        <h1 className="page">{d.nav.media}</h1>
        <p className="lead">{d.media.lead}</p>
      </MediaCover>
      <div className="soc big">{SOCIAL.map((s) => <a key={s.id} className={`sb s-${s.id}`} href={s.href} target="_blank" rel="noopener noreferrer">{s.name}</a>)}</div>
      <Link className="livbanner" href={`/${l}/media/livree`}>
        <span className="lbimgs">{LIVERIES.filter((x, i, a) => a.findIndex((y) => y.aircraft === x.aircraft) === i).slice(0, 4).map((x) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={x.src} src={x.src} alt="" loading="lazy" />)}</span>
        <span className="lbtxt"><b className="disp">{d.media.liveries}</b><span>{d.media.livLead}</span><em>{d.media.toLiv}</em></span>
      </Link>
      <h2 className="disp shots-h">{PROMO_VIDEO.title}</h2>
      <div className="promo-video">
        <iframe src={PROMO_VIDEO.embed} title={PROMO_VIDEO.title} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
      </div>
      <h2 className="disp shots-h">{d.media.shots}</h2>
      <Slideshow shots={SHOTS} all={d.home.all} />
    </div></section>
  );
}
