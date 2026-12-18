"use client";
import { DraftsBox } from "./DraftsBox";
// Operazioni (design lista-operazioni-v3, 6/12/2026): the next 527th op on top
// (cover, Day strip, countdown, seats per coalition, my seat), the big month
// calendar coloured by type (JATF blue, Alleati green), the filter bar, then
// "In programma" and "Completate" as cards three per row.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Lang } from "@/lib/i18n";
import { KIND_COLORS, ownsAircraft, type Coal } from "@/lib/ops";
import { useMe } from "../Zone";
import { CoverZoom } from "./CoverZoom";

export type ListKind = "campaign" | "operation" | "training" | "meeting" | "impromptu" | "free" | "jatf" | "allies";
export type SeatLine = { coal: Coal; text: string; pct: number | null };
export type ListItem = {
  id: string; kind: ListKind; title: string; date: string; end: number; href?: string; external?: boolean; image?: string; theatre?: string; mission?: string;
  seats: SeatLine[]; cancelled?: boolean; test?: boolean; updated?: boolean; campaign?: { name: string; day: number }; org?: string;
  hours?: number | null; coals?: Coal[]; tags?: string[]; names?: Record<string, string>; aircraft?: string[];
  done?: { flown: number; blue: number; red: number; files: number; tacview: boolean; debriefs: number | null; flights: number };
};
type Mine = { s: "in" | "reserve" | "maybe"; flight?: string; slot?: number };
const TX = {
  it: {
    next: "Prossima operazione del 527th", days: "giorni", hours: "ore", mins: "min", live: "In corso", open: "Apri l'evento", upcoming: "In programma", done: "Completate", none: "Nessun evento con questi filtri.",
    show: "Mostra", all: "Tutti", mission: "Missione", mine: "Solo dove sono iscritto", in: "ISCRITTO", reserve: "IN RISERVA", maybe: "FORSE", notIn: "NON ISCRITTO", cancelled: "ANNULLATO", updated: "Aggiornato", more: "Mostra altre",
    kinds: { campaign: "Campagna", operation: "Operazione", training: "Training", meeting: "Riunione", impromptu: "Volo improvvisato", free: "Volo libero", jatf: "JATF", allies: "Alleati" }, kindsPl: { campaign: "Campagne", operation: "Operazioni", training: "Training", meeting: "Riunioni", impromptu: "Voli improvvisati", free: "Voli liberi", jatf: "JATF", allies: "Alleati" },
    calHint: "Orari in Zulu · clic su un evento per aprirlo", dayHint: "Clic su una giornata per aprirla.", today: "Oggi", ext: "Sito esterno", extSeats: "Iscrizioni sul loro sito",
    blue: "BLU", red: "ROSSA", vs: "vs", noDur: "durata non specificata", completed: "COMPLETATA", present: "presenti", files: "file", debrief: "debrief", hangar: "{n} voli in hangar per te", hangar1: "1 volo in hangar per te",
  },
  en: {
    next: "Next 527th operation", days: "days", hours: "hours", mins: "min", live: "Live", open: "Open the event", upcoming: "Coming up", done: "Completed", none: "No events with these filters.",
    show: "Show", all: "All", mission: "Mission", mine: "Only where I'm signed up", in: "SIGNED UP", reserve: "IN RESERVE", maybe: "MAYBE", notIn: "NOT SIGNED UP", cancelled: "CANCELLED", updated: "Updated", more: "Show more",
    kinds: { campaign: "Campaign", operation: "Operation", training: "Training", meeting: "Meeting", impromptu: "Impromptu flight", free: "Free flight", jatf: "JATF", allies: "Allies" }, kindsPl: { campaign: "Campaigns", operation: "Operations", training: "Training", meeting: "Meetings", impromptu: "Impromptu flights", free: "Free flights", jatf: "JATF", allies: "Allies" },
    calHint: "Times in Zulu · click an event to open it", dayHint: "Click a day to open it.", today: "Today", ext: "External site", extSeats: "Sign-ups on their site",
    blue: "BLUE", red: "RED", vs: "vs", noDur: "duration not given", completed: "COMPLETED", present: "flew", files: "files", debrief: "debrief", hangar: "{n} flights in your hangar", hangar1: "1 flight in your hangar",
  },
};
const loc = (lang: Lang) => (lang === "en" ? "en-GB" : "it-IT");
// The server renders in the squadron's time zone; after hydration the reader's own one (no mismatch).
let TZ: string | undefined = "Europe/Rome";
const fmt = (iso: string, lang: Lang, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString(loc(lang), { ...o, timeZone: TZ });
const zulu = (iso: string) => `${new Date(iso).toISOString().slice(11, 16).replace(":", "")}Z`;
const dur = (h: number | null | undefined, L: (typeof TX)["it"]) => (h == null ? L.noDur : `${String(h).replace(".5", ",5")} h`);

function Countdown({ to, lang }: { to: number; lang: Lang }) {
  const L = TX[lang];
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 20_000); return () => clearInterval(t); }, []);
  const s = now == null ? null : Math.max(0, Math.floor((to - now) / 1000));
  const box = (v: number | null, l: string) => <div><b>{v == null ? "--" : String(v).padStart(2, "0")}</b><small>{l}</small></div>;
  return <div className="ocnt">{box(s == null ? null : Math.floor(s / 86400), L.days)}{box(s == null ? null : Math.floor((s % 86400) / 3600), L.hours)}{box(s == null ? null : Math.floor((s % 3600) / 60), L.mins)}</div>;
}

