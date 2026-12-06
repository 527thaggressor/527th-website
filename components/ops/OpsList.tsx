"use client";
// Operazioni (design v3, 6/12/2026): the next 527th op on top with the Day strip,
// a big month calendar coloured by type (JATF blue, Alleati green), the filters,
// then "In programma" and "Completate" as cards three per row.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Lang } from "@/lib/i18n";
import { KIND_COLORS } from "@/lib/ops";
import { useMe } from "../Zone";
import { CoverZoom } from "./CoverZoom";

export type ListKind = "campaign" | "operation" | "training" | "meeting" | "jatf" | "allies";
export type ListItem = {
  id: string; kind: ListKind; title: string; date: string; end: number; href?: string; external?: boolean; image?: string; theatre?: string; mission?: string;
  seats: { coal: "blue" | "red" | null; label: string }[]; cancelled?: boolean; updated?: boolean; campaign?: { name: string; day: number }; org?: string;
};
const TX = {
  it: { next: "Prossima operazione", starts: "Inizia tra", live: "In corso", seats: "posti", open: "Apri l'evento", upcoming: "In programma", done: "Completate", none: "Nessun evento con questi filtri.", all: "Tutti", mine: "Solo dove sono iscritto", jatf: "Eventi JATF", allies: "Eventi alleati", in: "ISCRITTO", reserve: "IN RISERVA", maybe: "FORSE", cancelled: "ANNULLATO", updated: "Aggiornato", more: "Mostra altre", kinds: { campaign: "Campagna", operation: "Operazione", training: "Training", meeting: "Riunione", jatf: "JATF", allies: "Alleati" }, mission: "Missione", today: "Oggi", ext: "Sito esterno ↗" },
  en: { next: "Next operation", starts: "Starts in", live: "Live", seats: "seats", open: "Open the event", upcoming: "Coming up", done: "Completed", none: "No events with these filters.", all: "All", mine: "Only where I'm signed up", jatf: "JATF events", allies: "Allied events", in: "SIGNED UP", reserve: "IN RESERVE", maybe: "MAYBE", cancelled: "CANCELLED", updated: "Updated", more: "Show more", kinds: { campaign: "Campaign", operation: "Operation", training: "Training", meeting: "Meeting", jatf: "JATF", allies: "Allies" }, mission: "Mission", today: "Today", ext: "External site ↗" },
};
const loc = (lang: Lang) => (lang === "en" ? "en-GB" : "it-IT");
const fmt = (iso: string, lang: Lang, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString(loc(lang), o);

function Left({ to, lang }: { to: number; lang: Lang }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (now == null) return <b className="cdown">--:--:--</b>;
  const s = Math.max(0, Math.floor((to - now) / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return <b className="cdown">{d ? `${d}${lang === "en" ? "d" : "g"} ` : ""}{String(h).padStart(2, "0")}h {String(m).padStart(2, "0")}m {String(s % 60).padStart(2, "0")}s</b>;
}

const fallback = (k: ListKind) => `/events/cover-${k}.webp`;
function Cover({ it, big = false }: { it: ListItem; big?: boolean }) {
  const [src, setSrc] = useState(it.image ?? fallback(it.kind));
  const [bad, setBad] = useState(false);
  if (big && !it.image) return <span className="opnocover big" style={{ ["--k" as string]: KIND_COLORS[it.kind] }}><img src={it.kind === "training" ? "/img/school.webp" : "/img/patch.webp"} alt="" /></span>;
  if (bad) return <span className={`opnocover k-${it.kind}${big ? " big" : ""}`} style={{ ["--k" as string]: KIND_COLORS[it.kind] }}><img src={it.kind === "training" ? "/img/school.webp" : it.kind === "jatf" ? "/img/jatf.webp" : "/img/patch.webp"} alt="" /></span>;
  return big ? <CoverZoom src={src} alt={it.title} href={it.href} /> : <span className="opcardcov"><img src={src} alt="" onError={() => (src === it.image ? setSrc(fallback(it.kind)) : setBad(true))} /></span>;
}

export function OpsList({ items, lang, next, days }: { items: ListItem[]; lang: Lang; next?: ListItem; days: { id: string; day: number; date: string; done: boolean }[] }) {
  const L = TX[lang];
  const me = useMe();
  const [mine, setMine] = useState<Record<string, string>>({});
  const [kinds, setKinds] = useState<ListKind[]>([]);
  const [mission, setMission] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [now, setNow] = useState(0);
  const [month, setMonth] = useState(0);
  const [moreDone, setMoreDone] = useState(false);
  useEffect(() => setNow(Date.now()), []);
  useEffect(() => { if (me) fetch("/api/zone/signup?mine=1", { cache: "no-store" }).then((r) => (r.ok ? r.json() : {})).then(setMine).catch(() => {}); }, [me]);
  const shown = useMemo(() => items.filter((i) => (!kinds.length || kinds.includes(i.kind)) && (!mission || i.mission === mission) && (!onlyMine || mine[i.id])), [items, kinds, mission, onlyMine, mine]);
  const cut = now || Date.parse(items[0]?.date ?? "") || 0;
  const upcoming = shown.filter((i) => i.end > cut);
  const done = shown.filter((i) => i.end <= cut && !i.external && !i.cancelled).reverse();
  const toggle = (k: ListKind) => setKinds((x) => (x.includes(k) ? x.filter((y) => y !== k) : [...x, k]));
  const missions = [...new Set(items.map((i) => i.mission).filter(Boolean))] as string[];

  // Month grid: Monday first.
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + month);
  const first = new Date(base.getFullYear(), base.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7, nDays = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((lead + nDays) / 7) * 7 }, (_, i) => (i - lead + 1 >= 1 && i - lead + 1 <= nDays ? i - lead + 1 : 0));
  const keyOf = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const byDay = new Map<string, ListItem[]>();
  for (const i of shown) { const k = keyOf(new Date(i.date)); byDay.set(k, [...(byDay.get(k) ?? []), i]); }
  const todayKey = keyOf(new Date());
  const wd = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(loc(lang), { weekday: "short" }));

  const badge = (i: ListItem) => mine[i.id] && <span className={`opbadge ${mine[i.id]}`}>{L[mine[i.id] as "in" | "reserve" | "maybe"]}</span>;
  const card = (i: ListItem) => {
    const body = <>
      <Cover it={i} />
      <span className="opcard-b">
        <span className="opcard-k"><span className="tag" style={{ background: KIND_COLORS[i.kind], color: "#111" }}>{i.external ? i.org : L.kinds[i.kind]}</span>{i.cancelled && <span className="tag no">{L.cancelled}</span>}{badge(i)}{i.updated && <span className="opdot" title={L.updated}>● {L.updated}</span>}</span>
        <b className="opcard-t">{i.title}</b>
        <span className="meta">{fmt(i.date, lang, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}{i.theatre ? ` · ${i.theatre}` : ""}{i.mission ? ` · ${i.mission}` : ""}</span>
        {i.seats.length > 0 && <span className="opcard-s">{i.seats.map((s) => <span key={s.coal ?? "x"} className={s.coal ? `pill sm c-${s.coal} on` : "pill sm"}>{s.label} {L.seats}</span>)}</span>}
        {i.external && <span className="meta">{L.ext}</span>}
      </span>
    </>;
    return i.href ? (i.external ? <a key={i.id} className={`opcard k-${i.kind}`} href={i.href} target="_blank" rel="noopener noreferrer">{body}</a> : <Link key={i.id} className={`opcard k-${i.kind}`} href={i.href}>{body}</Link>) : <div key={i.id} className={`opcard k-${i.kind}`}>{body}</div>;
  };

  return (
    <div className="opslist">
      {next && (
        <section className="opnext">
          <Cover it={next} big />
          <div className="opnext-b">
            <p className="k">{L.next}</p>
            <p className="opcard-k"><span className="tag" style={{ background: KIND_COLORS[next.kind], color: "#111" }}>{L.kinds[next.kind]}</span>{badge(next)}</p>
            <h2 className="disp"><Link href={next.href!}>{next.title}</Link></h2>
            <p className="opwhen">{fmt(next.date, lang, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p>
            <p className="meta">{[next.theatre, next.mission].filter(Boolean).join(" · ")}</p>
            <p className="opleft">{now && Date.parse(next.date) <= now ? <b className="cdown live">● {L.live}</b> : <>{L.starts} <Left to={Date.parse(next.date)} lang={lang} /></>}</p>
            {next.seats.length > 0 && <p className="opcard-s">{next.seats.map((s) => <span key={s.coal ?? "x"} className={s.coal ? `pill c-${s.coal} on` : "pill on c-all"}>{s.label} {L.seats}</span>)}</p>}
            {days.length > 1 && <nav className="opdays" aria-label={next.campaign?.name}>{days.map((d) => <Link key={d.id} href={`/${lang}/operazioni/${d.id}`} className={`${d.id === next.id ? "on" : ""}${d.done ? " done" : ""}`}><b>Day {d.day}</b><small>{fmt(d.date, lang, { day: "numeric", month: "short" })}</small></Link>)}</nav>}
            <Link className="btn s" href={next.href!}>{L.open} →</Link>
          </div>
        </section>
      )}

      <section className="opcal">
        <div className="opcal-h">
          <button type="button" className="x" onClick={() => setMonth(month - 1)} aria-label="‹">‹</button>
          <b>{first.toLocaleDateString(loc(lang), { month: "long", year: "numeric" })}</b>
          <button type="button" className="x" onClick={() => setMonth(month + 1)} aria-label="›">›</button>
          {month !== 0 && <button type="button" className="btn s o" onClick={() => setMonth(0)}>{L.today}</button>}
          <span className="oplegend">{(Object.keys(L.kinds) as ListKind[]).map((k) => <span key={k}><i style={{ background: KIND_COLORS[k] }} />{L.kinds[k]}</span>)}</span>
        </div>
        <div className="opgridcal">
          {wd.map((w) => <span key={w} className="wd">{w}</span>)}
          {cells.map((n, i) => {
            if (!n) return <span key={i} className="pad" />;
            const k = keyOf(new Date(first.getFullYear(), first.getMonth(), n));
            return (
              <div key={i} className={`d${k === todayKey ? " today" : ""}`}>
                <span className="n">{n}</span>
                {(byDay.get(k) ?? []).map((e) => {
                  const inner = <><i>{fmt(e.date, lang, { hour: "2-digit", minute: "2-digit" })}</i> {e.title}</>;
                  const st = { borderLeftColor: KIND_COLORS[e.kind], background: `${KIND_COLORS[e.kind]}26` };
                  return e.href ? <a key={e.id} className={`ce${e.cancelled ? " off" : ""}`} style={st} href={e.href} {...(e.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{inner}</a> : <span key={e.id} className="ce" style={st}>{inner}</span>;
                })}
              </div>
            );
          })}
        </div>
      </section>

      <div className="opfilters">
        <button type="button" className={kinds.length ? "chip" : "chip on"} onClick={() => setKinds([])}>{L.all}</button>
        {(Object.keys(L.kinds) as ListKind[]).map((k) => <button type="button" key={k} className={kinds.includes(k) ? "chip on" : "chip"} style={kinds.includes(k) ? { borderColor: KIND_COLORS[k], background: `${KIND_COLORS[k]}22` } : undefined} onClick={() => toggle(k)}><i className="dot" style={{ background: KIND_COLORS[k] }} />{L.kinds[k]}</button>)}
        {missions.length > 1 && <select value={mission} onChange={(e) => setMission(e.target.value)} aria-label={L.mission}><option value="">{L.mission}: {L.all.toLowerCase()}</option>{missions.map((m) => <option key={m}>{m}</option>)}</select>}
        {me && <label className="wopt"><input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} /> {L.mine}</label>}
      </div>

      <h2 className="disp sub">{L.upcoming}</h2>
      {upcoming.length ? <div className="opcards">{upcoming.map(card)}</div> : <p className="meta">{L.none}</p>}
      {done.length > 0 && <>
        <h2 className="disp sub">{L.done}</h2>
        <div className="opcards">{(moreDone ? done : done.slice(0, 9)).map(card)}</div>
        {!moreDone && done.length > 9 && <button type="button" className="btn s o" onClick={() => setMoreDone(true)}>{L.more}</button>}
      </>}
    </div>
  );
}
