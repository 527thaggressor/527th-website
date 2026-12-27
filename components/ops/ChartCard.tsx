"use client";
// The small card of what was clicked on the chart layers of the Intel map: airway leg, waypoint, navaid, airspace,
// airfield with its SID and STAR waypoints (Tommy 26-27/12/2026). For simulation only: no sources written here.
import type { ReactNode } from "react";
import type { Lang } from "@/lib/i18n";
import { COORD_FORMATS, formatCoord } from "@/lib/coords";
import { clean, firstLevel, fl, isLevel, minAlt, ptOf, sameHit, type Chart, type Hit, type Leg } from "@/lib/chart";
import { CHART_COL } from "@/lib/chart-draw";
import { useCoordFormat } from "./CoordInput";

const TX = {
  it: { close: "Chiudi", both: "Doppio senso", one: "Senso unico", noDir: "Verso non indicato", to: "Verso", track: "Rotta magnetica", levels: "Livelli", odd: "dispari", even: "pari", from: "dal", about: "circa", closed: "Oggi è chiusa.",
    mea: "Quota minima (MEA)", top: "Limite superiore", below: "Sotto FL180", min: "Quota minima", limits: "Limiti", only: "Solo", none: "Non indicata", noneP: "Non indicati", noneM: "Non indicato", unl: "Illimitata",
    wp: "Waypoint", tp: "Waypoint terminale", must: "riporto obbligatorio", airways: "Aerovie", also: "Altro qui", free: "Spazio aereo a rotta libera", ch: "canale", cls: "classe", fmt: "Cambia il formato delle coordinate",
    noSid: "Waypoint di SID e STAR non disponibili.", twoCol: "I simboli in due colori valgono per SID e STAR.", op: "Opacità", x: "Radioaiuto" },
  en: { close: "Close", both: "Two-way", one: "One-way", noDir: "Direction not known", to: "To", track: "Magnetic track", levels: "Levels", odd: "odd", even: "even", from: "from", about: "about", closed: "Closed today.",
    mea: "Minimum altitude (MEA)", top: "Upper limit", below: "Below FL180", min: "Minimum altitude", limits: "Limits", only: "Only", none: "Not known", noneP: "Not known", noneM: "Not known", unl: "Unlimited",
    wp: "Waypoint", tp: "Terminal waypoint", must: "compulsory reporting point", airways: "Airways", also: "Also here", free: "Free route airspace", ch: "channel", cls: "class", fmt: "Change the coordinate format",
    noSid: "SID and STAR waypoints are not available.", twoCol: "Symbols in two colours belong to both SID and STAR.", op: "Opacity", x: "Navaid" },
};
/** The data files are in Italian: the words they hold, in English. */
const EN: Record<string, string> = {
  "Zona regolamentata": "Restricted area", "Zona pericolosa": "Danger area", "Zona vietata": "Prohibited area", "Zona di addestramento militare": "Military training area", "Zona di avviso": "Warning area", "Zona di allerta": "Alert area",
  "Zona riservata temporanea": "Temporary reserved area", "Zona segregata temporanea": "Temporary segregated area", "Corridoio aereo": "Air corridor", "Zona di controllo": "Control zone", "Zona di controllo di Berlino": "Berlin control zone",
  "Corridoio Berlino–Amburgo": "Berlin–Hamburg corridor", "Corridoio Berlino–Bückeburg": "Berlin–Bückeburg corridor", "Corridoio Berlino–Francoforte": "Berlin–Frankfurt corridor", Suolo: "Surface", "10.000 ft": "10,000 ft",
  "RNAV 5 sopra FL285": "RNAV 5 above FL285", "solo nei fine settimana": "weekends only", "Fuori servizio": "Out of service",
};
const NAV: Record<string, string> = { V: "VOR", VD: "VOR/DME", VT: "VORTAC", T: "TACAN", N: "NDB", D: "DME" };

