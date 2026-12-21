"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useMe } from "./Zone";
import { SquadCharts } from "./SquadCharts";
import { Integrations } from "./Integrations";
import { AdminPresenze } from "./AdminPresenze";
import { AdminDebriefs } from "./AdminDebriefs";
import { AdminTesting } from "./stats/AdminTesting";
import { AdminParams } from "./stats/AdminParams";
import { TacRegister } from "./stats/AdminTacImport";
import { AdminAllies } from "./Allies";
import { canPanel, canSection, NAV, NAV_ALIAS, isOfficer, type NavSection } from "@/lib/admin-rights";
import { AdminRegistro } from "./AdminRegistro";
import { AdminGulag } from "./AdminGulag";
import { SECTIONS as MOD_SECTIONS } from "@/lib/module-matrix";
import { DataManager } from "./AdminDb";
import { MembersAccess, type AccessData } from "./AdminAccess";
import type { YearRow, SectionStats } from "@/lib/squad-stats";

type T = ReturnType<typeof import("@/lib/zone").zt>;
type Data = AccessData & { joins: YearRow[]; levels: Record<string, number>; sections: SectionStats[]; pilots: number; superAdmin?: boolean; supers?: string[]; lab?: boolean };
type Sec = NavSection;
const SELF: Sec[] = ["alleati", "presenze", "debrief", "parametri", "integrazioni", "gulag", "dati", "registro", "testing"];   // sections that load their own data

// Admin panel: sections in a bar under the Zona tabs (Tommy 8/12/2026), the chosen one below
// (the address keeps it, e.g. #membri). Officers see everything; warrant officers (8/12/2026) the sections of
// lib/admin-rights.ts, with the buttons they may use. Data only from /api/zone/admin.
export function AdminPanel({ t, lang, levelNames, qualNames }: { t: T; lang: string; levelNames: Record<string, string>; qualNames: Record<string, string> }) {
  const a = t.adm;
  const me = useMe();
  const [sec, setSec] = useState<Sec>("statistiche");
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [reg, setReg] = useState("");   // Registro opened on one section (#registro?sez=parametri)
  const [sub, setSub] = useState("");   // Membri e permessi opened on a part (#moduli, #sicurezza)
  const [reload, setReload] = useState(0);
  const [slot, setSlot] = useState<HTMLElement | null>(null);   // the bar under the Zona tabs (ZoneShell)
  const ok = !!me && canPanel(me.level);
  const officer = !!me && isOfficer(me.level);
  // Testing: LAB_USERS only (the API says so), whatever the level.
  // Gestione dati also holds the Registro dei Tacview (warrants see that part only).
  const sees = (x: Sec) => (x === "testing" ? !!data?.lab : !!me && (canSection(me.level, x) || (x === "dati" && canSection(me.level, "tacview"))));
  // The address keeps the section; old ones (#permessi, #tacview…) land where those parts are now,
  // and "Vedi nel Registro" links (#registro?sez=…) open the Registro already filtered.
  useEffect(() => {
    const read = () => {
      const [h, qs] = location.hash.slice(1).split("?");
      const s = (NAV as readonly string[]).includes(h) ? (h as Sec) : NAV_ALIAS[h];
      if (!s) return;
      setSec(s);
      setSub(s === "membri" && h !== "membri" ? h : "");
      setReg(s === "registro" ? new URLSearchParams(qs ?? "").get("sez") ?? "" : "");
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  useEffect(() => { setSlot(document.getElementById("zsub")); }, [ok]);
  useEffect(() => {
    if (!ok) return;
    fetch("/api/zone/admin").then((r) => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => setErr(true));
  }, [ok, reload]);
  if (me === undefined) return <p className="meta">…</p>;
  if (!ok) return <p className="meta">{a.only}</p>;
  const go = (s: Sec) => { setSec(s); setSub(""); setReg(""); history.replaceState(null, "", `#${s}`); };
  return (
    <div className="admin">
      {(() => {
        const nav = (
          <nav className="admnav in" aria-label={a.title}>
            {NAV.filter(sees).map((s) => <button type="button" key={s} className={sec === s ? "on" : ""} aria-current={sec === s ? "page" : undefined} onClick={() => go(s)}>{a.secs[s]}</button>)}
          </nav>
        );
        return slot ? createPortal(nav, slot) : nav;
      })()}
      <div className="admbody">
        <h2 className="disp">{a.secs[sec]}</h2>
        {sec !== "testing" && !sees(sec) && <p className="meta">{a.onlyOfficers}</p>}
        {sec === "registro" && <AdminRegistro key={reg} lang={lang} section0={reg} />}
        {sees(sec) && sec === "integrazioni" && <Integrations t={a.int} lang={lang} err={a.err} officer={officer} />}
        {err && !SELF.includes(sec) && <p className="warn">{a.err}</p>}
        {!data && !err && !SELF.includes(sec) && <p className="meta">…</p>}
        {data && sec === "statistiche" && <SquadCharts t={t.st} lang={lang} joins={data.joins} levels={data.levels} sections={data.sections} pilots={data.pilots} />}
        {data && sec === "membri" && <MembersAccess key={sub} officer={officer} t={t} data={data} lang={lang} levelNames={levelNames} qualNames={qualNames} me={me!.id} level={me!.level} tab0={sub} onChanged={() => setReload((n) => n + 1)} />}
        {sees(sec) && sec === "presenze" && <AdminPresenze lang={lang} />}
        {sees(sec) && sec === "debrief" && <AdminDebriefs lang={lang} />}
        {sees(sec) && sec === "parametri" && <AdminParams lang={lang} />}
        {sees(sec) && sec === "alleati" && <AdminAllies lang={lang} />}
        {sees(sec) && sec === "gulag" && <AdminGulag lang={lang} />}
        {sees(sec) && sec === "dati" && canSection(me!.level, "dati") && <DataManager t={t.db} levelNames={levelNames} lang={lang} />}
        {sees(sec) && sec === "dati" && canSection(me!.level, "tacview") && <TacRegister lang={lang} />}
        {/* Testing: only for LAB_USERS (lib/lab/access.ts). Empty when nothing is being tried out. */}
        {sec === "testing" && (data?.lab ? <AdminTesting lang={lang} /> : data && <p className="meta">{a.only}</p>)}
      </div>
    </div>
  );
}
