"use client";
import { MyDebriefs } from "./MyDebriefs";
import { NotamTable } from "@/components/pubs/Notams";
// Zona Aggressors › I miei voli and the Plancia (Tommy 8/12/2026, layout B): only the events that
// concern me. Seats are taken on the event page (Flight Ops › Operazioni), never here.
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ListItem } from "../ops/OpsList";
import { When } from "../When";
import { DebriefBar } from "../ops/DebriefBar";
import { GulagBar } from "../Gulag";
import { useMine, findPilot, cap, type Mine, type ZonePilot } from "./ZoneShell";
import { useMe } from "../Zone";
import { MyLocation } from "./MyLocation";

const TX = {
  it: {
    upcoming: "In programma", todo: "Non sei ancora iscritto", ext: "JATF e alleati", past: "Passati", none: "Nessun volo in programma.", noneTodo: "Sei iscritto a tutto.",
    in: "Ci sono", maybe: "Forse", reserve: "In riserva", notIn: "Non iscritto", seat: "Il tuo posto", open: "Apri l'evento", pick: "Apri l'evento e scegli il posto", debrief: "Debrief", extSite: "Sito esterno",
    next: "Prossimo volo", nextNone: "Nessun volo in programma: scegline uno in Flight Ops › Operazioni.", allFlights: "Tutti i miei voli",
    tiles: { profilo: "moduli spuntati", moduli: "piloti", eventi: "senza la tua risposta", hangar: "file nuovi negli ultimi 30 giorni", hangarAll: "file nell'archivio" },
    myNext: "I tuoi prossimi voli", myNextD: "Gli eventi a cui hai risposto.", todoD: "Eventi in programma a cui non sei iscritto.", hangarT: "Novità nell'Hangar", hangarD: "Gli ultimi file caricati.", hangarNone: "Nessun file.",
    medals: "Il tuo medagliere", medalsD: "{n} nastrini · Presenze {a} · JATF {j} · Food Meets {f}", pilotPage: "Vedi la tua pagina pilota",
  },
  en: {
    upcoming: "Coming up", todo: "Not signed up yet", ext: "JATF and allies", past: "Past", none: "No flights coming up.", noneTodo: "You're signed up for everything.",
    in: "Attending", maybe: "Maybe", reserve: "In reserve", notIn: "Not signed up", seat: "Your seat", open: "Open the event", pick: "Open the event and pick a seat", debrief: "Debrief", extSite: "External site",
    next: "Next flight", nextNone: "No flights coming up: pick one in Flight Ops › Operations.", allFlights: "All my flights",
    tiles: { profilo: "modules ticked", moduli: "pilots", eventi: "without your answer", hangar: "new files in the last 30 days", hangarAll: "files in the archive" },
    myNext: "Your next flights", myNextD: "The events you answered.", todoD: "Upcoming events you haven't signed up for.", hangarT: "New in the Hangar", hangarD: "The latest uploads.", hangarNone: "No files.",
    medals: "Your medal rack", medalsD: "{n} ribbons · Attendance {a} · JATF {j} · Food Meets {f}", pilotPage: "See your pilot page",
  },
};
type L = (typeof TX)["it"];

const seatName = (i: ListItem, m?: Mine) => (m?.flight && i.names?.[m.flight] ? `${i.names[m.flight]}${m.flight.startsWith("s:") ? "" : `-${(m.slot ?? 0) + 1}`}` : "");
function Status({ m, L }: { m?: Mine; L: L }) {
  if (!m) return <span className="ost no">{L.notIn}</span>;
  if (m.s === "in") return <span className="ost yes">✓ {L.in}</span>;
  if (m.s === "reserve") return <span className="ost rs">⏳ {L.reserve}</span>;
  return <span className="ost no">{L.maybe}</span>;
}
const Row = ({ i, m, L, lang, act }: { i: ListItem; m?: Mine; L: L; lang: string; act?: React.ReactNode }) => {
  const seat = seatName(i, m);
  return (
    <div className="zrow">
      <div><Link href={i.href ?? "#"} className="zrt">{i.title}</Link><span className="meta"><When iso={i.date} lang={lang} />{i.theatre ? ` · ${i.theatre}` : ""}</span></div>
      <div className="zra">{act ?? <><Status m={m} L={L} />{seat && <span className="meta">{seat.toUpperCase()}</span>}</>}</div>
    </div>
  );
};

