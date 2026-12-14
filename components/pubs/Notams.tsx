"use client";
// NOTAM of the Pubblicazioni (Tommy 14/12/2026, preview annuncio-pubblicazioni-v8).
// - NotamTable: columns NOTAM, Sezione, Data e ora, File, Descrizione, as on Discord. In
//   Pubblicazioni all of them (withdrawn ones struck through), 5 a page by default with a choice
//   of 5/10/20/25 kept on this device; in the Ops desk only those in force, and nothing if none.
// - NotamPreview: the Discord message as it will look, while the upload form is filled in.
import Link from "next/link";
import { useEffect, useState } from "react";
import { Classified } from "./Classified";
import { dtg, heading, notamText, titleOf, type Notam } from "@/lib/notam-text";

export type NotamItem = { ref: string; sec: string; at: string; temp: boolean; must: boolean; notes: string; by: string; cancelled: string | null; unread: boolean;
  files: { id: string; name: string; kind: "pub" | "file" | "rev"; rev: string; changes: string; key: string | null; sid: string | null; classified?: boolean }[] };

const NX = {
  it: { title: "NOTAM", no: "NOTAM", sec: "Sezione", when: "Data e ora", file: "File", desc: "Descrizione", open: "Apri", tempo: "TEMPO", must: "LETTURA OBBLIGATORIA", unread: "DA LEGGERE", files: "{n} file", rev: "rev", cancelled: "Annullato da {r}",
    show: "Mostra", of: "{a}–{b} di {n}", none: "Nessun NOTAM.", all: "Tutti i NOTAM in Pubblicazioni", prev: "Pagina precedente", next: "Pagina successiva", newRev: "nuova revisione" },
  en: { title: "NOTAM", no: "NOTAM", sec: "Section", when: "Date and time", file: "File", desc: "Description", open: "Open", tempo: "TEMPO", must: "MANDATORY READING", unread: "TO READ", files: "{n} files", rev: "rev", cancelled: "Withdrawn by {r}",
    show: "Show", of: "{a}–{b} of {n}", none: "No NOTAM.", all: "All the NOTAM in Publications", prev: "Previous page", next: "Next page", newRev: "new revision" },
};
const PER = "527th.notam.per";
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));

export function useNotams(live: boolean): NotamItem[] | null | "err" {
  const [d, setD] = useState<NotamItem[] | null | "err">(null);
  useEffect(() => {
    fetch(`/api/zone/pubs?notams=1${live ? "&live=1" : ""}`, { cache: "no-store" })
      .then(async (r) => setD(r.ok ? ((await r.json()) as { notams: NotamItem[] }).notams : "err")).catch(() => setD("err"));
  }, [live]);
  return d;
}

/** Where a NOTAM opens: the changed paragraph of a manual (highlight on), the file, or Pubblicazioni. */
export function notamHref(x: NotamItem, lang: string) {
  const base = `/${lang}/zona/pubblicazioni`;
  const f = x.files.length === 1 ? x.files[0] : null;
  if (f?.key) return `${base}/${f.key}${f.sid ? `/${f.sid}` : ""}?hl=1`;
  if (f) return `${base}?apri=${encodeURIComponent(f.id)}`;
  return base;
}

