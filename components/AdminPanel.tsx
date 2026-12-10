"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useMe } from "./Zone";
import { SquadCharts } from "./SquadCharts";
import { FtpBrowser } from "./FtpBrowser";
import { LogoutAll } from "./LogoutAll";
import { FileRequests } from "./FileRequests";
import { Integrations } from "./Integrations";
import { AdminPresenze } from "./AdminPresenze";
import { AdminDebriefs } from "./AdminDebriefs";
import { AdminTesting } from "./stats/AdminTesting";
import { AdminParams } from "./stats/AdminParams";
import { AdminTacImport } from "./stats/AdminTacImport";
import { AdminAllies } from "./Allies";
import { canPanel, canSection, SECTIONS as SECTIONS_, isOfficer, type Section } from "@/lib/admin-rights";
import { AdminRegistro } from "./AdminRegistro";
import { AdminGulag } from "./AdminGulag";
import { SECTIONS as MOD_SECTIONS } from "@/lib/module-matrix";
import { Permissions, MemberModules, DataManager } from "./AdminDb";
import { MediaAdmin } from "./media/MediaAdmin";
import { MembersAccess, type AccessData } from "./AdminAccess";
import type { YearRow, SectionStats } from "@/lib/squad-stats";

type T = ReturnType<typeof import("@/lib/zone").zt>;
type Data = AccessData & { joins: YearRow[]; levels: Record<string, number>; sections: SectionStats[]; pilots: number; superAdmin?: boolean; supers?: string[]; lab?: boolean };
type Sec = Section;
const SELF: Sec[] = ["alleati", "file", "gestione", "presenze", "debrief", "tacview", "parametri", "integrazioni", "media", "gulag", "dati", "registro", "testing"];   // sections that load their own data

// Admin panel: sections in a bar under the Zona tabs (Tommy 8/12/2026), the chosen one below
// (the address keeps it, e.g. #membri). Officers see everything; warrant officers (8/12/2026) the sections of
// lib/admin-rights.ts, with the buttons they may use. Data only from /api/zone/admin.
export function AdminPanel({ t, lang, levelNames, qualNames }: { t: T; lang: string; levelNames: Record<string, string>; qualNames: Record<string, string> }) {
  const a = t.adm;
  const me = useMe();
  const [sec, setSec] = useState<Sec>("statistiche");
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [q, setQ] = useState("");
  const [reload, setReload] = useState(0);
  const [slot, setSlot] = useState<HTMLElement | null>(null);   // the bar under the Zona tabs (ZoneShell)
  const ok = !!me && canPanel(me.level);
  const officer = !!me && isOfficer(me.level);
  // Testing: LAB_USERS only (the API says so), whatever the level.
  const sees = (x: Sec) => (x === "testing" ? !!data?.lab : !!me && canSection(me.level, x));
  useEffect(() => {
    const h = location.hash.slice(1) as Sec;
    if ((SECTIONS_ as readonly string[]).includes(h)) setSec(h);
  }, []);
  useEffect(() => { setSlot(document.getElementById("zsub")); }, [ok]);
  useEffect(() => {
    if (!ok) return;
    fetch("/api/zone/admin").then((r) => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => setErr(true));
  }, [ok, reload]);
  if (me === undefined) return <p className="meta">…</p>;
  if (!ok) return <p className="meta">{a.only}</p>;
  const go = (s: Sec) => { setSec(s); history.replaceState(null, "", `#${s}`); };
  return (
    <div className="admin">
      {(() => {
        const nav = (
          <nav className="admnav in" aria-label={a.title}>
            {SECTIONS_.filter(sees).map((s) => <button type="button" key={s} className={sec === s ? "on" : ""} aria-current={sec === s ? "page" : undefined} onClick={() => go(s)}>{a.secs[s]}</button>)}
          </nav>
        );
        return slot ? createPortal(nav, slot) : nav;
      })()}
      <div className="admbody">
        <h2 className="disp">{a.secs[sec]}</h2>
        {sec !== "testing" && !sees(sec) && <p className="meta">{a.onlyOfficers}</p>}
        {sec === "registro" && <AdminRegistro lang={lang} />}
        {sees(sec) && sec === "gestione" && <FileRequests t={a.fm} lang={lang} />}
        {sees(sec) && sec === "integrazioni" && <Integrations t={a.int} lang={lang} err={a.err} officer={officer} />}
        {err && !SELF.includes(sec) && <p className="warn">{a.err}</p>}
        {!data && !err && !SELF.includes(sec) && <p className="meta">…</p>}
        {data && sec === "statistiche" && <SquadCharts t={t.st} lang={lang} joins={data.joins} levels={data.levels} sections={data.sections} pilots={data.pilots} />}
        {data && sec === "membri" && <MembersAccess officer={officer} t={t} data={data} lang={lang} levelNames={levelNames} qualNames={qualNames} onEdit={(name) => { setQ(name); go("permessi"); }} onChanged={() => setReload((n) => n + 1)} />}
        {sees(sec) && sec === "file" && <FtpBrowser t={a.ftp} lang={lang} />}
        {data && sec === "permessi" && <>
          <Permissions search={<input className="hsearch" type="search" placeholder={a.search} value={q} onChange={(e) => setQ(e.target.value)} />} t={t.db} members={[...data.members, ...(data.guests ?? []).map((g) => ({ id: g.id, name: g.name, modex: null, level: g.byHand ? "" : "guest", avatar: g.avatar })), ...(data.blocked ?? []).filter((b) => !data.members.some((m) => m.id === b.id)).map((b) => ({ id: b.id, name: b.name, modex: null, level: b.level ?? "", avatar: b.avatar }))]} perms={data.perms ?? {}} levelNames={levelNames} me={me!.id} officer={officer} supers={data.supers ?? []} q={q} />
        </>}
        {sees(sec) && sec === "presenze" && <AdminPresenze lang={lang} />}
        {sees(sec) && sec === "debrief" && <AdminDebriefs lang={lang} />}
        {sees(sec) && sec === "tacview" && <AdminTacImport lang={lang} />}
        {sees(sec) && sec === "parametri" && <AdminParams lang={lang} />}
        {sees(sec) && sec === "alleati" && <AdminAllies lang={lang} />}
        {sees(sec) && sec === "media" && <MediaAdmin lang={lang} />}
        {sees(sec) && sec === "gulag" && <AdminGulag lang={lang} />}
        {sees(sec) && sec === "dati" && <DataManager t={t.db} levelNames={levelNames} lang={lang} />}
        {sees(sec) && sec === "sicurezza" && <LogoutAll lang={lang === "en" ? "en" : "it"} />}
        {/* Testing: only for LAB_USERS (lib/lab/access.ts). Empty when nothing is being tried out. */}
        {sec === "testing" && (data?.lab ? <AdminTesting lang={lang} /> : data && <p className="meta">{a.only}</p>)}
        {data && sec === "moduli" && <MemberModules t={t.db} members={data.members} sections={MOD_SECTIONS} lang={lang} owned={t.owned} officer={officer} />}
      </div>
    </div>
  );
}
