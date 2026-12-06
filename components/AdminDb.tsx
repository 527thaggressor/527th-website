"use client";
import { useEffect, useState } from "react";
import type { Section } from "@/lib/module-matrix";
import { ModulePicker } from "./ModulePicker";

type T = ReturnType<typeof import("@/lib/zone").zt>;
type DbT = T["db"];
type Member = { id: string; name: string; modex: string | null; level: string; avatar: string | null };
type Perm = { level: string | null; blocked: boolean; note: string | null; by: string | null; at: string };

const Who = ({ m }: { m: Member }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <span className="who">{m.avatar ? <img src={m.avatar} alt="" width={36} height={36} /> : <i />}<span><b>{m.name}</b>{m.modex && <small>{m.modex}</small>}</span></span>
);

/** Pannello admin > Permessi: level by hand, block, note (saved in the database). */
export function Permissions({ t, members, perms, levelNames, me, officer, supers, q }: { t: DbT; members: Member[]; perms: Record<string, Perm>; levelNames: Record<string, string>; me: string; officer: boolean; supers: string[]; q: string }) {
  const [reload, setReload] = useState(0);
  const [all, setAll] = useState(perms);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const rows = members.filter((m) => !q || `${m.name} ${m.modex ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const save = async (m: Member, form: HTMLFormElement) => {
    const f = new FormData(form);
    const p = { level: (f.get("level") as string) || null, blocked: f.get("blocked") === "on", note: ((f.get("note") as string) || "").trim() || null };
    setMsg((x) => ({ ...x, [m.id]: "…" }));
    const r = await fetch("/api/zone/admin/permissions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: m.id, ...p }) }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { pending?: string; sent?: boolean; error?: string } | null;
    // Officers and warrant officers wait for a confirmation (lib/role-requests.ts).
    if (r?.ok && j?.pending) {
      setMsg((x) => ({ ...x, [m.id]: j.pending === "mail" ? (j.sent ? t.pendMail : t.pendMailFail) : j.sent ? t.pendDiscord : t.pendNoCh }));
      setReload((n) => n + 1);
      return;
    }
    const err = r?.ok ? "" : j?.error === "mail-off" ? t.mailOff : j?.error === "above" ? t.above : r?.status === 403 ? t.superOnly : t.saveErr;
    if (!err) setAll((x) => ({ ...x, [m.id]: { ...p, by: null, at: new Date().toISOString() } }));
    setMsg((x) => ({ ...x, [m.id]: err || t.done }));
  };
  return (
    <>
      <p className="meta">{t.permLead}</p>
      {officer && <RoleRequests t={t} me={me} levelNames={levelNames} reload={reload} />}
      <ul className="mcards perms">{rows.map((m) => {
        const p = all[m.id];
        return (
          <li key={m.id}>
            <Who m={m} />
            <span className={`lvl lv-${p?.level ?? m.level}`}>{levelNames[p?.level ?? m.level] ?? p?.level ?? m.level}</span>
            <span className="qs">{p?.level && <em>{t.changed}</em>}{p?.blocked && <em className="warn">{t.isBlocked}</em>}</span>
            {m.id === me ? <small className="meta">{t.self}</small> : supers.includes(m.id) ? <small className="meta">{t.isSuper}</small> : (
              <form className="medit" onSubmit={(e) => { e.preventDefault(); save(m, e.currentTarget); }}>
                <label>{t.lvl}<select name="level" defaultValue={p?.level ?? ""} disabled={!officer}>
                  <option value="">{t.fromDiscord} ({levelNames[m.level] ?? m.level})</option>
                  {Object.entries(levelNames).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  <option value="guest">Guest</option>
                </select></label>
                <label className="chk"><input type="checkbox" name="blocked" defaultChecked={!!p?.blocked} /> {t.blocked}</label>
                <label>{t.note}<input name="note" defaultValue={p?.note ?? ""} placeholder={t.noteHint} maxLength={200} /></label>
                <button className="btn s">{t.save}</button>
                {msg[m.id] && <small className="meta" aria-live="polite">{msg[m.id]}</small>}
              </form>
            )}
          </li>
        );
      })}</ul>
    </>
  );
}

type RoleReq = { id: string; targetName: string; from: string | null; to: string | null; blocked: boolean; via: string; by: string; byId: string; at: string; state: string; who: string | null };

/** Requests for officers and warrant officers: waiting ones first, with Conferma/Rifiuta
 *  for those that another officer confirms; the mail ones are confirmed from the mailbox. */
function RoleRequests({ t, me, levelNames, reload }: { t: DbT; me: string; levelNames: Record<string, string>; reload: number }) {
  const [list, setList] = useState<RoleReq[] | null>(null);
  const [msg, setMsg] = useState("");
  const load = () => fetch("/api/zone/admin/roles").then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => setList(j.requests)).catch(() => setList([]));
  useEffect(() => { load(); }, [reload]);
  if (!list) return null;
  const name = (l: string | null) => (l ? levelNames[l] ?? (l === "guest" ? "Guest" : l) : t.noRole);
  const decide = async (r: RoleReq, approve: boolean) => {
    setMsg("…");
    const res = await fetch("/api/zone/admin/roles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id, approve }) }).catch(() => null);
    const j = (await res?.json().catch(() => null)) as { error?: string } | null;
    setMsg(res?.ok ? t.done : j?.error === "self" ? t.selfReq : t.saveErr);
    load();
  };
  const shown = list.filter((r) => r.state === "pending").concat(list.filter((r) => r.state !== "pending").slice(0, 10));
  return (
    <section className="rreqs">
      <h3 className="disp">{t.reqs}</h3>
      {!shown.length && <p className="meta">{t.reqsNone}</p>}
      <ul className="mcards">{shown.map((r) => (
        <li key={r.id}>
          <span>{(r.from !== r.to ? t.reqAsk : t.reqBlock).replace("{by}", r.by).replace("{who}", r.targetName).replace("{from}", name(r.from)).replace("{to}", name(r.to)).replace("{what}", r.blocked ? t.blockW : t.unblockW)}</span>
          <small className="meta">{new Date(r.at).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" })} · {r.via === "mail" ? t.viaMail : t.viaDiscord}</small>
          <span className={`qs`}><em className={r.state === "pending" ? "warn" : ""}>{t.st[r.state as keyof typeof t.st] ?? r.state}{r.who ? ` · ${r.who}` : ""}</em></span>
          {r.state === "pending" && r.via === "discord" && r.byId !== me && <span>
            <button type="button" className="btn s" onClick={() => decide(r, true)}>{t.confirm}</button>{" "}
            <button type="button" className="btn s o" onClick={() => decide(r, false)}>{t.reject}</button>
          </span>}
        </li>
      ))}</ul>
      {msg && <small className="meta" aria-live="polite">{msg}</small>}
    </section>
  );
}

type Former = { id: string; name: string; level: string | null; at: string | null; modules: number; profile: boolean; permission: boolean; signups: number };

/** Pannello admin > Gestione dati (Tommy, 6/12/2026): former members, two buttons each. */
export function DataManager({ t, levelNames, lang }: { t: DbT; levelNames: Record<string, string>; lang: string }) {
  const [list, setList] = useState<Former[] | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState<Record<string, string>>({});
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
  if (!list) return <p className="meta">…</p>;
  return (
    <>
      <p className="meta">{t.dataLead}</p>
      {err && <p className="warn">{err}</p>}
      {!err && !list.length && <p className="meta">{t.dataNone}</p>}
      <ul className="mcards data">{list.map((f) => (
        <li key={f.id}>
          <span className="who"><i /><span><b>{f.name}</b><small>{f.level && f.at ? t.leftAs.replace("{lvl}", levelNames[f.level] ?? f.level).replace("{date}", day(f.at)) : t.leftUnknown}</small></span></span>
          <span className="qs">
            {f.modules > 0 && <em>{f.modules === 1 ? t.hasMod1 : t.hasMods.replace("{n}", String(f.modules))}</em>}
            {f.profile && <em>{t.hasProfile}</em>}
            {f.permission && <em>{t.hasPerm}</em>}
            {f.signups > 0 && <em>{f.signups === 1 ? t.hasSign1 : t.hasSign.replace("{n}", String(f.signups))}</em>}
          </span>
          <span>
            <button type="button" className="btn s o" onClick={() => del(f, "modules")}>{t.delMods}</button>{" "}
            <button type="button" className="btn s" onClick={() => del(f, "all")}>{t.delAll}</button>
          </span>
          {msg[f.id] && <small className="meta" aria-live="polite">{msg[f.id]}</small>}
        </li>
      ))}</ul>
    </>
  );
}

/** Pannello admin > Moduli dei membri: tick for someone else, and the one-time import. */
export function MemberModules({ t, members, sections, lang, owned, officer }: { t: DbT; members: Member[]; sections: Section[]; lang: string; owned: string; officer: boolean }) {
  const [who, setWho] = useState("");
  const [res, setRes] = useState("");
  const m = members.find((x) => x.id === who);
  const [all, setAll] = useState(false);
  const fromDrive = async () => {
    if (all && !confirm(t.driveAllSure)) return;
    setRes("…");
    try {
      const r = await fetch(`/api/zone/modules/import?from=drive${all ? "&all=1" : ""}`, { method: "POST" });
      const j = (await r.json()) as { imported?: string[]; skipped?: string[]; error?: string };
      setRes(r.ok ? `${t.imported}: ${j.imported?.length ?? 0}. ${j.skipped?.length ? `${t.kept}: ${j.skipped.length}` : ""}` : j.error === "drive" ? t.mediaOff : `${t.saveErr} ${j.error ?? ""}`);
    } catch { setRes(t.saveErr); }
  };
  const upload = async (f?: File) => {
    if (!f) return;
    setRes("…");
    try {
      const r = await fetch("/api/zone/modules/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: await f.text() });
      const j = (await r.json()) as { imported?: string[]; unmatched?: string[] };
      setRes(r.ok ? `${t.imported}: ${j.imported?.length ?? 0}. ${j.unmatched?.length ? `${t.unmatched}: ${j.unmatched.join(", ")}` : ""}` : t.saveErr);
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
      {officer && (
        <details className="admimport">
          <summary>{t.importT}</summary>
          <p className="meta">{t.driveD}</p>
          <p><label className="chk"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> {t.driveAll}</label></p>
          <button type="button" className="btn s o" onClick={fromDrive}>{t.driveBtn}</button>
          <p className="meta">{t.importD}</p>
          <label className="btn s o">{t.importBtn}<input type="file" accept=".json,application/json" hidden onChange={(e) => upload(e.target.files?.[0])} /></label>
          {res && <p className="meta" aria-live="polite">{res}</p>}
        </details>
      )}
    </>
  );
}

type Pic = { id: string; module: string; name: string; src: string; thumb: string; caption: string | null; featured: boolean; livery?: string };
/** Pannello admin > Foto e livree: the site's pictures (from GitHub), with captions. */
export function MediaAdmin({ t }: { t: DbT }) {
  const [d, setD] = useState<{ ready: boolean; photos: Pic[]; liveries: Pic[] } | null>(null);
  const [err, setErr] = useState(false);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const load = () => fetch("/api/zone/admin/media", { cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject())).then(setD).catch(() => setErr(true));
  useEffect(() => { load(); }, []);
  if (err) return <p className="warn">{t.saveErr}</p>;
  if (!d) return <p className="meta">…</p>;
  const save = async (p: Pic, form: HTMLFormElement) => {
    const f = new FormData(form);
    setMsg((x) => ({ ...x, [p.id]: "…" }));
    const r = await fetch("/api/zone/admin/media", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, caption: f.get("caption"), featured: f.get("featured") === "on" }) }).catch(() => null);
    setMsg((x) => ({ ...x, [p.id]: r?.ok ? t.done : t.saveErr }));
  };
  const grid = (list: Pic[], featured: boolean) => (
    <ul className="medgrid">{list.map((p) => (
      <li key={p.id}>
        <a href={p.src} target="_blank" rel="noopener noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={p.thumb} alt="" loading="lazy" /></a>
        <small className="meta">{p.module}{p.livery ? ` · ${p.livery}` : ""} · {p.name}</small>
        <form onSubmit={(e) => { e.preventDefault(); save(p, e.currentTarget); }}>
          <input name="caption" defaultValue={p.caption ?? ""} placeholder={t.caption} maxLength={300} />
          {featured && <label className="chk"><input type="checkbox" name="featured" defaultChecked={p.featured} /> {t.featured}</label>}
          <button className="btn s">{t.save}</button>
          {msg[p.id] && <small className="meta">{msg[p.id]}</small>}
        </form>
      </li>
    ))}</ul>
  );
  return (
    <>
      <p className="meta">{t.mediaLead}</p>
      {!d.ready && <p className="warn">{t.mediaOff}</p>}
      {!d.photos.length && !d.liveries.length && <p className="meta">{t.mediaNone}</p>}
      {d.photos.length > 0 && <><h3 className="disp">{t.photos} <small className="meta">{d.photos.length}</small></h3>{grid(d.photos, true)}</>}
      {d.liveries.length > 0 && <><h3 className="disp">{t.liveries} <small className="meta">{d.liveries.length}</small></h3>{grid(d.liveries, false)}</>}
    </>
  );
}
