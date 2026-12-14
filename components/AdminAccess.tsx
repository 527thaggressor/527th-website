"use client";
import { useEffect, useState } from "react";
import { PermForm } from "./AdminDb";
import { groupName } from "@/lib/access-groups";
import { canActOn } from "@/lib/admin-rights";
import { AdminLocations } from "./AdminLocations";

// Pannello admin > Membri e accessi (Tommy, 8/12/2026): squadron and guests who use
// the site, the blocked ones and who was turned away for lack of a role.
type T = ReturnType<typeof import("@/lib/zone").zt>;
type Perm = { level: string | null; blocked: boolean; note: string | null; by: string | null; at: string };
type Acc = { lastSeen: string | null; first: string | null; days: number; events: number };
export type SquadRow = Acc & { id: string; name: string; modex: string | null; level: string; quals: string[]; joined: string | null; avatar: string | null };
export type GuestRow = Acc & { id: string; name: string; avatar: string | null; groups: string[]; byHand: boolean; site?: string };
export type BlockedRow = Acc & { id: string; name: string; avatar: string | null; level: string | null; note: string | null };
export type RejectRow = { id: string; name: string; inServer: boolean; tries: number; first: string; last: string; dismissed: boolean };
export type AccessData = { groupNames?: Record<string, string>; members: SquadRow[]; guests?: GuestRow[]; blocked?: BlockedRow[]; rejects?: RejectRow[]; counts?: { used: number; active: number }; perms: Record<string, Perm>; bot: boolean };
type Tab = "squad" | "guests" | "blocked" | "refused";

