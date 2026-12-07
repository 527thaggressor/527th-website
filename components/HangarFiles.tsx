"use client";
import { useEffect, useState } from "react";
import type { HangarFile } from "@/lib/ftp";
import { KINDS, kindOf, type Kind } from "@/lib/hangar";
import { useMe } from "./Zone";

type T = { search: string; empty: string; off: string; err: string; files: string; all: string; kinds: Record<Kind, string>; staff: string; dc: string; dcSending: string; dcOk: string; dcLink: string; dcClosed: string; dcErr: string;
  srcDrive: string; srcFtp: string; root: string; up: string; folders: string; srcOff: string; srcErr: string; found: string };
type Src = "drive" | "ftp";
type SrcState = "ok" | "off" | "err";
const size = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
const srcOf = (f: HangarFile): Src => (f.source === "drive" ? "drive" : "ftp");

// Hangar archive in two sections, the 527th Drive and the FTP server (Tommy,
// 1/12/2026), each browsed like a file explorer: folders, the path on top, back
// up. Search looks in every folder of the section. Downloads go through the site,
// so the logins stay on the server; "Staff" and "Admin" folders are already left out by the API.
export function HangarFiles({ t, lang, preset }: { t: T; lang: string; preset?: HangarFile[] }) {
  const [files, setFiles] = useState<HangarFile[] | null>(preset ?? null);
  const [state, setState] = useState<"ok" | "off" | "err">("ok");
  const [srcs, setSrcs] = useState<Record<Src, SrcState>>({ drive: "ok", ftp: "ok" });
  const [src, setSrc] = useState<Src>("drive");
  const [dir, setDir] = useState("");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<Kind | "">("");
  const me = useMe();
  // "Mandamelo su Discord": per file, what the bot answered.
  const [dc, setDc] = useState<Record<string, "sending" | "ok" | "link" | "closed" | "err">>({});
  const toDiscord = async (f: HangarFile) => {
    setDc((x) => ({ ...x, [f.path]: "sending" }));
    try {
      const r = await fetch("/api/zone/files/discord", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ src: f.source ?? "ftp", path: f.path, name: f.name }) });
      const j = await r.json().catch(() => ({}));
      setDc((x) => ({ ...x, [f.path]: r.ok ? (j.attached ? "ok" : "link") : j.error === "closed" ? "closed" : "err" }));
    } catch { setDc((x) => ({ ...x, [f.path]: "err" })); }
  };
  const dcText = (k?: string) => (k === "sending" ? t.dcSending : k === "ok" ? t.dcOk : k === "link" ? t.dcLink : k === "closed" ? t.dcClosed : k === "err" ? t.dcErr : t.dc);
  useEffect(() => {
    if (preset) return;
    fetch("/api/zone/files").then(async (r) => {
      if (r.status === 503) return setState("off");
      if (!r.ok) return setState("err");
      const h = Object.fromEntries((r.headers.get("X-Sources") ?? "").split(";").map((x) => x.split("=")));
      const st = { drive: (h.drive ?? "ok") as SrcState, ftp: (h.ftp ?? "ok") as SrcState };
      setSrcs(st);
      if (st.drive !== "ok" && st.ftp === "ok") setSrc("ftp");
      setFiles(await r.json());
    }).catch(() => setState("err"));
  }, [preset]);
  if (state !== "ok") return <p className="meta">{state === "off" ? t.off : t.err}</p>;
  if (!files) return <p className="meta">…</p>;
  const day = (d?: string) => (d && !isNaN(Date.parse(d)) ? new Date(d).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric" }) : "");
  const mine = files.filter((f) => srcOf(f) === src);
  const go = (s: Src) => { setSrc(s); setDir(""); setQ(""); setKind(""); };
  // Folders right under the current one, from the files' paths.
  const under = (d: string) => (f: HangarFile) => f.dir === d || f.dir.startsWith(`${d}/`) || d === "";
  const sub = [...new Set(mine.filter(under(dir)).map((f) => (dir ? f.dir.slice(dir.length + 1) : f.dir).split("/")[0]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const searching = !!q || !!kind;
  const shown = searching
    ? mine.filter((f) => (!q || `${f.dir}/${f.name}`.toLowerCase().includes(q.toLowerCase())) && (!kind || kindOf(f.name) === kind))
    : mine.filter((f) => f.dir === dir);
  const kinds = KINDS.filter((k) => mine.some((f) => kindOf(f.name) === k));
  const crumbs = dir ? dir.split("/") : [];
  const label = (s: Src) => (s === "drive" ? t.srcDrive : t.srcFtp);
  return (
    <div className="hangar">
      <div className="htabs" role="tablist">{(["drive", "ftp"] as Src[]).map((s) => (
        <button type="button" role="tab" key={s} aria-selected={src === s} className={src === s ? "on" : ""} onClick={() => go(s)}>
          {label(s)} <small>{srcs[s] === "ok" ? files.filter((f) => srcOf(f) === s).length : "—"}</small>
        </button>
      ))}</div>
      {srcs[src] !== "ok" ? <p className="meta">{srcs[src] === "off" ? t.srcOff : t.srcErr}</p> : <>
        <input className="hsearch" type="search" placeholder={t.search} value={q} onChange={(e) => setQ(e.target.value)} />
        {kinds.length > 1 && <div className="chips htags">{(["", ...kinds] as (Kind | "")[]).map((k) => <button type="button" key={k || "all"} className={kind === k ? "chip on" : "chip"} aria-pressed={kind === k} onClick={() => setKind(k)}>{k ? `${t.kinds[k]} (${mine.filter((f) => kindOf(f.name) === k).length})` : t.all}</button>)}</div>}
        {me && ["officer", "warrant"].includes(me.level) && <p className="meta">{t.staff}</p>}
        {searching ? <p className="meta">{t.found}</p> : (
          <nav className="hpath" aria-label={label(src)}>
            <button type="button" onClick={() => setDir("")}>{label(src)}</button>
            {crumbs.map((c, i) => <span key={i}> / <button type="button" onClick={() => setDir(crumbs.slice(0, i + 1).join("/"))}>{c}</button></span>)}
          </nav>
        )}
        <ul className="hlist">
          {!searching && dir && <li className="hdir"><button type="button" onClick={() => setDir(crumbs.slice(0, -1).join("/"))}>↩ {t.up}</button></li>}
          {!searching && sub.map((d) => {
            const path = dir ? `${dir}/${d}` : d;
            return <li key={d} className="hdir"><button type="button" onClick={() => setDir(path)}>📁 <b>{d}</b> <small className="meta">{mine.filter(under(path)).length} {t.files}</small></button></li>;
          })}
          {shown.map((f) => (
            <li key={f.path}>
              <a href={`/api/zone/files/download?src=${f.source ?? "ftp"}&path=${encodeURIComponent(f.path)}`} download>
                <b>{f.name}</b>
                {searching && <span className="meta">{f.dir || "/"}</span>}
              </a>
              <button type="button" className={`dcsend ${dc[f.path] ?? ""}`} disabled={dc[f.path] === "sending"} onClick={() => toDiscord(f)} title={dcText(dc[f.path])} aria-label={`${t.dc}: ${f.name}`}>{dcText(dc[f.path])}</button>
              <span className="meta">{size(f.size)}</span>
              <span className="meta">{day(f.date)}</span>
            </li>
          ))}
        </ul>
        {!shown.length && (searching || !sub.length) && <p className="meta">{t.empty}</p>}
      </>}
    </div>
  );
}