const fallback = (k: ListKind) => `/events/cover-${k}.webp`;
const logo = (k: ListKind) => (k === "training" ? "/img/school.webp" : k === "jatf" ? "/img/jatf.webp" : "/img/patch.webp");
function Cover({ it }: { it: ListItem }) {
  const [src, setSrc] = useState(it.image ?? fallback(it.kind));
  const [bad, setBad] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  const fail = () => (src === it.image ? setSrc(fallback(it.kind)) : setBad(true));
  // an image that failed before hydration never fires onError: check it once mounted
  useEffect(() => { const i = ref.current; if (i && i.complete && !i.naturalWidth) fail(); });
  if (bad) return <span className={`ocph k-${it.kind}`}><img src={logo(it.kind)} alt="" /></span>;
  return <span className="ocov" style={{ ["--img" as string]: `url("${src}")` }}><img ref={ref} src={src} alt="" onError={fail} /></span>;
}

export function OpsList({ items, lang, next, days }: { items: ListItem[]; lang: Lang; next?: ListItem; days: { id: string; day: number; date: string; done: boolean }[] }) {
  const L = TX[lang];
  const me = useMe();
  const [mine, setMine] = useState<Record<string, Mine>>({});
  const [modules, setModules] = useState<string[] | null>(null);
  const [kinds, setKinds] = useState<ListKind[]>([]);
  const [missions, setMissions] = useState<string[]>([]);
  const [onlyMine, setOnlyMine] = useState(false);
  const [now, setNow] = useState(0);
  const [month, setMonth] = useState(0);
  const [moreDone, setMoreDone] = useState(false);
  const [moreUp, setMoreUp] = useState(false);
  useEffect(() => { TZ = undefined; setNow(Date.now()); }, []);
  useEffect(() => {
    if (!me) return;
    fetch("/api/zone/signup?mine=1", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j?.st) { setMine(j.st); setModules(j.modules ?? []); } }).catch(() => {});
  }, [me]);
  const shown = useMemo(() => items.filter((i) => (!kinds.length || kinds.includes(i.kind)) && (!missions.length || (i.mission && missions.includes(i.mission))) && (!onlyMine || mine[i.id])), [items, kinds, missions, onlyMine, mine]);
  const cut = now || Date.parse(items[0]?.date ?? "") || 0;
  const upcoming = shown.filter((i) => i.end > cut);
  const done = shown.filter((i) => i.end <= cut && !i.external && !i.cancelled).reverse();
  const toggle = <T,>(set: (f: (x: T[]) => T[]) => void, k: T) => set((x) => (x.includes(k) ? x.filter((y) => y !== k) : [...x, k]));

  // Month grid, Monday first, with the days of the months around it.
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + month);
  const first = new Date(base.getFullYear(), base.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const nDays = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((lead + nDays) / 7) * 7 }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i - lead + 1));
  const keyOf = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const byDay = new Map<string, ListItem[]>();
  // The calendar runs on Zulu (Tommy 17/12/2026): day and time of each event are the UTC ones, so an
  // evening flight never slips to the next day for readers east of Rome; the event page keeps the local time.
  const zKey = (iso: string | number) => { const d = new Date(iso); return `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`; };
  for (const i of shown) { const k = zKey(i.date); byDay.set(k, [...(byDay.get(k) ?? []), i]); }
  const todayKey = zKey(Date.now());
  const wd = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(loc(lang), { weekday: "short" }).replace(".", ""));

  const tag = (k: ListKind, text?: string) => <span className={`otg k-${k}`}>{text ?? L.kinds[k]}</span>;
  const coalPills = (i: ListItem) => {
    const c = i.coals ?? [];
    return (c.length > 0 || (i.tags?.length ?? 0) > 0) && (
      <p className="opl-row">
        {c.includes("blue") && <span className="opl b">{L.blue}</span>}{c.length > 1 && <span className="vs">{L.vs}</span>}{c.includes("red") && <span className="opl r">{L.red}</span>}
        {i.tags?.map((t) => <span key={t} className="opl a">{t.toUpperCase()}</span>)}
      </p>
    );
  };
  const seatBars = (i: ListItem, big = false) => i.seats.length > 0 && (
    <div className={`obars${i.seats.length > 1 ? " two" : ""}${big ? " big" : ""}`}>
      {i.seats.map((s) => (
        <div key={s.coal}>
          {i.seats.length > 1 && <span className={`opl ${s.coal === "blue" ? "b" : "r"}`}>{s.coal === "blue" ? L.blue : L.red}</span>} {s.text}
          {s.pct != null && <div className="obar"><i className={`c-${s.coal}`} style={{ width: `${Math.min(100, Math.round(s.pct * 100))}%` }} /></div>}
        </div>
      ))}
    </div>
  );
  const seatName = (i: ListItem, m: Mine) => (m.flight && i.names?.[m.flight] ? `${i.names[m.flight]}${m.flight.startsWith("s:") ? "" : `-${(m.slot ?? 0) + 1}`}` : "");
  const status = (i: ListItem) => {
    const m = mine[i.id];
    if (!me) return null;
    if (!m) return <span className="ost no">{L.notIn}</span>;
    if (m.s === "in") { const n = seatName(i, m); return <span className="ost yes">✓ {L.in}{n ? ` · ${n.toUpperCase()}` : ""}</span>; }
    if (m.s === "reserve") return <span className="ost rs">⏳ {L.reserve}</span>;
    return <span className="ost no">{L.maybe}</span>;
  };
  const hangar = (i: ListItem) => {
    if (!modules || !i.aircraft?.length) return "";
    const n = i.aircraft.filter((a) => ownsAircraft(a, modules)).length;
    return n ? ` · ${n === 1 ? L.hangar1 : L.hangar.replace("{n}", String(n))}` : "";
  };

  const card = (i: ListItem, isDone: boolean) => {
    const kindText = i.external ? i.org : i.campaign && isDone ? `${L.kinds[i.kind]} · Day ${i.campaign.day}` : L.kinds[i.kind];
    const when = [fmt(i.date, lang, { weekday: "short", day: "numeric", month: "short" }), fmt(i.date, lang, { hour: "2-digit", minute: "2-digit" }), i.external ? "" : isDone ? "" : dur(i.hours, L), i.theatre].filter(Boolean).join(" · ");
    const body = <>
      <Cover it={i} />
      <span className="oc-b">
        <span className="oc-k">{tag(i.kind, kindText)}{i.cancelled && <span className="otg cancel">{L.cancelled}</span>}{i.test && <span className="ttag">TEST</span>}{i.updated && <span className="opdot" title={L.updated}>● {L.updated}</span>}</span>
        <b className="oc-t">{i.title}</b>
        <span className="oc-m">{when}</span>
        {coalPills(i)}
        {!isDone && seatBars(i)}
        {!isDone && i.seats.length === 1 && i.aircraft && modules && <span className="oc-s">{hangar(i).replace(/^ · /, "")}</span>}
        {isDone && i.done && <span className="oc-s">{i.done.flown} {L.present}{i.coals && i.coals.length > 1 ? ` · ${L.blue[0]}${L.blue.slice(1).toLowerCase()} ${i.done.blue}, ${L.red[0]}${L.red.slice(1).toLowerCase()} ${i.done.red}` : ""}</span>}
        {i.external && <span className="oc-s">{i.kind === "allies" ? L.extSeats : L.ext} ↗</span>}
        <span className="oc-f">
          {isDone ? <><span className="ost done">✓ {L.completed}</span>{i.done && <span className="oc-m">📁 {i.done.files} {L.files}{i.done.tacview ? " · 🎞 Tacview" : ""}{i.done.debriefs != null ? ` · ${L.debrief} ${i.done.debriefs}/${Math.max(i.done.flights, i.done.debriefs)}` : ""}</span>}</> : !i.external && i.kind !== "meeting" && status(i)}
        </span>
      </span>
    </>;
    const cls = `ocard k-${i.kind}${i.cancelled ? " off" : ""}`;
    return i.href ? (i.external ? <a key={i.id} className={cls} href={i.href} target="_blank" rel="noopener noreferrer">{body}</a> : <Link prefetch={false} key={i.id} className={cls} href={i.href}>{body}</Link>) : <div key={i.id} className={cls}>{body}</div>;
  };

  const nm = next && mine[next.id];
  return (
    <div className="opslist">
      {next && (
        <section className="ohero" data-guide="ops/next">
          {next.image ? <CoverZoom src={next.image} alt={next.title} href={next.href} /> : <span className={`ocph big k-${next.kind}`}><img src={logo(next.kind)} alt="" /></span>}
          <div className="ohero-b">
            <p className="ok">{L.next}</p>
            <p className="oc-k">{tag(next.kind)}</p>
            <h2 className="disp"><Link href={next.href!}>{next.title}</Link></h2>
            <p className="owhen">{fmt(next.date, lang, { weekday: "short", day: "numeric", month: "long" })} · {fmt(next.date, lang, { hour: "2-digit", minute: "2-digit" })} ({zulu(next.date)}) · {dur(next.hours, L)}{next.theatre ? ` · ${next.theatre}` : ""}</p>
            {coalPills(next)}
            {days.length > 1 && <>
              <nav className="odays" aria-label={next.campaign?.name}>{days.map((d) => <Link prefetch={false} key={d.id} href={`/${lang}/operazioni/${d.id}`} className={d.id === next.id ? "nx" : d.done ? "dk" : ""}>Day {d.day}{d.done ? "" : ` · ${fmt(d.date, lang, { day: "2-digit", month: "2-digit" })}`}</Link>)}</nav>
              <p className="ohint">{L.dayHint}</p>
            </>}
            {now && Date.parse(next.date) <= now ? <p className="olive">● {L.live}</p> : <Countdown to={Date.parse(next.date)} lang={lang} />}
            {seatBars(next, true)}
            <p className="oc-f">{nm && status(next)}<Link className="btn s" href={next.href!}>{L.open}</Link></p>
          </div>
        </section>
      )}

      <DraftsBox lang={lang} />

      <section className="ocal" data-guide="ops/cal">
        <div className="ocal-h">
          <span className="ocal-m">
            <button type="button" onClick={() => setMonth(month - 1)} aria-label="‹">‹</button>
            <b>{first.toLocaleDateString(loc(lang), { month: "long", year: "numeric" })}</b>
            <button type="button" onClick={() => setMonth(month + 1)} aria-label="›">›</button>
            {month !== 0 && <button type="button" className="btn s o" onClick={() => setMonth(0)}>{L.today}</button>}
          </span>
          <span className="ohint">{L.calHint}</span>
        </div>
        <div className="ocal-g">
          {wd.map((w) => <span key={w} className="wd">{w.toUpperCase()}</span>)}
          {cells.map((d, i) => {
            const k = keyOf(d), out = d.getMonth() !== first.getMonth();
            return (
              <div key={i} className={`ocd${out ? " e" : ""}${k === todayKey ? " today" : ""}`}>
                <b>{d.getDate()}</b>
                {!out && (byDay.get(k) ?? []).map((e) => {
                  const inner = <><em>{zulu(e.date)}</em> {e.title}</>;
                  const cls = `oce k-${e.kind}${e.cancelled ? " off" : ""}`;
                  return e.href ? <a key={e.id} className={cls} title={e.title} href={e.href} {...(e.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{inner}</a> : <span key={e.id} className={cls}>{inner}</span>;
                })}
              </div>
            );
          })}
        </div>
        {/* phones: the grid only shows coloured marks, the month's events are listed under it (Tommy 9/12/2026) */}
        <ul className="ocal-list">
          {cells.filter((d) => d.getMonth() === first.getMonth()).flatMap((d) => byDay.get(keyOf(d)) ?? []).map((e) => {
            const inner = <><em>{new Date(e.date).toLocaleDateString(loc(lang), { weekday: "short", day: "numeric", timeZone: "UTC" })} · {zulu(e.date)}</em>{e.title}</>;
            const cls = `k-${e.kind}${e.cancelled ? " off" : ""}`;
            return <li key={e.id} className={cls}>{e.href ? <a href={e.href} {...(e.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{inner}</a> : <span>{inner}</span>}</li>;
          })}
        </ul>
        <div className="oleg">{(Object.keys(L.kinds) as ListKind[]).map((k) => <span key={k}><i className={`k-${k}`} />{L.kinds[k]}</span>)}</div>
      </section>

      <div className="ofilt" data-guide="ops/filters">
        <span className="lbl">{L.show}</span>
        <button type="button" className={kinds.length ? "chip" : "chip on"} onClick={() => setKinds([])}>{L.all}</button>
        {(["training", "operation", "campaign", "meeting", "impromptu", "free", "jatf", "allies"] as ListKind[]).map((k) => <button type="button" key={k} className={kinds.includes(k) ? "chip on" : "chip"} onClick={() => toggle(setKinds, k)}>{L.kindsPl[k]}</button>)}
        <span className="lbl sep">{L.mission}</span>
        {["PvE", "PvP", "PvPvE"].map((m) => <button type="button" key={m} className={missions.includes(m) ? "chip on" : "chip"} onClick={() => toggle(setMissions, m)}>{m}</button>)}
        {me && <button type="button" className={`chip sep${onlyMine ? " on" : ""}`} onClick={() => setOnlyMine(!onlyMine)}>{L.mine}</button>}
      </div>

      <div className="osec" data-guide="ops/filters">
        <h2 className="osub">{L.upcoming}</h2>
        {upcoming.length ? <div className="ocards">{(moreUp ? upcoming : upcoming.slice(0, 9)).map((i) => card(i, false))}</div> : <p className="meta">{L.none}</p>}
        {upcoming.length > 9 && !moreUp && <p className="omore"><button type="button" className="btn s o" onClick={() => setMoreUp(true)}>{L.more} ({upcoming.length - 9})</button></p>}
      </div>
      {done.length > 0 && <div className="osec" data-guide="ops/done">
        <h2 className="osub">{L.done}</h2>
        <div className="ocards">{(moreDone ? done : done.slice(0, 6)).map((i) => card(i, true))}</div>
        {!moreDone && done.length > 6 && <p className="omore"><button type="button" className="btn s o" onClick={() => setMoreDone(true)}>{L.more}</button></p>}
      </div>}
    </div>
  );
}