/** Flights that are still to come, or ended less than 3 hours ago. */
const split = (items: ListItem[], st: Record<string, Mine>, now: number) => {
  const ours = items.filter((i) => !i.external && !i.cancelled && i.kind !== "meeting");
  return {
    mine: ours.filter((i) => i.end > now && st[i.id]),
    todo: ours.filter((i) => i.end > now && !st[i.id]),
    ext: items.filter((i) => i.external && i.end > now),
    past: ours.filter((i) => i.end <= now && st[i.id]).reverse().slice(0, 6),
  };
};

export function MyFlights({ items, lang }: { items: ListItem[]; lang: string }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const mine = useMine();
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);
  if (!mine || !now) return <p className="meta">…</p>;
  const g = split(items, mine.st, now);
  const card = (i: ListItem, done = false) => {
    const m = mine.st[i.id], seat = seatName(i, m);
    return (
      <article key={i.id} className="zcard zevc">
        <div>
          <p className="ztags"><Status m={m} L={L} />{i.coals?.map((c) => <span key={c} className={`opl ${c === "blue" ? "b" : "r"}`}>{c === "blue" ? "BLU" : "ROSSA"}</span>)}{i.tags?.map((t) => <span key={t} className="opl a">{t.toUpperCase()}</span>)}</p>
          <h3><Link href={i.href ?? "#"}>{i.title}</Link></h3>
          <p className="meta"><When iso={i.date} lang={lang} />{i.theatre ? ` · ${i.theatre}` : ""}</p>
          {seat && <p><b>{L.seat}:</b> {seat.toUpperCase()}</p>}
        </div>
        <Link className="btn s o" href={`${i.href}${done ? "#debrief" : ""}`}>{done ? L.debrief : m ? L.open : L.pick} →</Link>
      </article>
    );
  };
  // I miei voli and I miei debrief in one page (Tommy 21/12/2026): this is the "In programma" tab,
  // the flown missions with their debrief and the missions as editor are the other two.
  const upcoming = (
    <div className="myfl">
      <DebriefBar lang={lang} />
      <h2 className="disp">{L.upcoming}</h2>
      {g.mine.length ? g.mine.map((i) => card(i)) : <p className="meta">{L.none}</p>}
      {g.todo.length > 0 && <><h2 className="disp">{L.todo}</h2>{g.todo.map((i) => card(i))}</>}
      {g.ext.length > 0 && <><h2 className="disp">{L.ext}</h2><div className="zcard">{g.ext.slice(0, 4).map((i) => <Row key={i.id} i={i} L={L} lang={lang} act={<a className="btn s o" href={i.href} target="_blank" rel="noreferrer">{i.org ?? L.extSite} ↗</a>} />)}</div></>}
    </div>
  );
  return <MyDebriefs lang={lang} upcoming={upcoming} nNext={g.mine.length} />;
}

type HFile = { name: string; dir: string; date: string; source: string; path: string };

