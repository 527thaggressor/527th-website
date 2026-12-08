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
import { ADMIN } from "@/lib/hangar";
import { SECTIONS as MOD_SECTIONS } from "@/lib/module-matrix";
import { Permissions, MemberModules, DataManager } from "./AdminDb";
import { MediaAdmin } from "./media/MediaAdmin";
import { MembersAccess, type AccessData } from "./AdminAccess";
import type { YearRow, SectionStats } from "@/lib/squad-stats";

type T = ReturnType<typeof import("@/lib/zone").zt>;
type Data = AccessData & { joins: YearRow[]; levels: Record<string, number>; sections: SectionStats[]; pilots: number; superAdmin?: boolean; supers?: string[]; lab?: boolean };
const SECTIONS_ = ["statistiche", "membri", "alleati", "file", "gestione", "permessi", "moduli", "presenze", "debrief", "tacview", "parametri", "dati", "media", "integrazioni", "sicurezza", "testing"] as const;
type Sec = (typeof SECTIONS_)[number];
const SELF: Sec[] = ["alleati", "file", "gestione", "presenze", "debrief", "tacview", "parametri", "integrazioni", "media", "dati", "testing"];   // sections that load their own data

// Admin panel for officers: sections in a bar under the Zona tabs (Tommy 8/12/2026), the chosen one below
// (the address keeps it, e.g. #membri). Data only from /api/zone/admin.
export function AdminPanel({ t, lang, levelNames, qualNames }: { t: T; lang: string; levelNames: Record<string, string>; qualNames: Record<string, string> }) {
  const a = t.adm;
  const me = useMe();
  const [sec, setSec] = useState<Sec>("statistiche");
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [q, setQ] = useState("");
  const [reload, setReload] = useState(0);
  const [slot, setSlot] = useState<HTMLElement | null>(null);   // the bar under the Zona tabs (ZoneShell)
  const ok = !!me && ADMIN.includes(me.level);
  useEffect(() => {
    const h = location.hash.slice(1) as Sec;
    if (SECTIONS_.includes(h) && h !== "testing") setSec(h);
    if (h === "testing") setSec(h);   // shown only if the API says so (see below)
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
            {SECTIONS_.filter((s) => s !== "testing" || data?.lab).map((s) => <button type="button" key={s} className={sec === s ? "on" : ""} aria-current={sec === s ? "page" : undefined} onClick={() => go(s)}>{a.secs[s]}</button>)}
          </nav>
        );
        return slot ? createPortal(nav, slot) : nav;
      })()}
      <div className="admbody">
        <h2 className="disp">{a.secs[sec]}</h2>
        {sec === "gestione" && <FileRequests t={a.fm} lang={lang} />}
        {sec === "integrazioni" && <Integrations t={a.int} lang={lang} err={a.err} />}
        {err && !SELF.includes(sec) && <p className="warn">{a.err}</p>}
        {!data && !err && !SELF.includes(sec) && <p className="meta">…</p>}
        {data && sec === "statistiche" && <SquadCharts t={t.st} lang={lang} joins={data.joins} levels={data.levels} sections={data.sections} pilots={data.pilots} />}
        {data && sec === "membri" && <MembersAccess t={t} data={data} lang={lang} levelNames={levelNames} qualNames={qualNames} onEdit={(name) => { setQ(name); go("permessi"); }} onChanged={() => setReload((n) => n + 1)} />}
        {sec === "file" && <FtpBrowser t={a.ftp} lang={lang} />}
        {data && sec === "permessi" && <>
          <Permissions search={<input className="hsearch" type="search" placeholder={a.search} value={q} onChange={(e) => setQ(e.target.value)} />} t={t.db} members={[...data.members, ...(data.guests ?? []).map((g) => ({ id: g.id, name: g.name, modex: null, level: g.byHand ? "" : "guest", avatar: g.avatar })), ...(data.blocked ?? []).filter((b) => !data.members.some((m) => m.id === b.id)).map((b) => ({ id: b.id, name: b.name, modex: null, level: b.level ?? "", avatar: b.avatar }))]} perms={data.perms ?? {}} levelNames={levelNames} me={me!.id} officer={ADMIN.includes(me!.level)} supers={data.supers ?? []} q={q} />
        </>}
        {sec === "presenze" && <AdminPresenze lang={lang} />}
        {sec === "debrief" && <AdminDebriefs lang={lang} />}
        {sec === "tacview" && <AdminTacImport lang={lang} />}
        {sec === "parametri" && <AdminParams lang={lang} />}
        {sec === "alleati" && <AdminAllies lang={lang} />}
        {sec === "media" && <MediaAdmin lang={lang} />}
        {sec === "dati" && <DataManager t={t.db} levelNames={levelNames} lang={lang} />}
        {sec === "sicurezza" && <LogoutAll lang={lang === "en" ? "en" : "it"} />}
        {/* Testing: only for LAB_USERS (lib/lab/access.ts). Empty when nothing is being tried out. */}
        {sec === "testing" && (data?.lab ? <AdminTesting lang={lang} /> : data && <p className="meta">{a.only}</p>)}
        {data && sec === "moduli" && <MemberModules t={t.db} members={data.members} sections={MOD_SECTIONS} lang={lang} owned={t.owned} officer={ADMIN.includes(me!.level)} />}
      </div>
    </div>
  );
}
