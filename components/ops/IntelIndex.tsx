"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTz } from "@/components/When";
import { localTime } from "@/lib/time";
import type { IntelSum } from "@/app/api/zone/intel-index/route";

export type Camp = { name: string; theatre?: string; image?: string; pvp: boolean; flown: number; ahead: number[]; next?: { day: number; date: string }; live: boolean; last: string };

const T = {
  it: { live: "In corso", done: "Conclusa", camp: "Campagna", pvp: "PvP", flown: (n: number) => `${n} Day volati`, conf: "confermate", unc: "da confermare", dest: "distrutte", last: "Ultima Intel", by: "da", next: "Prossimo volo", open: "Apri l'Intel", review: "Rivedi l'Intel", n: (n: number) => `${n} Intel`, none: "Ancora nessuna Intel", hidden: (n: number) => `+${n} dell'altra coalizione, classificate`, concluded: "Campagne concluse" },
  en: { live: "In progress", done: "Concluded", camp: "Campaign", pvp: "PvP", flown: (n: number) => `${n} Days flown`, conf: "confirmed", unc: "unconfirmed", dest: "destroyed", last: "Latest Intel", by: "by", next: "Next flight", open: "Open the Intel", review: "Review the Intel", n: (n: number) => `${n} Intel`, none: "No Intel yet", hidden: (n: number) => `+${n} of the other coalition, classified`, concluded: "Concluded campaigns" },
};

export function IntelIndex({ lang, camps }: { lang: string; camps: Camp[] }) {
  const [sum, setSum] = useState<Record<string, IntelSum> | null>(null);
  useEffect(() => {
    fetch("/api/zone/intel-index", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => setSum(d?.campaigns ?? null)).catch(() => {});
  }, []);
  const live = camps.filter((c) => c.live), past = camps.filter((c) => !c.live);
  const t = T[lang === "en" ? "en" : "it"];
  return <>
    {live.length > 0 && <div className={`iig iig-${Math.min(live.length, 3)}`} data-guide="intel/campagne">
      {live.map((c, i) => <Card key={c.name} c={c} s={sum?.[c.name]} lang={lang} first={i === 0} wide={live.length === 1} />)}
    </div>}
    {past.length > 0 && <>
      {live.length > 0 && <p className="iig-h">{t.concluded}</p>}
      <div className="iig iig-3" data-guide={live.length ? undefined : "intel/campagne"}>
        {past.map((c, i) => <Card key={c.name} c={c} s={sum?.[c.name]} lang={lang} first={!live.length && i === 0} />)}
      </div>
    </>}
  </>;
}

function Card({ c, s, lang, first, wide }: { c: Camp; s?: IntelSum; lang: string; first: boolean; wide?: boolean }) {
  const t = T[lang === "en" ? "en" : "it"];
  const tz = useTz();
  const total = s ? s.active + s.unconfirmed + s.destroyed : 0;
  const blocks = [...Array.from({ length: c.flown }, () => "o"), ...c.ahead.map((_, i) => (i ? "l" : "n"))];
  return (
    <Link href={`/${lang}/operazioni/intel/${encodeURIComponent(c.name)}`} className={`iic${wide ? " wide" : ""}`}>
      <div className="iic-cv" style={c.image ? { backgroundImage: `url(${c.image})` } : undefined}>
        <div className="iic-t">
          <span className={`ichip ${c.live ? "live" : ""}`}>{c.live ? t.live : t.done}</span> <span className="ichip">{c.pvp ? `${t.camp} · ${t.pvp}` : t.camp}</span>
          <h2>{c.name}</h2>
        </div>
      </div>
      <div className="iic-bd">
        <div data-guide={first ? "intel/giorni" : undefined}>
          <div className="iic-k"><span>{c.theatre}</span><span>{t.flown(c.flown)}</span></div>
          {blocks.length > 0 && <div className="iic-days" title={blocks.length ? `Day 1–${c.flown}${c.ahead.length ? ` · ${c.ahead.map((n) => `Day ${n}`).join(", ")}` : ""}` : undefined}>{blocks.map((b, i) => <span key={i} className={b} />)}</div>}
        </div>
        {s && <div className="iic-st" data-guide={first ? "intel/stato" : undefined}>
          <span><b>{s.active}</b><i className="d a" />{t.conf}</span>
          <span><b>{s.unconfirmed}</b><i className="d u" />{t.unc}</span>
          <span><b>{s.destroyed}</b><i className="d x" />{t.dest}</span>
        </div>}
        {s?.last && <div className="iic-last"><span className="iic-kk">{t.last}</span><br /><b>{s.last.what}</b>{s.last.day ? ` · Day ${s.last.day}` : ""}{s.last.byName ? ` · ${t.by} ${s.last.byName}` : ""}</div>}
        {s && !s.last && <p className="meta iic-none">{t.none}</p>}
        {s && s.hidden > 0 && <p className="meta iic-none">{t.hidden(s.hidden)}</p>}
        {c.next && <div className="iic-next">{t.next}: <b suppressHydrationWarning>Day {c.next.day} · {localTime(c.next.date, lang, tz)}</b></div>}
        <div className="iic-ft"><span className="meta">{s ? `${t.n(total)}${c.theatre ? ` · ${c.theatre}` : ""}` : c.theatre}</span><span className="btn s">{c.live ? t.open : t.review}</span></div>
      </div>
    </Link>
  );
}