export function ChartCard({ chart, hit, hits, go, close, lang, hl, setHl }: { chart: Chart | null; hit: Hit; hits: Hit[]; go: (h: Hit, keep?: boolean) => void; close: () => void; lang: Lang; hl: number; setHl: (v: number) => void }) {
  const L = TX[lang], [fmt, setFmt] = useCoordFormat(), w = (s: string) => (lang === "en" ? EN[s] ?? s : s), n3 = (v: number) => String(v).padStart(3, "0");
  const num = (v: number, d = 0) => v.toLocaleString(lang === "en" ? "en-GB" : "it-IT", { minimumFractionDigits: d, maximumFractionDigits: d });
  const alt = (v: number | null) => (v == null ? L.none : v >= 99900 ? L.unl : v >= 13000 ? fl(v) : `${num(v)} ft`);
  let known: string[] = [];
  const chips = (t: string, list: Hit[], keep?: boolean) => list.length > 0 && <div className="cc-also"><span>{t}</span>{list.map((h) => <button type="button" key={h.t + h.n} onClick={() => go(h, keep)}>{w(clean(h.n))}</button>)}</div>;
  const link = (n: string) => <button type="button" className="cc-lk" onClick={() => go({ t: "wp", n })}>{clean(n)}</button>;
  let head: ReactNode = null, body: ReactNode = null, name = w(clean(hit.n));

  if (hit.t === "aw") {
    const [a0, b0, lo, hi, c, nm, dir, there, back, pThere, pBack, circa, nav, shut] = hit.leg as Leg, us = c === "US", rev = dir === -1, a = rev ? b0 : a0, b = rev ? a0 : b0;
    const at = (v: number | null) => (v != null && v < 13000 && isLevel(c, v) ? fl(v) : alt(v)), deg = (v: number | null) => (v == null ? "" : `${circa ? `${L.about} ` : ""}${n3(v)}°`);
    const lev = (p: string | null) => (!p ? "" : (p === "O" ? L.odd : L.even) + (us || minAlt(c) || lo == null ? "" : ` ${L.from} ${at(firstLevel(lo, p))}`));
    const row = (t: string, v: string) => (v ? <><dt>{t}</dt><dd>{v}</dd></> : null), both = (...x: string[]) => x.filter(Boolean).join(", ");
    const spec = nav != null ? w(nav) : c === "IR" ? w("RNAV 5 sopra FL285") : chart?.nav[hit.n] ? w(chart.nav[hit.n]) : "";
    known = [a, b];
    head = <span className="cc-k">{link(a)}{dir === 0 ? " ⇄ " : dir == null ? " – " : " → "}{link(b)}</span>;
    body = <><p className="cc-k">{[dir === 0 ? L.both : dir == null ? L.noDir : L.one, `${num(nm, 1)} NM`, spec].filter(Boolean).join(" · ")}</p>
      <dl>
        {dir === 0 ? <>{row(`${L.to} ${clean(b0)}`, both(deg(there), lev(pThere)))}{row(`${L.to} ${clean(a0)}`, both(deg(back), lev(pBack)))}</> : dir != null ? <>{row(L.track, deg(rev ? back : there))}{row(L.levels, lev(rev ? pBack : pThere))}</> : null}
        {us ? <>{row(L.mea, alt(lo))}{hi ? row(L.top, hi === 17999 ? L.below : alt(hi)) : null}</>
          : minAlt(c) ? row(L.min, lo == null ? L.none : /^(EG|PL)$/.test(c) || (c === "W8" && lo >= 20000) ? fl(lo) : c === "W8" ? `${num(lo)} ft` : at(lo))
          : row(L.limits, lo == null ? L.noneP : lo === hi ? `${L.only} ${at(lo)}` : `${at(lo)} – ${at(hi)}`)}
      </dl>
      {shut ? <p className="cc-shut">{L.closed}</p> : null}</>;
  } else if (hit.t === "ap") {
    const ss = chart?.ss[hit.n], v = Object.values(ss ?? {}), count = (bit: number) => v.filter((x) => x & bit).length;
    if (hit.dcs !== hit.n) head = <span className="cc-k">{hit.dcs}</span>;
    body = !v.length ? <p className="cc-k">{L.noSid}</p> : <>
      {([[1, "SID", CHART_COL.sid], [2, "STAR", CHART_COL.star]] as const).map(([bit, t, c]) => count(bit) > 0 && <p key={t}><b style={{ color: c }}>▲ {t}</b>: {count(bit)} waypoint{lang === "en" && count(bit) !== 1 ? "s" : ""}</p>)}
      {v.includes(3) && <p className="cc-k">{L.twoCol}</p>}
      <label className="mm-sl">{L.op} <input type="range" min={10} max={100} step={5} value={Math.round(hl * 100)} onChange={(e) => setHl(+e.target.value / 100)} /> <b>{Math.round(hl * 100)}%</b></label></>;
  } else if (hit.t === "as") {
    const o = hit.o;
    head = <span className="cc-k">{w(o.t)}{o.c ? `, ${L.cls} ${o.c}` : ""}</span>;
    body = <p>{w(o.lo) || L.noneM} – {w(o.hi) || L.noneM}</p>;
  } else {
    const p = chart && ptOf(chart, hit.n); if (!p || !chart) return null;
    const nv = chart.nv[hit.n], must = chart.must.has(hit.n) ? `, ${L.must}` : "", aws: Hit[] = Object.entries(chart.aw).flatMap(([n, legs]) => { const leg = legs.find((z) => z[0] === hit.n || z[1] === hit.n); return leg ? [{ t: "aw" as const, n, leg }] : []; });
    known = aws.map((x) => x.n);
    const next = COORD_FORMATS[(COORD_FORMATS.findIndex((f) => f.id === fmt) + 1) % COORD_FORMATS.length], cur = COORD_FORMATS.find((f) => f.id === fmt)!;
    head = <span className="cc-k">{(nv ? NAV[nv[0]] ?? L.x : hit.t === "tp" ? L.tp : L.wp) + must}</span>;
    body = <>
      <div className="cc-co"><span>{formatCoord({ lat: p[2], lon: p[3] }, fmt)}</span><button type="button" title={L.fmt} onClick={() => setFmt(next.id)}>{cur[lang]}</button></div>
      {nv && <p className="cc-k">{[nv[3], nv[1] && `${nv[1]} ${nv[0] === "N" ? "kHz" : "MHz"}`, nv[2] && `${L.ch} ${nv[2]}`, nv[4] && w(nv[4])].filter(Boolean).join(" · ")}</p>}
      {hit.t === "tp" && (p[4] ?? "").split(" · ").filter(Boolean).map((u) => <p key={u}>{lang === "en" ? u.replace("avvicinamento", "approach").replace("procedure", "procedures") : u}</p>)}
      {hit.t === "wp" && p[4] && <p className="cc-k">{L.free}</p>}
      {chips(L.airways, aws)}</>;
  }
  if (hit.t === "ap" && !name) name = hit.dcs;
  return <div className="ccard" role="group" data-guide="intel-map/chart" aria-label={name}>
    <button type="button" className="cc-x" aria-label={L.close} onClick={close}>×</button>
    <div className="cc-h"><h4>{name}</h4>{head}</div>
    {body}
    {chips(L.also, hits.filter((h) => !sameHit(h, hit) && !known.includes(h.n)).slice(0, 6), true)}
  </div>;
}
