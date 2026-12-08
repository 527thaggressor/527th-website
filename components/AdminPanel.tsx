"use client";
import { useEffect, useState } from "react";
import { useMe } from "./Zone";
import { SquadCharts } from "./SquadCharts";
import { FtpBrowser } from "./FtpBrowser";
import { LogoutAll } from "./LogoutAll";
import { FileRequests } from "./FileRequests";
import { Integrations } from "./Integrations";
import { AdminPresenze } from "./AdminPresenze";
import { AdminAllies } from "./Allies";
import { ADMIN } from "@/lib/hangar";
import { SECTIONS as MOD_SECTIONS } from "@/lib/module-matrix";
import { Permissions, MemberModules, MediaAdmin, DataManager } from "./AdminDb";
import type { YearRow, SectionStats } from "@/lib/squad-stats";

type T = ReturnType<typeof import("@/lib/zone").zt>;
type Row = { id: string; name: string; modex: string | null; level: string; quals: string[]; joined: string | null; avatar: string | null; lastSeen?: string | null };
type Perm = { level: string | null; blocked: boolean; note: string | null; by: string | null; at: string };
type Data = { bot: boolean; joins: YearRow[]; levels: Record<string, number>; sections: SectionStats[]; pilots: number; members: Row[]; perms: Record<string, Perm>; superAdmin?: boolean; supers?: string[]; lab?: boolean };
const SECTIONS_ = ["statistiche", "membri", "alleati", "file", "gestione", "permessi", "moduli", "presenze", "dati", "media", "integrazioni", "sicurezza", "testing"] as const;
type Sec = (typeof SECTIONS_)[number];
const SELF: Sec[] = ["alleati", "file", "gestione", "presenze", "integrazioni", "media", "dati", "testing"];   // sections that load their own data

