"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FtpEntry } from "@/lib/ftp";
import { canUpload } from "@/lib/hangar";
import { useMe } from "./Zone";

type T = ReturnType<typeof import("@/lib/zone").zt>["adm"]["ftp"];
type Row = FtpEntry & { owner?: string; mine?: boolean; edit?: boolean; del?: boolean; asked?: boolean };
type Up = { file: File; done: number; state: "wait" | "up" | "ok" | "err"; exists: boolean };
// Under the hosting's 4.5 MB request limit: big files go up in pieces of this size.
const CHUNK = 3.5 * 1024 * 1024;
const size = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

// The site's file manager on the FTP (Hangar and Pannello admin): a small FileZilla.
// What each member can do comes from the API (lib/hangar.ts: canUpload, canEdit, canDelete).
export function FtpBrowser({ t, lang, from = "" }: { t: T; lang: string; from?: string }) {
  const [dir, setDir] = useState(from);
  const [list, setList] = useState<Row[] | null>(null);
  const [act, setAct] = useState<{ name: string; kind: "ren" | "del"; to?: string } | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"ok" | "off" | "err">("ok");
  const [newDir, setNewDir] = useState<string | null>(null);
  const [ups, setUps] = useState<Up[]>([]);
  const [busy, setBusy] = useState(false);
  const stop = useRef(false);
  const load = useCallback(async (d: string) => {
    setList(null);
    const r = await fetch(`/api/zone/admin/ftp?path=${encodeURIComponent(d)}`).catch(() => null);
    if (!r || !r.ok) return setState(r?.status === 503 ? "off" : "err");
    setState("ok");
    setList(await r.json());
  }, []);
  useEffect(() => { load(dir); }, [dir, load]);
  const go = (d: string) => { if (!busy) { setUps([]); setDir(d); } };
  const crumbs = dir ? dir.split("/") : [];
  const day = (d?: string) => (d && !isNaN(Date.parse(d)) ? new Date(d).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric" }) : "");
  const q = (op: string, name: string, extra = "") => `/api/zone/admin/ftp?op=${op}&dir=${encodeURIComponent(dir)}&name=${encodeURIComponent(name)}${extra}`;

  const mkdir = async () => {
    if (!newDir) return;
    const r = await fetch(q("mkdir", newDir.trim()), { method: "POST" });
    if (r.ok) { setNewDir(null); load(dir); } else setState("err");
  };
  const post = async (op: string, name: string, extra = "") => (await fetch(q(op, name, extra), { method: "POST" }).catch(() => null))?.ok;
  const rename = async () => { if (act?.to?.trim() && (await post("rename", act.name, `&to=${encodeURIComponent(act.to.trim())}`))) { setAct(null); load(dir); } else setNote(t.fail); };
  const remove = async () => { if (act && (await post("delete", act.name))) { setAct(null); load(dir); } else setNote(t.fail); };
  const ask = async (name: string) => {
    const r = await fetch("/api/zone/files/requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "request", path: dir ? `${dir}/${name}` : name, lang }) }).catch(() => null);
    const j = r?.ok ? await r.json() : null;
    setNote(j ? (j.sent ? t.askSent : t.askNoBot) : t.fail);
    if (j) load(dir);
  };
  const pick = (files: FileList | null) => setUps([...(files ?? [])].map((file) => ({ file, done: 0, state: "wait", exists: !!list?.some((e) => !e.dir && e.name === file.name) })));
  const set = (i: number, p: Partial<Up>) => setUps((x) => x.map((u, j) => (j === i ? { ...u, ...p } : u)));
  const start = async () => {
    setBusy(true); stop.current = false;
    for (let i = 0; i < ups.length; i++) {
      const f = ups[i].file;
      set(i, { state: "up" });
      let off = 0, ok = true;
      do {
        if (stop.current) { ok = false; break; }
        const body = f.slice(off, Math.min(f.size, off + CHUNK));
        const extra = `&offset=${off}${off + body.size >= f.size ? "&last=1" : ""}${ups[i].exists ? "&replace=1" : ""}`;
        let r = await fetch(q("chunk", f.name, extra), { method: "POST", body }).catch(() => null);
        if (r?.status === 403) { ok = false; break; } // someone else's file
        if (!r || !r.ok) r = await fetch(q("chunk", f.name, extra), { method: "POST", body }).catch(() => null); // one retry
        if (!r || !r.ok) { ok = false; break; }
        off = (await r.json()).size;
        set(i, { done: off });
      } while (off < f.size);
      set(i, { state: ok ? "ok" : "err" });
    }
    setBusy(false);
    load(dir);
  };

  if (state === "off") return <p className="meta">{t.off}</p>;
  return (
    <div className="ftpb">
      <p className="meta">{t.lead}</p>
      <nav className="crumbs" aria-label="FTP">
        <button type="button" onClick={() => go("")}>{t.root}</button>
        {crumbs.map((c, i) => <span key={i}> / <button type="button" onClick={() => go(crumbs.slice(0, i + 1).join("/"))}>{c}</button></span>)}
      </nav>
      <div className="ftpbar">
        {dir && <button type="button" className="btn s o" onClick={() => go(crumbs.slice(0, -1).join("/"))}>↑ {t.up}</button>}
        {newDir === null
          ? <button type="button" className="btn s o" onClick={() => setNewDir("")}>+ {t.newDir}</button>
          : <span className="ftpnew"><input autoFocus value={newDir} placeholder={t.newDir} onChange={(e) => setNewDir(e.target.value)} onKeyDown={(e) => e.key === "Enter" && mkdir()} /><button type="button" className="btn s" onClick={mkdir} disabled={!newDir.trim()}>{t.create}</button><button type="button" className="btn s o" onClick={() => setNewDir(null)}>{t.cancel}</button></span>}
        <label className="btn s ftpup">{t.upload}<input type="file" multiple hidden disabled={busy} onChange={(e) => { pick(e.target.files); e.target.value = ""; }} /></label>
      </div>
      {ups.length > 0 && (
        <div className="ftpq">
          {ups.map((u, i) => (
            <div key={i} className={`ftpqi ${u.state}`}>
              <b>{u.file.name}</b>
              <span className="meta">{size(u.file.size)}{u.exists && u.state === "wait" ? ` · ${t.replace}` : ""}{u.state === "ok" ? ` · ${t.done}` : u.state === "err" ? ` · ${t.fail}` : ""}</span>
              <span className="pbar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((u.done / Math.max(1, u.file.size)) * 100)}><i style={{ width: `${(u.done / Math.max(1, u.file.size)) * 100}%` }} /></span>
              <span className="v">{Math.round((u.done / Math.max(1, u.file.size)) * 100)}%</span>
            </div>
          ))}
          <div className="wrow">
            {!busy && ups.some((u) => u.state === "wait") && <button type="button" className="btn s" onClick={start}>{t.upload}</button>}
            {busy ? <button type="button" className="btn s o" onClick={() => { stop.current = true; }}>{t.cancel}</button> : <button type="button" className="btn s o" onClick={() => setUps([])}>×</button>}
          </div>
        </div>
      )}
      {state === "err" && <p className="warn">{t.err}</p>}
      {note && <p className="meta">{note}</p>}
      {!list && state === "ok" && <p className="meta">…</p>}
      {list && (
        <div className="tblwrap"><table className="admtbl ftpt">
          <thead><tr><th>{t.name}</th><th>{t.size}</th><th>{t.date}</th><th>{t.by}</th><th /></tr></thead>
          <tbody>
            {!list.length && <tr><td colSpan={5} className="meta">{t.empty}</td></tr>}
            {list.map((e) => (
              <tr key={e.name}>
                <td>{e.dir
                  ? <button type="button" className="ftpdir" onClick={() => go(dir ? `${dir}/${e.name}` : e.name)}>📁 {e.name}</button>
                  : <a href={`/api/zone/files/download?src=ftp&path=${encodeURIComponent(dir ? `${dir}/${e.name}` : e.name)}`} download>{e.name}</a>}</td>
                <td className="meta">{e.dir ? "" : size(e.size)}</td>
                <td className="meta">{day(e.date)}</td>
                <td className="meta">{e.owner ?? ""}</td>
                <td className="ftpact">
                  {act?.name === e.name && act.kind === "ren" ? <span className="ftpnew"><input autoFocus value={act.to ?? ""} onChange={(x) => setAct({ ...act, to: x.target.value })} onKeyDown={(x) => x.key === "Enter" && rename()} /><button type="button" className="btn s" onClick={rename}>{t.ok}</button><button type="button" className="btn s o" onClick={() => setAct(null)}>×</button></span>
                    : act?.name === e.name && act.kind === "del" ? <span className="ftpnew"><span className="warn">{t.delSure}</span><button type="button" className="btn s danger" onClick={remove}>{t.del}</button><button type="button" className="btn s o" onClick={() => setAct(null)}>×</button></span>
                    : <>
                      {e.edit && <button type="button" className="btn s o" onClick={() => { setNote(""); setAct({ name: e.name, kind: "ren", to: e.name }); }}>{t.rename}</button>}
                      {e.del && <button type="button" className="btn s o" onClick={() => { setNote(""); setAct({ name: e.name, kind: "del" }); }}>{t.del}</button>}
                      {!e.dir && !e.del && (e.asked ? <span className="meta">{t.asked}</span> : <button type="button" className="btn s o" onClick={() => ask(e.name)}>{t.ask}</button>)}
                    </>}
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </div>
  );
}

/** Hangar: the file manager for members who can upload (not cadets). */
export function HangarManage({ t, lang, label }: { t: T; lang: string; label: string }) {
  const me = useMe();
  if (!me || !canUpload(me.level)) return null;
  return <details className="hmanage"><summary>{label}</summary><FtpBrowser t={t} lang={lang} /></details>;
}
