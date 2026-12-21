import Link from "next/link";
import { pageMeta, langOf, navTitle } from "@/lib/page-meta";
import type { Metadata } from "next";
import { t, isLang, type Lang } from "@/lib/i18n";
import { SOCIAL, PROMO_VIDEO } from "@/lib/social";
import { shotsView, liveriesView } from "@/lib/media-view";
import { Slideshow } from "@/components/Slideshow";
import { MediaCover } from "@/components/MediaCover";
import { instagramPosts, IG_PROFILE } from "@/lib/instagram";
import { MediaManage } from "@/components/media/MediaManage";

export const revalidate = 3600;   // new pictures in the Drive folder show up on their own (within an hour: Vercel ISR Writes, 18/12/2026)

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = langOf((await params).lang);
  return pageMeta(lang, "/media", navTitle(lang, "media"));
}

export default async function Media({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: l } = await params;
  const [SHOTS, { liveries: LIVERIES }, IG] = await Promise.all([shotsView(), liveriesView(), instagramPosts()]);
  const d = t((isLang(l) ? l : "it") as Lang);
  return (
    <section className="band"><div className="in">
      <MediaCover pics={SHOTS.map((s) => ({ src: s.src, alt: [s.aircraft, s.desc].filter(Boolean).join(", ") }))}>
        <h1 className="page">{d.nav.media}</h1>
        <p className="lead">{d.media.lead}</p>
      </MediaCover>
      <MediaManage lang={l} kind="photo">
      <div className="soc big">{SOCIAL.map((s) => <a key={s.id} className={`sb s-${s.id}`} href={s.href} target="_blank" rel="noopener noreferrer">{s.name}</a>)}</div>
      <Link className="livbanner" href={`/${l}/media/livree`}>
        <span className="lbimgs">{LIVERIES.filter((x, i, a) => a.findIndex((y) => y.aircraft === x.aircraft) === i).slice(0, 4).map((x) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={x.src} src={x.thumb ?? x.src} alt={x.aircraft} loading="lazy" />)}</span>
        <span className="lbtxt"><b className="disp">{d.media.liveries}</b><span>{d.media.livLead}</span><em>{d.media.toLiv}</em></span>
      </Link>
      <h2 className="disp shots-h">{PROMO_VIDEO.title}</h2>
      <div className="promo-video">
        <iframe src={PROMO_VIDEO.embed} title={PROMO_VIDEO.title} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
      </div>
      {/* Latest Instagram posts, right after the video (Tommy, 7/12/2026); hidden until the account is linked. */}
      {IG.length > 0 && (
        <div className="igs">
          <div className="igh"><h2 className="disp shots-h">{d.media.igT}</h2><a href={IG_PROFILE} target="_blank" rel="noopener noreferrer">@527th_aggressor →</a></div>
          <div className="igrow">
            {IG.map((p) => (
              <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.image} alt={p.caption || d.media.igPost} loading="lazy" referrerPolicy="no-referrer" />
                {p.caption && <span>{p.caption}</span>}
                {p.video && <i>▶ {d.media.reel}</i>}
              </a>
            ))}
          </div>
          <p className="meta">{d.media.igNote}</p>
        </div>
      )}
      <h2 className="disp shots-h">{d.media.shots}</h2>
      <Slideshow shots={SHOTS} all={d.home.all} lang={l} />
      </MediaManage>
    </div></section>
  );
}