// Admin panel for officers: sections on the left, the chosen one on the right
// (the address keeps it, e.g. #membri). Data only from /api/zone/admin.
export function AdminPanel({ t, lang, levelNames, qualNames }: { t: T; lang: string; levelNames: Record<string, string>; qualNames: Record<string, string> }) {
  const a = t.adm;
  const me = useMe();
  const [sec, setSec] = useState<Sec>("statistiche");
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"last" | "name">("last");
  const [never, setNever] = useState(false);
  const ok = !!me && ADMIN.includes(me.level);
  useEffect(() => {
    const h = location.hash.slice(1) as Sec;
    if (SECTIONS_.includes(h) && h !== "testing") setSec(h);
    if (h === "testing") setSec(h);   // shown only if the API says so (see below)
  }, []);
  useEffect(() => {
    if (!ok) return;
    fetch("/api/zone/admin").then((r) => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => setErr(true));
  }, [ok]);
  if (me === undefined) return <p className="meta">…</p>;
  if (!ok) return <p className="meta">{a.only}</p>;
  const go = (s: Sec) => { setSec(s); history.replaceState(null, "", `#${s}`); };
  const day = (d: string | null) => (d ? new Date(d).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric" }) : "—");
  const all = data?.members ?? [];
  const rows = all.filter((m) => (!q || `${m.name} ${m.modex ?? ""}`.toLowerCase().includes(q.toLowerCase())) && (!never || !m.lastSeen));
  if (sort === "name") rows.sort((x, y) => x.name.localeCompare(y.name));
  else rows.sort((x, y) => (y.lastSeen ?? "").localeCompare(x.lastSeen ?? "") || x.name.localeCompare(y.name));
  const nowMs = Date.now();
  const week = all.filter((m) => m.lastSeen && nowMs - Date.parse(m.lastSeen) <= 7 * 864e5).length;
  const neverN = all.filter((m) => !m.lastSeen).length;
  return (
    <div className="admin">
      <nav className="admnav" aria-label={a.title}>
        {SECTIONS_.filter((s) => s !== "testing" || data?.lab).map((s) => <button type="button" key={s} className={sec === s ? "on" : ""} aria-current={sec === s ? "page" : undefined} onClick={() => go(s)}>{a.secs[s]}</button>)}
      </nav>
      <div className="admbody">
        <h2 className="disp">{a.secs[sec]}</h2>
        {sec === "gestione" && <FileRequests t={a.fm} lang={lang} />}
        {sec === "integrazioni" && <Integrations t={a.int} lang={lang} err={a.err} />}
        {err && !SELF.includes(sec) && <p className="warn">{a.err}</p>}
        {!data && !err && !SELF.includes(sec) && <p className="meta">…</p>}
        {data && sec === "statistiche" && <SquadCharts t={t.st} lang={lang} joins={data.joins} levels={data.levels} sections={data.sections} pilots={data.pilots} />}
        {data && sec === "membri" && <>
          <p className="meta">{a.membersD}</p>
          {!data.bot && <p className="meta">{t.st.noBot}</p>}
          <div className="mtools">
            <input className="hsearch" type="search" placeholder={a.search} value={q} onChange={(e) => setQ(e.target.value)} />
            <button type="button" className={sort === "name" ? "chip on" : "chip"} aria-pressed={sort === "name"} onClick={() => setSort("name")}>{a.seen.byName}</button>
            <button type="button" className={sort === "last" ? "chip on" : "chip"} aria-pressed={sort === "last"} onClick={() => setSort("last")}>{a.seen.byLast}{sort === "last" ? " ↓" : ""}</button>
            <button type="button" className={never ? "chip on" : "chip"} aria-pressed={never} onClick={() => setNever(!never)}>{a.seen.never}</button>
            <span className="msum">{a.seen.week}: <b>{week}</b> · {a.seen.neverN}: <b>{neverN}</b></span>
          </div>
          {!rows.length && <p className="meta">{a.seen.empty}</p>}
          {/* One card per member, no sideways scrolling (Tommy, 1/12/2026). */}
          <ul className="mcards">{rows.map((m) => (
            <li key={m.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span className="who">{m.avatar ? <img src={m.avatar} alt="" width={36} height={36} /> : <i />}<span><b>{m.name}</b>{m.modex && <small>{m.modex}</small>}</span></span>
              <span className={`lvl lv-${data.perms?.[m.id]?.level ?? m.level}`}>{levelNames[data.perms?.[m.id]?.level ?? m.level] ?? m.level}</span>
              <span className="qs">{m.quals.length ? m.quals.map((x) => <em key={x}>{qualNames[x] ?? x}</em>) : <small className="meta">—</small>}</span>
              <small className="meta since">{a.joined} {day(m.joined)}</small>
              <LastSeen at={m.lastSeen ?? null} t={a.seen} lang={lang} />
              {/* Level and access are changed in Permessi (saved in the database). */}
              <button type="button" className="btn s o" onClick={() => { setQ(m.name); go("permessi"); }}>{a.edit}</button>
            </li>
          ))}</ul>
          <p className="meta">{a.seen.note}</p>
        </>}
        {sec === "file" && <FtpBrowser t={a.ftp} lang={lang} />}
        {data && sec === "permessi" && <>
          <Permissions search={<input className="hsearch" type="search" placeholder={a.search} value={q} onChange={(e) => setQ(e.target.value)} />} t={t.db} members={data.members} perms={data.perms ?? {}} levelNames={levelNames} me={me!.id} officer={ADMIN.includes(me!.level)} supers={data.supers ?? []} q={q} />
        </>}
        {sec === "presenze" && <AdminPresenze lang={lang} />}
        {sec === "alleati" && <AdminAllies lang={lang} />}
        {sec === "media" && <MediaAdmin t={t.db} />}
        {sec === "dati" && <DataManager t={t.db} levelNames={levelNames} lang={lang} />}
        {sec === "sicurezza" && <LogoutAll lang={lang === "en" ? "en" : "it"} />}
        {/* Testing: only for LAB_USERS (lib/lab/access.ts). Empty when nothing is being tried out. */}
        {sec === "testing" && (data?.lab ? <p className="meta">{a.lab.empty}</p> : data && <p className="meta">{a.only}</p>)}
        {data && sec === "moduli" && <MemberModules t={t.db} members={data.members} sections={MOD_SECTIONS} lang={lang} owned={t.owned} officer={ADMIN.includes(me!.level)} />}
      </div>
    </div>
  );
}

// "Adesso" / "Oggi alle 09:12" / "Ieri alle 22:40" / "3 giorni fa", with the short date and time under it.
// Green dot within 7 days, yellow after, grey for never (Tommy, 7/12/2026).
function LastSeen({ at, t, lang }: { at: string | null; t: T["adm"]["seen"]; lang: string }) {
  if (!at) return <span className="seen no"><b>{t.none}</b></span>;
  const loc = lang === "en" ? "en-GB" : "it-IT";
  const d = new Date(at), now = new Date();
  const hm = d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
  const midnight = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(d)) / 864e5);
  const rel = now.getTime() - d.getTime() < 10 * 60e3 ? t.now : days <= 0 ? t.today.replace("{t}", hm) : days === 1 ? t.yday.replace("{t}", hm) : t.days.replace("{n}", String(days));
  const short = `${d.toLocaleDateString(loc, { day: "numeric", month: "numeric" })}, ${hm}`;
  return <span className={`seen ${now.getTime() - d.getTime() <= 7 * 864e5 ? "ok" : "old"}`} title={d.toLocaleString(loc)}><b>{rel}</b><small>{short}</small></span>;
}
