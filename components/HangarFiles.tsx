"use client";
import { useEffect, useState } from "react";
import type { HangarFile } from "@/lib/ftp";
import { KINDS, kindOf, type Kind } from "@/lib/hangar";
import { useMe } from "./Zone";

type T = { search: string; empty: string; off: string; err: string; files: string; all: string; kinds: Record<Kind, string>; staff: string; dc: string; dcSending: string; dcOk: string; dcLink: string; dcClosed: string; dcErr: string };
const size = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

// Hangar archive: the files on the squadron server's FTP, by folder, with search.
// Downloads go through the site, so the FTP login stays on the server.
export function HangarFiles({ t, lang, preset }: { t: T; lang: string; preset?: HangarFile[] }) {
  const [files, setFiles] = useState<HangarFile[] | null>(preset ?? null);
  const [state, setState] = useState<"ok" | "off" | "err">("ok");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<Kind | "">("");
  const [folder, setFolder] = useState("");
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
      setFiles(await r.json());
    }).catch(() => setState("err"));
  }, [preset]);
  if (state !== "ok") return <p className="meta">{state === "off" ? t.off : t.err}</p>;
  if (!files) return <p className="meta">…</p>;
  // Tags as in the old members portal: the top folder and the file kind, plus free search.
  const top = (f: HangarFile) => f.dir.split("/")[0] || "/";
  const folders = [...new Set(files.map(top))].sort((a, b) => a.localeCompare(b));
  const kinds = KINDS.filter((k) => files.some((f) => kindOf(f.name) === k));
  const shown = files.filter((f) => (!q || `${f.dir}/${f.name}`.toLowerCase().includes(q.toLowerCase())) && (!kind || kindOf(f.name) === kind) && (!folder || top(f) === folder));
  const groups = [...new Set(shown.map((f) => f.dir.split("/")[0] || "/"))];
  const day = (d?: string) => (d && !isNaN(Date.parse(d)) ? new Date(d).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", year: "numeric" }) : "");
  return (
    <div className="hangar">
      <input className="hsearch" type="search" placeholder={t.search} value={q} onChange={(e) => setQ(e.target.value)} />
      {folders.length > 1 && <div className="chips htags">{["", ...folders].map((g) => <button type="button" key={g || "all"} className={folder === g ? "chip on" : "chip"} aria-pressed={folder === g} onClick={() => setFolder(g)}>{g || t.all}</button>)}</div>}
      {kinds.length > 1 && <div className="chips htags">{(["", ...kinds] as (Kind | "")[]).map((k) => <button type="button" key={k || "all"} className={kind === k ? "chip on" : "chip"} aria-pressed={kind === k} onClick={() => setKind(k)}>{k ? `${t.kinds[k]} (${files.filter((f) => kindOf(f.name) === k).length})` : t.all}</button>)}</div>}
      {me && ["officer", "warrant"].includes(me.level) && <p className="meta">{t.staff}</p>}
      {!shown.length && <p className="meta">{t.empty}</p>}
      {groups.map((g) => (
        <section key={g} className="hgroup">
          <h3>{g} <small className="meta">{shown.filter((f) => (f.dir.split("/")[0] || "/") === g).length} {t.files}</small></h3>
          <ul>
            {shown.filter((f) => (f.dir.split("/")[0] || "/") === g).map((f) => (
              <li key={f.path}>
                <a href={`/api/zone/files/download?src=${f.source ?? "ftp"}&path=${encodeURIComponent(f.path)}`} download>
                  <b>{f.name}</b>
                  <span className="meta">{f.source === "drive" ? "Drive" : "FTP"}{f.dir.includes("/") ? ` · ${f.dir.split("/").slice(1).join(" / ")}` : ""}</span>
                </a>
                <button type="button" className={`dcsend ${dc[f.path] ?? ""}`} disabled={dc[f.path] === "sending"} onClick={() => toDiscord(f)} title={dcText(dc[f.path])} aria-label={`${t.dc}: ${f.name}`}>{dcText(dc[f.path])}</button>
                <span className="meta">{size(f.size)}</span>
                <span className="meta">{day(f.date)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
