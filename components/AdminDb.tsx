"use client";
import { DropPick } from "@/components/DropPick";
import { useEffect, useState } from "react";
import type { Section } from "@/lib/module-matrix";
import { ModulePicker } from "./ModulePicker";
import { canActOn } from "@/lib/admin-rights";
import { RoleCell } from "./AdminAccess";

type T = ReturnType<typeof import("@/lib/zone").zt>;
type DbT = T["db"];
type Member = { id: string; name: string; modex: string | null; level: string; avatar: string | null };
type Perm = { level: string | null; blocked: boolean; note: string | null; by: string | null; at: string };

const Who = ({ m }: { m: Member }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <span className="who">{m.avatar ? <img src={m.avatar} alt="" width={36} height={36} /> : <i />}<span><b>{m.name}</b>{m.modex && <small>{m.modex}</small>}</span></span>
);

/** Pannello admin > Permessi: level by hand, block, note (saved in the database). */
export function Permissions({ t, members, perms, levelNames, me, officer, supers, q, search }: { t: DbT; members: Member[]; perms: Record<string, Perm>; levelNames: Record<string, string>; me: string; officer: boolean; supers: string[]; q: string; search: React.ReactNode }) {
  const [reload, setReload] = useState(0);
  // Three parts (Tommy, 6/12/2026): the members, the requests waiting, the register of everything.
  const [tab, setTab] = useState<"membri" | "richieste" | "registro">("membri");
  const [reqs, setReqs] = useState<RoleReq[] | null>(null), [superAdmin, setSuper] = useState(false);
  useEffect(() => {
    fetch("/api/zone/admin/roles").then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => { setReqs(j.requests); setSuper(!!j.superAdmin); }).catch(() => setReqs([]));
  }, [reload]);
  const waiting = (reqs ?? []).filter((r) => r.state === "pending").length;
  const [all, setAll] = useState(perms);
  const rows = members.filter((m) => !q || `${m.name} ${m.modex ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <p className="meta">{t.permLead}</p>
      {!officer && <p className="meta">{t.warrantLead}</p>}
      {<div className="htabs" role="tablist">{(["membri", "richieste", "registro"] as const).map((k) => (
        <button type="button" role="tab" key={k} aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
          {t.ptabs[k]}{k === "richieste" && waiting > 0 && <small>({waiting})</small>}
        </button>
      ))}</div>}
      {tab === "richieste" && <RoleRequests t={t} me={me} officer={officer} superAdmin={superAdmin} levelNames={levelNames} list={reqs} onDone={() => setReload((n) => n + 1)} />}
      {tab === "registro" && <RoleLog t={t} levelNames={levelNames} list={reqs} />}
      {tab === "membri" && search}
      {tab === "membri" && <ul className="mcards perms">{rows.map((m) => {
        const p = all[m.id];
        return (
          <li key={m.id}>
            <Who m={m} />
            <RoleCell discord={m.level} site={p?.level ?? m.level} name={(l) => levelNames[l] ?? (l === "guest" ? "Guest" : l === "showcase" ? "Showcase" : l || t.noRole)} label={t.onSite} />
            <span className="qs">{p?.level && <em>{t.changed}</em>}{p?.blocked && <em className="warn">{t.isBlocked}</em>}</span>
            {m.id === me ? <small className="meta">{t.self}</small> : supers.includes(m.id) ? <small className="meta">{t.isSuper}</small> : !canActOn(officer ? "officer" : "warrant", p?.level ?? m.level) ? <small className="meta">{t.onlyOfficer}</small> : (
              <PermForm t={t} m={m} p={p} levelNames={levelNames} officer={officer} onSaved={(np) => { if (np) setAll((x) => ({ ...x, [m.id]: np })); setReload((n) => n + 1); }} />
            )}
          </li>
        );
      })}</ul>}
    </>
  );
}

/** Level by hand, block and note for one person (Permessi, and Membri e accessi since 8/12/2026). */
export function PermForm({ t, m, p, levelNames, officer, onSaved }: { t: DbT; m: Member; p: Perm | undefined; levelNames: Record<string, string>; officer: boolean; onSaved: (p: Perm | null) => void }) {
  const [msg, setMsg] = useState("");
  const save = async (form: HTMLFormElement) => {
    const f = new FormData(form);
    const np = { level: (f.get("level") as string) || null, blocked: f.get("blocked") === "on", note: ((f.get("note") as string) || "").trim() || null };
    setMsg("…");
    const r = await fetch("/api/zone/admin/permissions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: m.id, ...np }) }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { pending?: string; sent?: boolean; channel?: boolean; error?: string } | null;
    // Officers and warrant officers wait for a confirmation (lib/role-requests.ts).
    if (r?.ok && j?.pending) {
      setMsg(j.pending === "mail" ? (j.sent ? t.pendMail : t.pendMailFail) : j.sent ? t.pendDiscord : j.channel ? t.pendDiscordFail : t.pendNoCh);
      onSaved(null);
      return;
    }
    const err = r?.ok ? "" : j?.error === "mail-off" ? t.mailOff : j?.error === "above" ? t.above : r?.status === 403 ? t.superOnly : t.saveErr;
    if (!err) onSaved({ ...np, by: null, at: new Date().toISOString() });
    setMsg(err || t.done);
  };
  return (
    <form className="medit" onSubmit={(e) => { e.preventDefault(); save(e.currentTarget); }}>
      <label>{t.lvl}<select name="level" defaultValue={p?.level ?? ""} disabled={!officer}>
        <option value="">{t.fromDiscord} ({levelNames[m.level] ?? (m.level === "guest" ? "Guest" : m.level || t.noRole)})</option>
        {Object.entries(levelNames).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        <option value="guest">Guest</option>
        <option value="showcase">{t.showcaseOpt}</option>
      </select></label>
      <label className="chk"><input type="checkbox" name="blocked" defaultChecked={!!p?.blocked} /> {t.blocked}</label>
      <label>{t.note}<input name="note" defaultValue={p?.note ?? ""} placeholder={t.noteHint} maxLength={200} /></label>
      <button className="btn s">{t.save}</button>
      {msg && <small className="meta" aria-live="polite">{msg}</small>}
    </form>
  );
}

type RoleReq = { id: string; targetName: string; from: string | null; to: string | null; blocked: boolean; via: string; by: string; byId: string; at: string; state: string; who: string | null; done: string | null };

const when = (d: string | null) => (d ? new Date(d).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }) : "—");
const lvlName = (t: DbT, levelNames: Record<string, string>, l: string | null) => (l ? levelNames[l] ?? (l === "guest" ? "Guest" : l === "showcase" ? "Showcase" : l) : t.noRole);
const what = (t: DbT, levelNames: Record<string, string>, r: RoleReq) => {
  const done = r.via === "direct";   // made at once: "ha cambiato", not "chiede"
  return (r.from !== r.to
    ? (done ? t.reqDo : t.reqAsk).replace("{from}", lvlName(t, levelNames, r.from)).replace("{to}", lvlName(t, levelNames, r.to))
    : (done ? t.reqDoBlock : t.reqBlock).replace("{what}", r.blocked ? t.blockW : t.unblockW)).replace("{by}", r.by).replace("{who}", r.targetName);
};
const viaName = (t: DbT, v: string) => (v === "mail" ? t.viaMail : v === "discord" ? t.viaDiscord : t.viaDirect);

/** Waiting requests: Conferma/Rifiuta for those another officer confirms;
 *  the mail ones are confirmed from the 527 mailbox. */
function RoleRequests({ t, me, officer, superAdmin, levelNames, list, onDone }: { t: DbT; me: string; officer: boolean; superAdmin: boolean; levelNames: Record<string, string>; list: RoleReq[] | null; onDone: () => void }) {
  const [msg, setMsg] = useState("");
  if (!list) return <p className="meta">…</p>;
  const decide = async (r: RoleReq, approve: boolean, cancel = false) => {
    if (cancel && !confirm(t.cancelSure)) return;
    setMsg("…");
    const res = await fetch("/api/zone/admin/roles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id, approve, cancel }) }).catch(() => null);
    const j = (await res?.json().catch(() => null)) as { error?: string } | null;
    setMsg(res?.ok ? t.done : j?.error === "self" ? t.selfReq : t.saveErr);
    onDone();
  };
  const shown = list.filter((r) => r.state === "pending");
  return (
    <>
      {!shown.length && <p className="meta">{t.reqsNone}</p>}
      <ul className="mcards rreqs">{shown.map((r) => (
        <li key={r.id}>
          <span>{what(t, levelNames, r)}</span>
          <small className="meta">{t.sentAt} {when(r.at)} · {viaName(t, r.via)}</small>
          {officer && r.via === "discord" && (r.byId !== me || superAdmin) ? <span>
            <button type="button" className="btn s" onClick={() => decide(r, true)}>{t.confirm}</button>{" "}
            <button type="button" className="btn s o" onClick={() => decide(r, false)}>{t.reject}</button>
          </span> : <small className="meta">{r.via === "mail" ? t.waitMail : r.byId === me ? t.selfReq : t.onlyOfficer}</small>}
          {r.byId === me && <span><button type="button" className="btn s o" onClick={() => decide(r, false, true)}>{t.cancelReq}</button></span>}
        </li>
      ))}</ul>
      {msg && <small className="meta" aria-live="polite">{msg}</small>}
    </>
  );
}

/** The register: every change of level or block, who asked, when, how it ended and who decided. */
function RoleLog({ t, levelNames, list }: { t: DbT; levelNames: Record<string, string>; list: RoleReq[] | null }) {
  if (!list) return <p className="meta">…</p>;
  if (!list.length) return <p className="meta">{t.reqsNone}</p>;
  return (
    <table className="rlog">
      <thead><tr><th>{t.logSent}</th><th>{t.logWhat}</th><th>{t.logVia}</th><th>{t.logState}</th></tr></thead>
      <tbody>{list.map((r) => (
        <tr key={r.id}>
          <td>{when(r.at)}</td>
          <td>{what(t, levelNames, r)}</td>
          <td>{viaName(t, r.via)}</td>
          <td><em className={`st st-${r.state}`}>{t.st[r.state as keyof typeof t.st] ?? r.state}</em>{r.who && <small className="meta">{r.who} · {when(r.done)}</small>}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}

type Former = {
  id: string; name: string; level: string | null; at: string | null;
  modules: string[]; profile: { motto: string | null; top: string | null } | null;
  permission: { level: string | null; blocked: boolean; note: string | null } | null;
  future: { title: string; at: string }[]; savedName: boolean; past: number; files: number; onDiscord: boolean; inSheet: boolean;
};

/** Pannello admin > Gestione dati (Tommy, 6/12/2026): former members, what the site
 *  keeps about each one (under the arrow), and two buttons, off when there is nothing to delete. */
export function DataManager({ t, levelNames, lang }: { t: DbT; levelNames: Record<string, string>; lang: string }) {
  const [list, setList] = useState<Former[] | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const load = () => fetch("/api/zone/admin/data").then(async (r) => {
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error === "discord" ? t.discordErr : t.saveErr); setList([]); return; }
    setErr(""); setList(j.former);
  }).catch(() => { setErr(t.saveErr); setList([]); });
  useEffect(() => { load(); }, []);
  const del = async (f: Former, what: "modules" | "all") => {
    if (!confirm(`${what === "all" ? t.delAll : t.delMods} · ${f.name}\n${t.delSure}`)) return;
    setMsg((x) => ({ ...x, [f.id]: "…" }));
    const r = await fetch("/api/zone/admin/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: f.id, what }) }).catch(() => null);
    setMsg((x) => ({ ...x, [f.id]: r?.ok ? t.delDone : r?.status === 409 ? t.stillMember : t.saveErr }));
    if (r?.ok) load();
  };
  const day = (d: string) => new Date(d).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "long", year: "numeric" });
  const top = (v: string | null) => { if (!v) return "—"; if (v === "auto") return t.topAuto; try { return (JSON.parse(v) as string[]).join(", "); } catch { return v; } };
  if (!list) return <p className="meta">…</p>;
  return (
    <>
      <p className="meta">{t.dataLead}</p>
      {err && <p className="warn">{err}</p>}
      {!err && !list.length && <p className="meta">{t.dataNone}</p>}
      <ul className="mcards data">{list.map((f) => {
        const rest = !!f.profile || !!f.permission || f.future.length > 0 || f.savedName;
        const kinds = [f.profile && t.kProfile, f.permission && t.kPerm, f.future.length > 0 && t.kFuture, f.savedName && t.kName].filter(Boolean).join(", ");
        return (
          <li key={f.id}>
            <span className="who"><i /><span><b>{f.name === f.id ? t.noName : f.name}</b><small className="did">ID Discord {f.id}</small><small>{f.level && f.at ? t.leftAs.replace("{lvl}", levelNames[f.level] ?? f.level).replace("{date}", day(f.at)) : t.leftUnknown}</small></span></span>
            <span className="qs">
              <em className={f.modules.length ? "" : "none"}>{t.sumMods}: {f.modules.length || t.nothing}</em>
              <em className={rest ? "" : "none"}>{t.sumRest}: {rest ? kinds : t.nothing}</em>
            </span>
            <span>
              <button type="button" className="btn s o" disabled={!f.modules.length} onClick={() => del(f, "modules")}>{t.delMods}</button>{" "}
              <button type="button" className="btn s" disabled={!f.modules.length && !rest} onClick={() => del(f, "all")}>{t.delAll}</button>
            </span>
            <button type="button" className={`dmore${open[f.id] ? " on" : ""}`} aria-expanded={!!open[f.id]} onClick={() => setOpen((x) => ({ ...x, [f.id]: !x[f.id] }))}>
              <span aria-hidden>▸</span> {t.whatSaved}
            </button>
            {open[f.id] && <div className="ddetail">
              <h4>{t.dDel}</h4>
              <dl>
                <dt>{t.kMods}</dt><dd>{f.modules.length ? f.modules.join(", ") : t.nothing}</dd>
                <dt>{t.kProfile}</dt><dd>{f.profile ? <>{t.motto}: {f.profile.motto || "—"} · {t.favs}: {top(f.profile.top)}</> : t.nothing}</dd>
                <dt>{t.kPerm}</dt><dd>{f.permission ? [f.permission.level && `${t.lvl}: ${levelNames[f.permission.level] ?? f.permission.level}`, f.permission.blocked && t.isBlocked, f.permission.note && `${t.note}: ${f.permission.note}`].filter(Boolean).join(" · ") : t.nothing}</dd>
                <dt>{t.kFuture}</dt><dd>{f.future.length ? f.future.map((e) => `${e.title} (${day(e.at)})`).join(", ") : t.nothing}</dd>
                <dt>{t.kName}</dt><dd>{f.savedName ? f.name : t.nothing}</dd>
              </dl>
              <h4>{t.dKeep}</h4>
              <dl>
                <dt>{t.kPast}</dt><dd>{f.past || t.nothing}</dd>
                <dt>{t.kFiles}</dt><dd>{f.files || t.nothing}</dd>
                <dt>{t.kSheet}</dt><dd>{f.inSheet ? t.inSheet : t.notInSheet}</dd>
                <dt>{t.kDiscord}</dt><dd>{f.onDiscord ? t.onDiscord : t.offDiscord}</dd>
              </dl>
            </div>}
            {msg[f.id] && <small className="meta" aria-live="polite">{msg[f.id]}</small>}
          </li>
        );
      })}</ul>
    </>
  );
}

/** Pannello admin > Moduli dei membri: tick for someone else, and the one-time import. */
export function MemberModules({ t, members, sections, lang, owned, officer }: { t: DbT; members: Member[]; sections: Section[]; lang: string; owned: string; officer: boolean }) {
  const [who, setWho] = useState("");
  const [res, setRes] = useState("");
  const m = members.find((x) => x.id === who);
  const [all, setAll] = useState(false);
  // Recovery overwrites everyone's work: two confirmations, then a request that another officer approves (Tommy, 8/12/2026).
  const sure = () => confirm(t.importSure) && (!all || confirm(t.driveAllSure)) && confirm(t.importSure2);
  const fromDrive = async () => {
    if (!sure()) return;
    setRes("…");
    try {
      const r = await fetch(`/api/zone/modules/import?from=drive${all ? "&all=1" : ""}`, { method: "POST" });
      const j = (await r.json()) as { error?: string };
      setRes(r.ok ? t.importAsked : `${t.saveErr} ${j.error ?? ""}`);
    } catch { setRes(t.saveErr); }
  };
  const upload = async (f?: File) => {
    if (!f || !sure()) return;
    setRes("…");
    try {
      const r = await fetch("/api/zone/modules/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: await f.text() });
      setRes(r.ok ? t.importAsked : t.saveErr);
    } catch { setRes(t.saveErr); }
  };
  return (
    <>
      <p className="meta">{t.modsLead}</p>
      <label>{t.pick} <select value={who} onChange={(e) => setWho(e.target.value)}>
        <option value="">{t.pickNone}</option>
        {members.map((x) => <option key={x.id} value={x.id}>{x.modex ? `${x.modex} ` : ""}{x.name}</option>)}
      </select></label>
      {m && <ModulePicker key={m.id} sections={sections} lang={lang} t={t} owned={owned} who={{ id: m.id, name: m.name }} />}
      {(
        <details className="admimport fold">
          <summary>{t.importT}</summary>
          <p className="warn">{t.importWarn}</p>
          <p className="meta">{t.driveD}</p>
          <p><label className="chk"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> {t.driveAll}</label></p>
          <button type="button" className="btn s o" onClick={fromDrive}>{t.driveBtn}</button>
          <p className="meta">{t.importD}</p>
          <DropPick lang={lang} label={t.importBtn} accept=".json,application/json" onFiles={(fs) => upload(fs[0])} />
          {res && <p className="meta" aria-live="polite">{res}</p>}
        </details>
      )}
    </>
  );
}