export function NotamTable({ lang, live, list: given }: { lang: string; live?: boolean; list?: NotamItem[] }) {
  const L = NX[lang === "en" ? "en" : "it"];
  const fetched = useNotams(!!live);
  const list = given ?? fetched;
  const [per, setPer] = useState(5);
  const [page, setPage] = useState(0);
  useEffect(() => { try { const v = Number(localStorage.getItem(PER)); if ([5, 10, 20, 25].includes(v)) setPer(v); } catch { /* */ } }, []);
  if (list === null || list === "err") return null;
  if (live && !list.length) return null;
  const shown = live ? list : list.slice(page * per, page * per + per);
  const pages = Math.max(1, Math.ceil(list.length / per));
  const desc = (x: NotamItem) => {
    if (x.cancelled) return fill(L.cancelled, { r: x.cancelled });
    if (x.files.length > 1) return [x.files.map((f) => `${f.name}${f.kind === "rev" ? ` (${L.rev})` : ""}`).join(", "), x.notes].filter(Boolean).join(" · ");
    return x.files[0]?.changes || x.notes || "";
  };
  const fileName = (x: NotamItem) => (x.files.length === 1 ? [x.files[0].name, x.files[0].rev && `${L.rev} ${x.files[0].rev}`].filter(Boolean).join(" ") : fill(L.files, { n: x.files.length }));
  const go = (n: number) => setPage(Math.min(pages - 1, Math.max(0, n)));
  const nums = [...new Set([0, page - 1, page, page + 1, pages - 1])].filter((n) => n >= 0 && n < pages).sort((a, b) => a - b);
  return (
    <section className={`zcard ntm${live ? " live" : ""}`}>
      <h3>{L.title}</h3>
      {!list.length ? <p className="meta">{L.none}</p> : (
        <div className="ntwrap"><table className="nt">
          <thead><tr><th>{L.no}</th><th>{L.sec}</th><th>{L.when}</th><th>{L.file}</th><th>{L.desc}</th><th /></tr></thead>
          <tbody>{shown.map((x) => (
            <tr key={x.ref} className={`${x.cancelled ? "x" : ""}${x.unread ? " unread" : ""}`}>
              <td className="n">{x.ref}</td>
              <td className="a">{x.sec.toLocaleUpperCase("it-IT")}</td>
              <td className="b">{dtg(x.at)}</td>
              <td className="f">{fileName(x)}{x.files.some((f) => f.classified) && <Classified />}</td>
              <td className="d">{desc(x)}{!x.cancelled && x.temp && <span className="ntag y">{L.tempo}</span>}{!x.cancelled && x.must && <span className="ntag">{x.unread ? L.unread : L.must}</span>}</td>
              <td className="o">{x.cancelled ? "—" : <Link href={notamHref(x, lang)}>{L.open} ›</Link>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {live && <p><Link className="zlink" href={`/${lang}/zona/pubblicazioni`}>{L.all} →</Link></p>}
      {!live && list.length > 5 && (
        <div className="ntpg">
          <span className="meta">{L.show} <span className="ntseg">{[5, 10, 20, 25].map((n) => <button key={n} type="button" className={n === per ? "on" : ""} onClick={() => { setPer(n); setPage(0); try { localStorage.setItem(PER, String(n)); } catch { /* */ } }}>{n}</button>)}</span></span>
          <span className="meta">{fill(L.of, { a: page * per + 1, b: Math.min(list.length, page * per + per), n: list.length })}</span>
          <span className="ntp">
            <button type="button" disabled={!page} onClick={() => go(page - 1)} aria-label={L.prev}>‹</button>
            {nums.map((n, i) => <span key={n}>{i > 0 && n - nums[i - 1] > 1 && <i>…</i>}<button type="button" className={n === page ? "on" : ""} onClick={() => go(n)}>{n + 1}</button></span>)}
            <button type="button" disabled={page >= pages - 1} onClick={() => go(page + 1)} aria-label={L.next}>›</button>
          </span>
        </div>
      )}
    </section>
  );
}

/** The Discord message as it will be sent (same text as lib/notam-text.ts builds on the server). */
export function NotamPreview({ x, tag, channel }: { x: Notam; tag: "none" | "agg" | "cad"; channel?: string }) {
  return (
    <div className="ndc" aria-label="Anteprima del NOTAM">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="nav" src="/img/embed-527th.png" alt="" />
      <div>
        <div className="nwho"><b>527th Website Bot</b><span className="napp">APP</span>{channel && <span className="meta">#{channel}</span>}</div>
        {tag !== "none" && <div className="npre"><span>@Aggressor</span>{tag === "cad" && <span>@Cadetti</span>}</div>}
        <div className="nemb">
          <div className="nau">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/img/embed-527th.png" alt="" />NOTAM {x.n ? `527/${String(x.n).padStart(4, "0")}/${String(x.y).padStart(2, "0")}` : "527/····/··"} · {heading(x.files)}</div>
          <div className="nti">{titleOf(x)}</div>
          <pre className="ncode">{notamText(x)}</pre>
          <div className="nft">527th Aggressor Squadron · emesso da {x.by}</div>
        </div>
        <span className="nbt">Apri in Pubblicazioni ↗</span>
      </div>
    </div>
  );
}
