"use client";
import { useEffect, useState } from "react";
import { useMe } from "./Zone";
import { SquadCharts } from "./SquadCharts";
import { FtpBrowser } from "./FtpBrowser";
import { LogoutAll } from "./LogoutAll";
import { FileRequests } from "./FileRequests";
import { Integrations } from "./Integrations";
import { ADMIN } from "@/lib/hangar";
import type { YearRow, SectionStats } from "@/lib/squad-stats";

type T = ReturnType<typeof import("@/lib/zone").zt>;
type Row = { id: string; name: string; modex: string | null; level: string; quals: string[]; joined: string | null; avatar: string | null };
type Data = { bot: boolean; joins: YearRow[]; levels: Record<string, number>; sections: SectionStats[]; pilots: number; members: Row[] };
const SECTIONS_ = ["statistiche", "membri", "file", "gestione", "permessi", "moduli", "integrazioni", "sicurezza"] as const;
type Sec = (typeof SECTIONS_)[number];
const SELF: Sec[] = ["file", "gestione", "integrazioni"];   // sections that load their own data

// Admin panel for officers: sections on the left, the chosen one on the right
// (the address keeps it, e.g. #membri). Data only from /api/zone/admin.
export function AdminPanel({ t, lang, levelNames, qualNames }: { t: T; lang: string; levelNames: Record<string, string>; qualNames: Record<string, string> }) {
  const a = t.adm;
  const me = useMe();
  const [sec, setSec] = useState<Sec>("statistiche");
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const ok = !!me && ADMIN.includes(me.level);
  useEffect(() => {
    const h = location.hash.slice(1) as Sec;
    if (SECTIONS_.includes(h)) setSec(h);
  }, []);
  useEffect(() => {
    if (!ok) return;
    fetch("/api/zone/admin").then((r) => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => setErr(true));
  }, [ok]);
  if (me === undefined) return <p className="meta">…</p>;
  if (!ok) return <p className="meta">{a.only}</p>;
  const go = (s: Sec) => { setSec(s); history.replaceState(null, "", `#${s}`); };
  const day = (d: string | null) => (d ? new Date(d).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric" }) : "—");
  const rows = (data?.members ?? []).filter((m) => !q || `${m.name} ${m.modex ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="admin">
      <nav className="admnav" aria-label={a.title}>
        {SECTIONS_.map((s) => <button type="button" key={s} className={sec === s ? "on" : ""} aria-current={sec === s ? "page" : undefined} onClick={() => go(s)}>{a.secs[s]}</button>)}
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
          <input className="hsearch" type="search" placeholder={a.search} value={q} onChange={(e) => setQ(e.target.value)} />
          {/* One card per member, no sideways scrolling (Tommy, 1/12/2026). */}
          <ul className="mcards">{rows.map((m) => (
            <li key={m.id} className={edit === m.id ? "open" : ""}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span className="who">{m.avatar ? <img src={m.avatar} alt="" width={36} height={36} /> : <i />}<span><b>{m.name}</b>{m.modex && <small>{m.modex}</small>}</span></span>
              <span className={`lvl lv-${m.level}`}>{levelNames[m.level] ?? m.level}</span>
              <span className="qs">{m.quals.length ? m.quals.map((x) => <em key={x}>{qualNames[x] ?? x}</em>) : <small className="meta">—</small>}</span>
              <small className="meta since">{a.joined} {day(m.joined)}</small>
              <button type="button" className="btn s o" onClick={() => setEdit(edit === m.id ? null : m.id)}>{a.edit}</button>
              {edit === m.id && (
                <div className="medit">
                  <label>{a.level}<select defaultValue={m.level}>{Object.entries(levelNames).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                  <fieldset><legend>{a.quals}</legend>{Object.entries(qualNames).map(([k, v]) => <label key={k} className="chk"><input type="checkbox" defaultChecked={m.quals.includes(k)} /> {v}</label>)}</fieldset>
                  <p className="meta">{a.editNote}</p>
                  <button type="button" className="btn s" disabled>{a.save}</button>
                </div>
              )}
            </li>
          ))}</ul>
        </>}
        {sec === "file" && <FtpBrowser t={a.ftp} lang={lang} />}
        {sec === "permessi" && <div className="admsoon"><p>{a.permD}</p><ul>{a.permList.map((x) => <li key={x}>{x}</li>)}</ul><p className="meta">{a.soon}</p></div>}
        {sec === "sicurezza" && <LogoutAll lang={lang === "en" ? "en" : "it"} />}
        {sec === "moduli" && <div className="admsoon"><p>{a.modsD}</p><p className="meta">{a.soon}</p></div>}
      </div>
    </div>
  );
}