export function Plancia({ items, lang, pilots, count, fcount, t }: { items: ListItem[]; lang: string; pilots: ZonePilot[]; count: number; fcount?: Record<string, [number, number]>; t: { profile: string; modules: string; events: string; hangar: string; menuD: Record<string, string> } }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const me = useMe();
  const mine = useMine();
  const [files, setFiles] = useState<HFile[] | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);
  useEffect(() => { if (me && me.level !== "guest") fetch("/api/zone/files").then((r) => (r.ok ? r.json() : [])).then((f: HFile[]) => setFiles([...f].sort((a, b) => b.date.localeCompare(a.date)))).catch(() => setFiles([])); }, [me]);
  if (!me || !mine || !now) return <p className="meta">…</p>;
  const p = findPilot(pilots, me);
  const g = split(items, mine.st, now);
  const next = g.mine.find((i) => mine.st[i.id]?.s === "in");
  const fresh = files ? files.filter((f) => now - Date.parse(f.date) < 30 * 86400_000).length : null;
  // Novità nell'Hangar (Tommy 21/12/2026): the name and Apri open that very file in the Hangar.
  const hangarHref = (f: HFile) => `/${lang}/zona/hangar?file=${encodeURIComponent(f.path)}`;
  const tile = (k: string, name: string, n: number | null, unit: string) => (
    <Link key={k} className="ztile" href={`/${lang}/zona/${k}`}><b>{name}</b><i>{t.menuD[k]}</i>{n != null && <span className="n">{n}<small>{unit}</small></span>}</Link>
  );
  return (
    <div className="plancia">
      <DebriefBar lang={lang} />
      <GulagBar lang={lang} />
      {next && <div className="zcard znext"><span><b>{L.next}</b> · {next.title} · <When iso={next.date} lang={lang} />{seatName(next, mine.st[next.id]) && ` · ${seatName(next, mine.st[next.id]).toUpperCase()}`}</span><Link className="btn s" href={next.href ?? "#"}>{L.open}</Link></div>}
      {/* NOTAM in force (Tommy 14/12/2026): under the next flight, nothing when there are none. */}
      {me.level !== "guest" && <NotamTable lang={lang} live />}
      <div className="ztiles">
        {tile("profilo", t.profile, mine.modules.length, L.tiles.profilo)}
        {tile("moduli", t.modules, count, L.tiles.moduli)}
        {tile("eventi", t.events, g.todo.length, L.tiles.eventi)}
        {tile("hangar", t.hangar, fresh || (files ? files.length : null), fresh ? L.tiles.hangar : L.tiles.hangarAll)}
        {tile("greenie", "Landing Board", fcount ? (fcount[me.id]?.[1] ?? 0) : null, lang === "en" ? "traps" : "appontaggi")}
        {/* Statistiche di volo dai Tacview (Tommy 8/12/2026): sulla pagina pilota. */}
        {p && <Link className="ztile" href={`/${lang}/roster/${p.slug}#statistiche-volo`}><b>{lang === "en" ? "Flight statistics" : "Statistiche di volo"}</b><i>{lang === "en" ? "Sorties, kills, records from the Tacviews" : "Sortite, abbattimenti e record dai Tacview"}</i>{fcount && <span className="n">{fcount[me.id]?.[0] ?? 0}<small>{lang === "en" ? "sorties" : "sortite"}</small></span>}</Link>}
      </div>
      <div className="zgrid">
        <section className="zcard"><h3>{L.myNext}</h3><p className="meta">{L.myNextD}</p>
          {g.mine.length ? g.mine.slice(0, 4).map((i) => <Row key={i.id} i={i} m={mine.st[i.id]} L={L} lang={lang} />) : <p className="meta">{L.nextNone}</p>}
          <p><Link className="zlink" href={`/${lang}/zona/eventi`}>{L.allFlights} →</Link></p></section>
        <section className="zcard"><h3>{L.todo}</h3><p className="meta">{L.todoD}</p>
          {g.todo.length ? g.todo.slice(0, 4).map((i) => <Row key={i.id} i={i} L={L} lang={lang} act={<Link className="btn s o" href={i.href ?? "#"}>{L.open}</Link>} />) : <p className="meta">{L.noneTodo}</p>}</section>
        <section className="zcard"><h3>{L.hangarT}</h3><p className="meta">{L.hangarD}</p>
          {files === null ? <p className="meta">…</p> : files.length ? files.slice(0, 4).map((f) => (
            <div key={`${f.source}:${f.dir}/${f.name}`} className="zrow"><div><Link className="zrt" href={hangarHref(f)}>{f.name}</Link><span className="meta">{[f.dir, f.date.slice(0, 10)].filter(Boolean).join(" · ")}</span></div><Link className="btn s o" href={hangarHref(f)}>{lang === "en" ? "Open" : "Apri"}</Link></div>
          )) : <p className="meta">{L.hangarNone}</p>}</section>
        {p && <section className="zcard"><h3>{L.medals}</h3><p className="meta">{L.medalsD.replace("{n}", String(p.ribbons.length)).replace("{a}", cap(p.attendance.squadron)).replace("{j}", cap(p.attendance.jatf)).replace("{f}", String(p.attendance.food))}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="zrack">{p.ribbons.map((r) => <img key={r.id} src={r.src} alt={r.name} title={r.name} />)}</div>
          <p><Link className="zlink" href={`/${lang}/roster/${p.slug}`}>{L.pilotPage} →</Link></p></section>}
        {me.level !== "guest" && <MyLocation lang={lang} />}
      </div>
    </div>
  );
}
