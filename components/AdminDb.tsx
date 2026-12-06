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
export function Permissions({ t, members, perms, levelNames, me, superAdmin, supers, q }: { t: DbT; members: Member[]; perms: Record<string, Perm>; levelNames: Record<string, string>; me: string; superAdmin: boolean; supers: string[]; q: string }) {
  const [all, setAll] = useState(perms);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const rows = members.filter((m) => !q || `${m.name} ${m.modex ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const save = async (m: Member, form: HTMLFormElement) => {
    const f = new FormData(form);
    const p = { level: (f.get("level") as string) || null, blocked: f.get("blocked") === "on", note: ((f.get("note") as string) || "").trim() || null };
    setMsg((x) => ({ ...x, [m.id]: "…" }));
    const r = await fetch("/api/zone/admin/permissions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: m.id, ...p }) }).catch(() => null);
    const err = r?.ok ? "" : r?.status === 403 ? t.superOnly : t.saveErr;
    if (!err) setAll((x) => ({ ...x, [m.id]: { ...p, by: null, at: new Date().toISOString() } }));
    setMsg((x) => ({ ...x, [m.id]: err || t.done }));
  };
  return (
    <>
      <p className="meta">{t.permLead}</p>
      <ul className="mcards perms">{rows.map((m) => {
        const p = all[m.id];
        return (
          <li key={m.id}>
            <Who m={m} />
            <span className={`lvl lv-${p?.level ?? m.level}`}>{levelNames[p?.level ?? m.level] ?? p?.level ?? m.level}</span>
            <span className="qs">{p?.level && <em>{t.changed}</em>}{p?.blocked && <em className="warn">{t.isBlocked}</em>}</span>
            {m.id === me ? <small className="meta">{t.self}</small> : supers.includes(m.id) ? <small className="meta">{t.isSuper}</small> : (
              <form className="medit" onSubmit={(e) => { e.preventDefault(); save(m, e.currentTarget); }}>
                <label>{t.lvl}<select name="level" defaultValue={p?.level ?? ""} disabled={!superAdmin}>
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
