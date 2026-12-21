"use client";
import { useEffect, useState } from "react";
import type { HangarFile } from "@/lib/ftp";
import { KINDS, kindOf, viewOf, type Kind } from "@/lib/hangar";
import { AskDownload } from "@/components/AskDownload";
import { ShareButton } from "./ShareLink";
import { driveFileUrl } from "@/lib/drive-links";

type T = { search: string; empty: string; off: string; err: string; files: string; all: string; kinds: Record<Kind, string>; staff: string; dc: string; dcSending: string; dcOk: string; dcLink: string; dcClosed: string; dcErr: string;
  srcDrive: string; srcFtp: string; root: string; up: string; folders: string; srcOff: string; srcErr: string; found: string; newTab: string; download: string; close: string; open: string; pubs: string; manageT: string; upload: string; newDir: string };
const size = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

// Hangar archive: the 527th Drive (the FTP server is gone since 17/12/2026, Tommy 21/12/2026),
// browsed like a file explorer: folders, the path on top, back up. Search looks in every folder.
// ?file=<path> (Novità nell'Hangar in the Ops desk) opens that file in the viewer, or its folder. Downloads go through the site,
// so the logins stay on the server; pictures, PDFs and text open in a viewer first; "Staff" and "Admin" folders are already left out by the API.
export function HangarFiles({ t, lang, preset }: { t: T; lang: string; preset?: HangarFile[] }) {
  const [files, setFiles] = useState<HangarFile[] | null>(preset ?? null);
  const [state, setState] = useState<"ok" | "off" | "err">("ok");
  const [dir, setDir] = useState("");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<Kind | "">("");
  // Pictures, PDFs and text open in the site's viewer, as the event files do (Tommy 7/12).
  const [view, setView] = useState<HangarFile | null>(null);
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
      if (h.drive && h.drive !== "ok") return setState(h.drive === "off" ? "off" : "err");
      setFiles(await r.json());
    }).catch(() => setState("err"));
  }, [preset]);
  // The file asked for in the address: open it (pictures, PDFs, text) or show its folder.
  useEffect(() => {
    if (!files) return;
    const want = new URLSearchParams(window.location.search).get("file");
    const f = want ? files.find((x) => x.path === want) : undefined;
    if (!f) return;
    setDir(f.dir);
    if (viewOf(f.name)) setView(f);
  }, [files]);
  if (state !== "ok") return <p className="meta">{state === "off" ? t.off : t.err}</p>;
  if (!files) return <p className="meta">…</p>;
  const day = (d?: string) => (d && !isNaN(Date.parse(d)) ? new Date(d).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric" }) : "");
  const mine = files.filter((f) => f.source === "drive");

  // Folders right under the current one, from the files' paths.
  const under = (d: string) => (f: HangarFile) => f.dir === d || f.dir.startsWith(`${d}/`) || d === "";
  const sub = [...new Set(mine.filter(under(dir)).map((f) => (dir ? f.dir.slice(dir.length + 1) : f.dir).split("/")[0]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const searching = !!q || !!kind;
  const shown = searching
    ? mine.filter((f) => (!q || `${f.dir}/${f.name}`.toLowerCase().includes(q.toLowerCase())) && (!kind || kindOf(f.name) === kind))
    : mine.filter((f) => f.dir === dir);
  const kinds = KINDS.filter((k) => mine.some((f) => kindOf(f.name) === k));
  const crumbs = dir ? dir.split("/") : [];
  return (
    <div className="hangar">
      <>
        <div className="htool">
          <input className="hsearch" type="search" placeholder={t.search} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {kinds.length > 1 && <div className="chips htags">{(["", ...kinds] as (Kind | "")[]).map((k) => <button type="button" key={k || "all"} className={kind === k ? "chip on" : "chip"} aria-pressed={kind === k} onClick={() => setKind(k)}>{k ? `${t.kinds[k]} (${mine.filter((f) => kindOf(f.name) === k).length})` : t.all}</button>)}</div>}
        {searching ? <p className="meta">{t.found}</p> : (
          <nav className="hpath" aria-label={t.srcDrive}>
            <button type="button" onClick={() => setDir("")}>{t.srcDrive}</button>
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
              ) : (
                // Tommy, 17/12/2026: the name is not a link. Apri shows pictures and PDFs in the viewer,
                // Scarica gets the file; Drive files come straight from Google, not through Vercel.
                <span className="hname"><b>{f.name}</b>{searching && <span className="meta">{f.dir || "/"}</span>}{viewOf(f.name) && <button type="button" className="dcsend" onClick={() => setView(f)}>{t.open}</button>}<a className="dcsend" href={fileUrl(f, false)}>{t.download}</a></span>
              )}
              <ShareButton lang={lang} className="dcsend" plain src={f.source === "drive" ? "drive" : "ftp"} path={f.path} url={f.url ?? (f.source === "drive" ? driveFileUrl(f.path) : undefined)} />
              {!f.url && <button type="button" className={`dcsend ${dc[f.path] ?? ""}`} disabled={dc[f.path] === "sending"} onClick={() => toDiscord(f)} title={dcText(dc[f.path])} aria-label={`${t.dc}: ${f.name}`}>{dcText(dc[f.path])}</button>}
              <span className="meta">{f.url ? "" : size(f.size)}</span>
              <span className="meta">{day(f.date)}</span>
            </li>
          ))}
        </ul>
        {!shown.length && (searching || !sub.length) && <p className="meta">{t.empty}</p>}
      </>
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
