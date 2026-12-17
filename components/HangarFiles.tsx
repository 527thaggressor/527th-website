"use client";
import { useEffect, useState } from "react";
import type { HangarFile } from "@/lib/ftp";
import { KINDS, kindOf, viewOf, canUpload, type Kind } from "@/lib/hangar";
import { AskDownload } from "@/components/AskDownload";
import { useMe } from "./Zone";
import { FtpBrowser } from "./FtpBrowser";
import { PubManage } from "./pubs/PubManage";
import { ShareButton } from "./ShareLink";
import { driveFileUrl } from "@/lib/drive-links";

type Ftp = ReturnType<typeof import("@/lib/zone").zt>["adm"]["ftp"];

type T = { search: string; empty: string; off: string; err: string; files: string; all: string; kinds: Record<Kind, string>; staff: string; dc: string; dcSending: string; dcOk: string; dcLink: string; dcClosed: string; dcErr: string;
  srcDrive: string; srcFtp: string; root: string; up: string; folders: string; srcOff: string; srcErr: string; found: string; newTab: string; download: string; onDrive: string; close: string; open: string; pubs: string; manageT: string; upload: string; newDir: string };
type Src = "drive" | "ftp" | "pubs";
type SrcState = "ok" | "off" | "err";
const size = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
const srcOf = (f: HangarFile): Src => (f.source === "drive" ? "drive" : "ftp");

