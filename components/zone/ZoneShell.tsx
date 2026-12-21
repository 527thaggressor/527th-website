"use client";
// Zona Aggressors, layout B (Tommy 8/12/2026, prototype "Plancia con testata"): the signed-in
// pilot's header with the numbers, then the bar with the pages of the Zona. Plain grey, no picture.
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMe, type Me } from "../Zone";
import { canPanel } from "@/lib/admin-rights";

export type ZonePilot = {
  discordId: string; callsign: string; modex: string; slug: string; level: string; quals: string[];
  attendance: { squadron: number; jatf: number; food: number }; ribbons: { id: string; name: string; src: string }[];
};
export type Mine = { s: "in" | "reserve" | "maybe"; flight?: string; slot?: number };

// My sign-ups and my modules, read once for the whole page (header, Plancia, I miei voli).
// (no database or an error: nothing signed up, no modules, so the pages still show)
let mineP: Promise<{ st: Record<string, Mine>; modules: string[] }> | null = null;
export function useMine() {
  const me = useMe();
  const [v, setV] = useState<{ st: Record<string, Mine>; modules: string[] } | null | undefined>(undefined);
  useEffect(() => {
    if (!me) { if (me === null) setV(null); return; }
    mineP ??= fetch("/api/zone/signup?mine=1", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => j ?? { st: {}, modules: [] });
    mineP.then(setV);
  }, [me]);
  return v;
}

/** The pilot of the sheet that is me: Discord id, then modex, then callsign. */
export const findPilot = (list: ZonePilot[], me: Me | undefined) =>
  me ? list.find((p) => p.discordId === me.id) ?? list.find((p) => !!me.modex && p.modex === me.modex) ?? list.find((p) => p.callsign.toLowerCase() === me.name.toLowerCase()) : undefined;

export const cap = (n: number) => (n >= 50 ? "50+" : String(n));

type Tx = { zone: string; plancia: string; profile: string; modules: string; events: string; debriefs: string; greenie: string; hangar: string; pubs?: string; admin: string; group?: string };
const NUM = {
  it: { welcome: "bentornato", att: "presenze", jatf: "missioni JATF", mods: "moduli", ribbons: "nastrini", lv: { officer: "Officer", warrant: "Warrant Officer", aggressor: "Aggressor", cadet: "Cadetto", guest: "Ospite" } as Record<string, string> },
  en: { welcome: "welcome back", att: "attendance", jatf: "JATF missions", mods: "modules", ribbons: "ribbons", lv: { officer: "Officer", warrant: "Warrant Officer", aggressor: "Aggressor", cadet: "Cadet", guest: "Guest" } as Record<string, string> },
};

export function ZoneShell({ lang, page, title, pilots, t, quals }: { lang: string; page: string; title: string; pilots: ZonePilot[]; t: Tx; quals: Record<string, string> }) {
  const me = useMe();
  const mine = useMine();
  // signed out (or still checking): just the page name, the lock comes below
  if (!me) return <div className="zhero"><div className="in"><div className="ztop"><div className="zwho"><p className="k">{t.zone}</p><h1 className="disp">{title}</h1></div></div></div></div>;
  const N = NUM[lang === "en" ? "en" : "it"];
  const p = findPilot(pilots, me);
  const big = page === "plancia";
  const guest = me.level === "guest";
  const tabs: [string, string][] = guest ? [["eventi", t.events]] : [["plancia", t.plancia], ["profilo", t.profile], ["moduli", t.modules], ["eventi", t.events], ["greenie", t.greenie], ["hangar", t.hangar], ...(t.pubs ? [["pubblicazioni", t.pubs] as [string, string]] : [])];
  const modex = p?.modex || me.modex;
  return (
    <div className={`zhero${big ? " big" : ""}`}>
      <div className="in">
        <div className="ztop">
          {me.avatar ? /* eslint-disable-next-line @next/next/no-img-element */ <img className="zav" src={me.avatar} alt="" /> : <span className="zav">{me.name[0]}</span>}
          <div className="zwho">
            <p className="k">{t.zone}{big ? ` · ${N.welcome}` : ""}</p>
            <h1 className="disp">{p?.callsign ?? me.name}{modex && <span className="zmodex">{modex}</span>}</h1>
            {big && <p className="ztags"><span className="tag lv">{N.lv[p?.level ?? me.level] ?? me.level}</span>{p?.quals.map((q) => <span key={q} className="tag">{quals[q] ?? q}</span>)}</p>}
          </div>
          {p && <div className="zstats">
            <div><b>{cap(p.attendance.squadron)}</b><span>{N.att}</span></div>
            <div><b>{cap(p.attendance.jatf)}</b><span>{N.jatf}</span></div>
            {mine?.modules && <div><b>{mine.modules.length}</b><span>{N.mods}</span></div>}
            {big && <div><b>{p.ribbons.length}</b><span>{N.ribbons}</span></div>}
          </div>}
        </div>
        <nav className="ztabs" aria-label={t.zone} ref={(n) => { const a = n?.querySelector<HTMLElement>("[aria-current]"); if (n && a && a.offsetLeft + a.offsetWidth > n.clientWidth) n.scrollLeft = a.offsetLeft - 16; }}>
          {tabs.map(([k, n]) => <Link key={k} href={`/${lang}/zona/${k}`} aria-current={page === k ? "page" : undefined}>{n}</Link>)}
          <span className="sp" />
          {/* Il mio gruppo for the referents of the allied groups, Pannello admin for officers and warrants (Tommy 21/12/2026) */}
          {me.ref && t.group && <Link className="st" href={`/${lang}/zona/gruppo`} aria-current={page === "gruppo" ? "page" : undefined}>{t.group}</Link>}
          {canPanel(me.level) && <Link className="st" href={`/${lang}/zona/admin`} aria-current={page === "admin" ? "page" : undefined}>{t.admin}</Link>}
        </nav>
      </div>
      {/* Pannello admin: its sections go in a second bar right under this one (Tommy 8/12/2026) */}
      {page === "admin" && canPanel(me.level) && <div className="zsub" id="zsub" />}
    </div>
  );
}