export function MembersAccess({ t, data, lang, levelNames, qualNames, onEdit, onChanged, officer = true }: { t: T; data: AccessData; lang: string; officer?: boolean; levelNames: Record<string, string>; qualNames: Record<string, string>; onEdit: (name: string) => void; onChanged: () => void }) {
  const a = t.adm, c = a.acc;
  const [tab, setTab] = useState<Tab>("squad");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"last" | "name" | "role">("last");
  const [never, setNever] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [perms, setPerms] = useState(data.perms);
  useEffect(() => setPerms(data.perms), [data.perms]);
  const [showIgn, setShowIgn] = useState(false);
  const [msg, setMsg] = useState<Record<string, string>>({});
  // "Aggiorna da Discord" (Tommy 11/12/2026): roles copied now, not at the next sync.
  const [dsync, setDsync] = useState<{ busy?: boolean; text?: string; bad?: boolean }>({});
  const refresh = async () => {
    setDsync({ busy: true });
    const r = await fetch("/api/zone/admin/discord-refresh", { method: "POST" }).then((x) => x.json()).catch(() => null);
    const time = new Date().toLocaleTimeString(lang === "en" ? "en-GB" : "it-IT", { hour: "2-digit", minute: "2-digit" });
    if (r?.ok) { setDsync({ text: c.dsOk.replace("{t}", time).replace("{n}", String(r.members)) }); onChanged(); }
    else setDsync({ text: c.dsErr, bad: true });
  };
  const loc = lang === "en" ? "en-GB" : "it-IT";
  const day = (d: string | null) => (d ? new Date(d).toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric" }) : "—");
  const match = (s: string) => !q || s.toLowerCase().includes(q.toLowerCase());
  // "Per ruolo" (Tommy 9/12/2026): the 527th order, as in Permessi: officer, warrant, aggressor, cadet, then by name.
  const RANK = ["officer", "warrant", "aggressor", "cadet", "guest"];
  const rankOf = (r: { id?: string; level?: string | null }) => { const i = RANK.indexOf(r.id ? lvl(r.id, r.level ?? null) : r.level ?? ""); return i < 0 ? RANK.length : i; };
  const bySort = <R extends { name: string; lastSeen: string | null; id?: string; level?: string | null }>(rows: R[]) =>
    sort === "role" ? rows.sort((x, y) => rankOf(x) - rankOf(y) || x.name.localeCompare(y.name)) : sort === "name" ? rows.sort((x, y) => x.name.localeCompare(y.name)) : rows.sort((x, y) => (y.lastSeen ?? "").localeCompare(x.lastSeen ?? "") || x.name.localeCompare(y.name));
  const guests = data.guests ?? [], blocked = data.blocked ?? [], rejects = data.rejects ?? [];
  const waiting = rejects.filter((r) => !r.dismissed);
  const all = data.members;
  const week = all.filter((m) => m.lastSeen && Date.now() - Date.parse(m.lastSeen) <= 7 * 864e5).length;
  const neverN = all.filter((m) => !m.lastSeen).length;
  const lvl = (id: string, l: string | null) => perms[id]?.level ?? l ?? "";
  const lvlName = (l: string) => levelNames[l] ?? (l === "guest" ? "Guest" : l === "showcase" ? "Showcase" : l || t.db.noRole);
  const saved = (id: string) => (p: Perm | null) => { if (p) setPerms((x) => ({ ...x, [id]: p })); onChanged(); };
  const used = (r: Acc) => <small className="meta since">{c.first} {day(r.first)}<br />{c.days}: <b>{r.days}</b> · {c.events}: <b>{r.events}</b></small>;
  const manage = (id: string) => <button type="button" className="btn s o" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>{open === id ? `${c.close} ▴` : `${c.manage} ▾`}</button>;

  const letIn = async (r: RejectRow) => {
    setMsg((x) => ({ ...x, [r.id]: "…" }));
    const res = await fetch("/api/zone/admin/permissions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id, level: "guest", blocked: false, note: c.letInNote }) }).catch(() => null);
    setMsg((x) => ({ ...x, [r.id]: res?.ok ? t.db.done : t.db.saveErr }));
    if (res?.ok) onChanged();
  };
  const ignore = async (r: RejectRow) => {
    const res = await fetch("/api/zone/admin/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id, name: r.name }) }).catch(() => null);
    if (res?.ok) onChanged(); else setMsg((x) => ({ ...x, [r.id]: t.db.saveErr }));
  };

  return <>
    <p className="meta">{c.lead}</p>
    <p className="dsync"><button type="button" className="btn s o" disabled={dsync.busy} title={c.dsD} onClick={refresh}>{dsync.busy ? c.dsBusy : `⟳ ${c.ds}`}</button>{dsync.text ? <small className={dsync.bad ? "warn" : "meta"} aria-live="polite">{dsync.text}</small> : <small className="meta">{c.dsD}</small>}</p>
    {!data.bot && <p className="meta">{t.st.noBot}</p>}
    <AdminLocations lang={lang} names={Object.fromEntries([...all, ...guests].map((m) => [m.id, "modex" in m && m.modex ? `${m.modex} ${m.name}` : m.name]))} />
    {data.counts && <div className="akpis">
      <div><b>{data.counts.used}</b><span>{c.used}</span></div>
      <div><b>{data.counts.active}</b><span>{c.active}</span></div>
      <div><b>{guests.length}</b><span>{c.guests}</span></div>
      <div className={waiting.length ? "warnk" : ""}><b>{waiting.length}</b><span>{c.refused}</span></div>
    </div>}
    <div className="htabs" role="tablist">{(["squad", "guests", "blocked", "refused"] as const).map((k) => (
      <button type="button" role="tab" key={k} aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => { setTab(k); setOpen(null); }}>
        {c.tabs[k]}{k === "squad" ? <small>{all.length}</small> : k === "guests" ? <small>{guests.length}</small> : k === "blocked" ? <small>{blocked.length}</small> : waiting.length ? <i className="acnt">{waiting.length}</i> : null}
      </button>
    ))}</div>
    {tab !== "refused" && <div className="mtools">
      <input className="hsearch" type="search" placeholder={a.search} value={q} onChange={(e) => setQ(e.target.value)} />
      <button type="button" className={sort === "role" ? "chip on" : "chip"} aria-pressed={sort === "role"} onClick={() => setSort("role")}>{lang === "en" ? "By role" : "Per ruolo"}</button>
      <button type="button" className={sort === "name" ? "chip on" : "chip"} aria-pressed={sort === "name"} onClick={() => setSort("name")}>{a.seen.byName}</button>
      <button type="button" className={sort === "last" ? "chip on" : "chip"} aria-pressed={sort === "last"} onClick={() => setSort("last")}>{a.seen.byLast}{sort === "last" ? " ↓" : ""}</button>
      {tab === "squad" && <button type="button" className={never ? "chip on" : "chip"} aria-pressed={never} onClick={() => setNever(!never)}>{a.seen.never}</button>}
      {tab === "squad" && <span className="msum">{a.seen.week}: <b>{week}</b> · {a.seen.neverN}: <b>{neverN}</b></span>}
    </div>}

    {tab === "squad" && (() => {
      const rows = bySort(all.filter((m) => match(`${m.name} ${m.modex ?? ""}`) && (!never || !m.lastSeen)));
      return <>{!rows.length && <p className="meta">{a.seen.empty}</p>}
        <ul className="mcards acc">{rows.map((m) => (
          <li key={m.id}>
            <Who name={m.name} sub={m.modex} avatar={m.avatar} />
            <RoleCell discord={m.level} site={lvl(m.id, m.level)} name={lvlName} label={c.onSite} />
            <span className="qs">{m.quals.length ? m.quals.map((x) => <em key={x}>{qualNames[x] ?? x}</em>) : <small className="meta">—</small>}</span>
            <small className="meta since">{a.joined} {day(m.joined)}{m.first && <><br />{c.first} {day(m.first)} · {c.days}: <b>{m.days}</b></>}</small>
            <LastSeen at={m.lastSeen} t={a.seen} lang={lang} />
            {/* Level and access are changed in Permessi (saved in the database). Warrants: only who is below them. */}
            {canActOn(officer ? "officer" : "warrant", lvl(m.id, m.level)) ? <button type="button" className="btn s o" onClick={() => onEdit(m.name)}>{a.edit}</button> : <small className="meta">{t.db.onlyOfficer}</small>}
          </li>
        ))}</ul></>;
    })()}

    {tab === "guests" && (() => {
      const rows = bySort(guests.filter((g) => match(`${g.name} ${g.id}`)));
      return <>{!rows.length && <p className="meta">{c.noGuests}</p>}
        <ul className="mcards acc">{rows.map((g) => (
          <li key={g.id} className={open === g.id ? "open" : ""}>
            <Who name={g.name} sub={`ID ${g.id}`} avatar={g.avatar} />
            <span className="lvl lv-guest">Guest{g.byHand && <em className="hand">{c.byHand}</em>}{g.site && g.site !== "guest" && <small className={`onsite lv-${g.site}`}>{c.onSite} {lvlName(g.site)}</small>}</span>
            <span className="qs">{g.groups.length ? <><em>{groupName(g.groups[0], lang, data.groupNames)}</em>{g.groups.length > 1 && <em className="more" title={`${c.groupsT}: ${g.groups.map((x) => groupName(x, lang, data.groupNames)).join(", ")}`}>+{g.groups.length - 1}</em>}</> : <small className="meta">—</small>}</span>
            {used(g)}
            <LastSeen at={g.lastSeen} t={a.seen} lang={lang} />
            {manage(g.id)}
            {open === g.id && <div className="aedit">
              <PermForm t={t.db} m={{ id: g.id, name: g.name, modex: null, level: g.byHand ? "" : "guest", avatar: g.avatar }} p={perms[g.id]} levelNames={levelNames} officer={officer} onSaved={saved(g.id)} />
              <small className="meta">{g.groups.length ? c.sees.replace("{g}", g.groups.map((x) => groupName(x, lang, data.groupNames)).join(lang === "en" ? " and " : " e ")) : c.seesNone} · {c.signed.replace("{n}", String(g.events))} · {c.reg}</small>
            </div>}
          </li>
        ))}</ul></>;
    })()}

    {tab === "blocked" && (() => {
      const rows = bySort(blocked.filter((b) => match(`${b.name} ${b.id}`)));
      return <>{!rows.length && <p className="meta">{c.noBlocked}</p>}
        <ul className="mcards acc">{rows.map((b) => (
          <li key={b.id} className={open === b.id ? "open" : ""}>
            <Who name={b.name} sub={`ID ${b.id}`} avatar={b.avatar} />
            <span className="lvl">{lvlName(b.level ?? "")}<em className="hand blk">{t.db.isBlocked}</em></span>
            <span className="qs">{b.note ? <small className="meta">{b.note}</small> : <small className="meta">—</small>}</span>
            {used(b)}
            <LastSeen at={b.lastSeen} t={a.seen} lang={lang} />
            {canActOn(officer ? "officer" : "warrant", perms[b.id]?.level ?? b.level) ? manage(b.id) : <small className="meta">{t.db.onlyOfficer}</small>}
            {open === b.id && <div className="aedit">
              <PermForm t={t.db} m={{ id: b.id, name: b.name, modex: null, level: b.level ?? "", avatar: b.avatar }} p={perms[b.id]} levelNames={levelNames} officer={officer} onSaved={saved(b.id)} />
              <small className="meta">{c.reg}</small>
            </div>}
          </li>
        ))}</ul></>;
    })()}

    {tab === "refused" && <>
      {!waiting.length && !showIgn && <p className="meta">{c.noRefused}</p>}
      {(waiting.length > 0 || showIgn) && <div className="arefused">
        <h3 className="disp">{c.refusedT}</h3>
        {rejects.filter((r) => showIgn || !r.dismissed).map((r) => (
          <div className="r" key={r.id}>
            <Who name={r.name} sub={`ID ${r.id}`} avatar={null} />
            <small className="meta">{r.inServer ? c.inServer : c.notServer} · {c.tried.replace("{when}", new Date(r.last).toLocaleString(loc, { dateStyle: "short", timeStyle: "short" }))}{r.tries > 1 && ` (${c.times.replace("{n}", String(r.tries))})`}{r.dismissed && ` · ${c.ignored}`}</small>
            <span className="abtns">
              {r.inServer && <button type="button" className="btn s" onClick={() => letIn(r)}>{c.letIn}</button>}
              {!r.dismissed && <button type="button" className="btn s o" onClick={() => ignore(r)}>{c.ignore}</button>}
              {msg[r.id] && <small className="meta" aria-live="polite">{msg[r.id]}</small>}
            </span>
          </div>
        ))}
      </div>}
      {rejects.some((r) => r.dismissed) && <label className="chk"><input type="checkbox" checked={showIgn} onChange={(e) => setShowIgn(e.target.checked)} /> {c.showIgnored}</label>}
    </>}
    <p className="meta">{a.seen.note} {c.note}</p>
  </>;
}

const Who = ({ name, sub, avatar }: { name: string; sub: string | null; avatar: string | null }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <span className="who">{avatar ? <img src={avatar} alt="" width={36} height={36} /> : <i />}<span><b>{name}</b>{sub && <small className={sub.startsWith("ID") ? "did" : ""}>{sub}</small>}</span></span>
);

// "Adesso" / "Oggi alle 09:12" / "Ieri alle 22:40" / "3 giorni fa", with the short date and time under it.
// Green dot within 7 days, yellow after, grey for never (Tommy, 7/12/2026).
export function LastSeen({ at, t, lang }: { at: string | null; t: T["adm"]["seen"]; lang: string }) {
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

/** Discord role first; the level set on the site, when different, below it (Tommy 14/12/2026). */
export function RoleCell({ discord, site, name, label }: { discord: string; site: string; name: (l: string) => string; label: string }) {
  return <span className={`lvl lv-${discord || "none"}`}>{name(discord)}{site && site !== discord && <small className={`onsite lv-${site}`}>{label} {name(site)}</small>}</span>;
}