// Hangar archive in two sections, the 527th Drive and the FTP server (Tommy,
// 1/12/2026), each browsed like a file explorer: folders, the path on top, back
// up. Search looks in every folder of the section. Downloads go through the site,
// so the logins stay on the server; pictures, PDFs and text open in a viewer first; "Staff" and "Admin" folders are already left out by the API.
export function HangarFiles({ t, lang, preset, ftpT }: { t: T; lang: string; preset?: HangarFile[]; ftpT: Ftp }) {
  const [files, setFiles] = useState<HangarFile[] | null>(preset ?? null);
  const [state, setState] = useState<"ok" | "off" | "err">("ok");
  const [srcs, setSrcs] = useState<Record<"drive" | "ftp", SrcState>>({ drive: "ok", ftp: "ok" });
  const [src, setSrc] = useState<Src>("drive");
  const [dir, setDir] = useState("");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<Kind | "">("");
  const me = useMe();
  // "Gestisci pubblicazioni" (Tommy 8/12/2026): a third tab for officers, warrants and instructors.
  const [pubs, setPubs] = useState(false);
  useEffect(() => { if (me && me.level !== "cadet") fetch("/api/zone/pubs?who=1").then((r) => (r.ok ? r.json() : null)).then((j) => setPubs(!!j?.manage)).catch(() => {}); }, [me]);
  // "Gestisci" in Pubblicazioni links here with #pubblicazioni: open that tab.
  useEffect(() => { if (pubs && window.location.hash === "#pubblicazioni") setSrc("pubs"); }, [pubs]);
  // Upload and manage the FTP files: a window over the list (Tommy 8/12: no more drop-down box).
  const [manage, setManage] = useState(false);
  const [tick, setTick] = useState(0);
  // Pictures, PDFs and text open in the site's viewer, as the event files do (Tommy 7/12).
  const [view, setView] = useState<HangarFile | null>(null);
  const go = (s: Src) => { setSrc(s); setDir(""); setQ(""); setKind(""); };
  const fileUrl = (f: HangarFile, inline: boolean) => `/api/zone/files/download?src=${f.source ?? "ftp"}&path=${encodeURIComponent(f.path)}${inline ? "&inline=1" : ""}`;
  useEffect(() => {
    if (!view) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setView(null);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [view]);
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
  }, [preset, tick]);
  const pubTab = pubs && <button type="button" role="tab" aria-selected={src === "pubs"} className={src === "pubs" ? "on pub" : "pub"} onClick={() => setSrc("pubs")}>{t.pubs}</button>;
  if (src === "pubs") return <div className="hangar"><div className="htabs" role="tablist">{(["drive", "ftp"] as const).map((x) => <button type="button" role="tab" key={x} aria-selected={false} onClick={() => go(x)}>{x === "drive" ? t.srcDrive : t.srcFtp}</button>)}{pubTab}</div><PubManage lang={lang} /></div>;
  if (state !== "ok") return <p className="meta">{state === "off" ? t.off : t.err}</p>;
  if (!files) return <p className="meta">…</p>;
  const day = (d?: string) => (d && !isNaN(Date.parse(d)) ? new Date(d).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric" }) : "");
  const mine = files.filter((f) => srcOf(f) === src);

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
      <div className="htabs" role="tablist">{(["drive", "ftp"] as const).map((s) => (
        <button type="button" role="tab" key={s} aria-selected={src === s} className={src === s ? "on" : ""} onClick={() => go(s)}>
          {label(s)} <small>{srcs[s] === "ok" ? files.filter((f) => srcOf(f) === s).length : "—"}</small>
        </button>
      ))}{pubTab}</div>
      {srcs[src] !== "ok" ? <p className="meta">{srcs[src] === "off" ? t.srcOff : t.srcErr}</p> : <>
        <div className="htool">
          <input className="hsearch" type="search" placeholder={t.search} value={q} onChange={(e) => setQ(e.target.value)} />
          {src === "ftp" && me && canUpload(me.level) && <><span className="sp" /><button type="button" className="btn s o" onClick={() => setManage(true)}>+ {t.newDir}</button><button type="button" className="btn s" onClick={() => setManage(true)}>{t.upload}</button></>}
        </div>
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
              {f.url ? (
                <a href={f.url} target="_blank" rel="noopener noreferrer"><b>{f.name}</b> ↗{searching && <span className="meta">{f.dir || "/"}</span>}</a>
              ) : f.source === "drive" ? (
                // Drive files open on Google Drive, which previews them and offers the download: nothing
                // passes through the site (Tommy, 17/12/2026: Vercel's free traffic). The name is not a link.
                <span className="hname"><b>{f.name}</b>{searching && <span className="meta">{f.dir || "/"}</span>}<a className="btn s o" href={driveFileUrl(f.path)} target="_blank" rel="noopener noreferrer">{t.onDrive} ↗</a></span>
              ) : (
                // FTP files: the Scarica button, from Aruba with a signed link (app/api/zone/files/download).
                <span className="hname"><b>{f.name}</b>{searching && <span className="meta">{f.dir || "/"}</span>}<a className="btn s o" href={fileUrl(f, false)}>{t.download}</a></span>
              )}
              <ShareButton lang={lang} className="dcsend" plain src={f.source === "drive" ? "drive" : "ftp"} path={f.path} url={f.url ?? (f.source === "drive" ? driveFileUrl(f.path) : undefined)} />
              {!f.url && <button type="button" className={`dcsend ${dc[f.path] ?? ""}`} disabled={dc[f.path] === "sending"} onClick={() => toDiscord(f)} title={dcText(dc[f.path])} aria-label={`${t.dc}: ${f.name}`}>{dcText(dc[f.path])}</button>}
              <span className="meta">{f.url ? "" : size(f.size)}</span>
              <span className="meta">{day(f.date)}</span>
            </li>
          ))}
        </ul>
        {!shown.length && (searching || !sub.length) && <p className="meta">{t.empty}</p>}
      </>}
      {manage && (
        <div className="opmodal" role="dialog" aria-modal aria-label={t.manageT} onClick={(e) => e.target === e.currentTarget && setManage(false)}>
          <div className="opmodal-box wide">
            <div className="vh"><b>{t.manageT}</b><button type="button" className="x" onClick={() => { setManage(false); setTick((n) => n + 1); }} aria-label={t.close}>×</button></div>
            <FtpBrowser t={ftpT} lang={lang} from={dir} />
          </div>
        </div>
      )}
      {view && !viewOf(view.name) && <AskDownload f={view} href={fileUrl(view, false)} lang={lang} onClose={() => setView(null)} />}
      {view && viewOf(view.name) && (
        <div className="opmodal" role="dialog" aria-modal aria-label={view.name} onClick={(e) => e.target === e.currentTarget && setView(null)}>
          <div className="opmodal-box wide viewer">
            <div className="vh"><b>{view.name}</b><span className="wrow"><a className="btn s o" href={fileUrl(view, true)} target="_blank" rel="noopener noreferrer">{t.newTab} ↗</a><a className="btn s o" href={fileUrl(view, false)} download>{t.download}</a><ShareButton lang={lang} className="btn s o" plain src={view.source === "drive" ? "drive" : "ftp"} path={view.path} /><button type="button" className="x" onClick={() => setView(null)} aria-label={t.close}>×</button></span></div>
            {viewOf(view.name) === "image" ? <img src={fileUrl(view, true)} alt={view.name} /> : <iframe src={fileUrl(view, true)} title={view.name} />}
          </div>
        </div>
      )}
    </div>
  );
}
