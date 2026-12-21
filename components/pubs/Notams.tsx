"use client";
// NOTAM of the Pubblicazioni (Tommy 14/12/2026, preview annuncio-pubblicazioni-v8).
// - NotamTable: columns NOTAM, Sezione, Data e ora, File, Descrizione, as on Discord. In
//   Pubblicazioni all of them (withdrawn ones struck through), 5 a page by default with a choice
//   of 5/10/20/25 kept on this device; in the Ops desk only those in force, and nothing if none.
// - ⋯ menu (Tommy 21/12/2026, revisione del sito n. 11): who manages Pubblicazioni corrects,
//   withdraws (TEMPO in force) or announces again a NOTAM right from the table, here and in the Ops desk.
// - NotamPreview: the Discord message as it will look, while the upload form is filled in.
import Link from "next/link";
import { Fragment, useCallback, useEffect, useState } from "react";
import { Classified } from "./Classified";
import { NotamEdit } from "./NotamEdit";
import { byName, dtg, heading, notamText, titleOf, type Notam } from "@/lib/notam-text";

export type NotamItem = { ref: string; sec: string; at: string; temp: boolean; must: boolean; tag?: "none" | "agg" | "cad"; notes: string; by: string; cancelled: string | null; unread: boolean;
  files: { id: string; name: string; kind: "pub" | "file" | "rev"; rev: string; changes: string; key: string | null; sid: string | null; classified?: boolean; ext?: string }[] };

const NX = {
  it: { title: "NOTAM", no: "NOTAM", sec: "Sezione", when: "Data e ora", file: "File", desc: "Descrizione", open: "Apri", tempo: "TEMPO", must: "LETTURA OBBLIGATORIA", unread: "DA LEGGERE", files: "{n} file", rev: "rev", cancelled: "Annullato da {r}",
    show: "Mostra", of: "{a}–{b} di {n}", none: "Nessun NOTAM.", all: "Tutti i NOTAM in Pubblicazioni", prev: "Pagina precedente", next: "Pagina successiva", newRev: "nuova revisione",
    fprev: "File precedente", fnext: "File successivo", newTab: "Nuova scheda", download: "Scarica", close: "Chiudi",
    menu: "Azioni sul NOTAM {r}", edit: "Modifica NOTAM", withdraw: "Ritira", withdrawOff: "Ritira (solo i TEMPO in vigore)", again: "Annuncia di nuovo su Discord", back: "Indietro", wTitle: "Ritirare il NOTAM {r}?",
    wText: "Su Discord il NOTAM viene barrato e sotto compare il NOTAMC. L'operazione non si può annullare.", wYes: "Sì, ritira il NOTAM", wFail: "Ritiro non riuscito: riprova." },
  en: { title: "NOTAM", no: "NOTAM", sec: "Section", when: "Date and time", file: "File", desc: "Description", open: "Open", tempo: "TEMPO", must: "MANDATORY READING", unread: "TO READ", files: "{n} files", rev: "rev", cancelled: "Withdrawn by {r}",
    show: "Show", of: "{a}–{b} of {n}", none: "No NOTAM.", all: "All the NOTAM in Publications", prev: "Previous page", next: "Next page", newRev: "new revision",
    fprev: "Previous file", fnext: "Next file", newTab: "New tab", download: "Download", close: "Close",
    menu: "Actions on NOTAM {r}", edit: "Edit NOTAM", withdraw: "Withdraw", withdrawOff: "Withdraw (TEMPO in force only)", again: "Announce again on Discord", back: "Back", wTitle: "Withdraw NOTAM {r}?",
    wText: "On Discord the NOTAM is struck through and the NOTAMC appears under it. This cannot be undone.", wYes: "Yes, withdraw it", wFail: "Withdrawal failed: try again." },
};
const PER = "527th.notam.per";
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));

export function useNotams(live: boolean, n = 0): NotamItem[] | null | "err" {
  const [d, setD] = useState<NotamItem[] | null | "err">(null);
  useEffect(() => {
    fetch(`/api/zone/pubs?notams=1${live ? "&live=1" : ""}`, { cache: "no-store" })
      .then(async (r) => setD(r.ok ? ((await r.json()) as { notams: NotamItem[] }).notams : "err")).catch(() => setD("err"));
  }, [live, n]);
  return d;
}

/** Where a file of a NOTAM opens: the changed paragraph of a manual (highlight on), else the file. */
export function fileHref(f: NotamItem["files"][number], lang: string) {
  const base = `/${lang}/zona/pubblicazioni`;
  if (f.key) return `${base}/${f.key}${f.sid ? `/${f.sid}` : ""}?hl=1`;
  return `${base}?apri=${encodeURIComponent(f.id)}`;
}
/** Where a NOTAM opens: its only file, or (more files, v10) Pubblicazioni with the section open, the
 *  files marked and the first one in the viewer. */
export function notamHref(x: NotamItem, lang: string) {
  if (x.files.length === 1) return fileHref(x.files[0], lang);
  return `/${lang}/zona/pubblicazioni?notam=${encodeURIComponent(x.ref)}`;
}

type NFile = NotamItem["files"][number];
type NL = (typeof NX)["it"];
const driveUrl = (id: string, inline = false) => `/api/zone/files/download?src=drive&path=${encodeURIComponent(id)}${inline ? "&inline=1" : ""}`;
/** Files that open in the popup (Tommy 21/12/2026): all but the manuals split into paragraphs,
 *  which open on their changed paragraph. */
const inPopup = (f: NFile) => !f.key;

/** Apri (Tommy 21/12/2026: it took ages). The file opens here in a popup, straight from Google,
 *  instead of reloading Pubblicazioni and reading the whole Drive first. The NOTAM keeps the name
 *  without extension, so the picture is tried first and Google's viewer is used if it isn't one. */
function NotamViewer({ list, at, L, onClose }: { list: NFile[]; at: number; L: NL; onClose: () => void }) {
  const [i, setI] = useState(at);
  const f = list[i];
  // A picture by its extension; NOTAM sent before 21/12 have none: the picture is tried, then Google's viewer.
  const pic = (y?: NFile) => (y?.ext ? /^(png|jpe?g|gif|webp)$/.test(y.ext) : null);
  const [frame, setFrame] = useState(pic(f) === false);
  const step = useCallback((d: number) => { const y = list[i + d]; if (y) { setI(i + d); setFrame(pic(y) === false); } }, [list, i]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); else if (e.key === "ArrowLeft") step(-1); else if (e.key === "ArrowRight") step(1); };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, [onClose, step]);
  if (!f) return null;
  const name = [f.name, f.rev && `${L.rev} ${f.rev}`].filter(Boolean).join(" ");
  return (
    <div className="opmodal" role="dialog" aria-modal aria-label={name} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="opmodal-box wide viewer">
        <div className="vh"><b>{name}{f.classified && <Classified />}</b><span className="wrow">
          {list.length > 1 && <span className="vnav"><button type="button" disabled={!i} onClick={() => step(-1)} aria-label={L.fprev}>‹</button>{i + 1}/{list.length}<button type="button" disabled={i >= list.length - 1} onClick={() => step(1)} aria-label={L.fnext}>›</button></span>}
          <a className="btn s o" href={driveUrl(f.id, true)} target="_blank" rel="noopener noreferrer">{L.newTab} ↗</a>
          <a className="btn s o" href={driveUrl(f.id)} download>{L.download}</a>
          <button type="button" className="x" onClick={onClose} aria-label={L.close}>×</button>
        </span></div>
        {frame
          ? <iframe key={`f${f.id}`} src={driveUrl(f.id, true)} title={name} />
          : /* eslint-disable-next-line @next/next/no-img-element */ <img key={`i${f.id}`} src={driveUrl(f.id, true)} alt={name} onError={() => setFrame(true)} />}
      </div>
    </div>
  );
}

export function NotamTable({ lang, live, list: given, manage: canManage }: { lang: string; live?: boolean; list?: NotamItem[]; manage?: boolean }) {
  const L = NX[lang === "en" ? "en" : "it"];
  const [n, setN] = useState(0);
  const fetched = useNotams(!!live, n);
  const list = given ?? fetched;
  // Who can manage: given by Pubblicazioni, asked to the server in the Ops desk.
  const [who, setWho] = useState<boolean>(!!canManage);
  useEffect(() => {
    if (canManage !== undefined) { setWho(canManage); return; }
    fetch("/api/zone/pubs?who=1", { cache: "no-store" }).then(async (r) => r.ok && setWho(!!((await r.json()) as { manage?: boolean }).manage)).catch(() => {});
  }, [canManage]);
  const [menu, setMenu] = useState<{ ref: string; x: number; y: number } | null>(null);
  const [act, setAct] = useState<{ kind: "edit" | "withdraw"; ref: string } | null>(null);
  const [wst, setWst] = useState<"" | "busy" | "err">("");
  useEffect(() => {
    if (!menu) return;
    const off = (e: Event) => { if (!(e.target as HTMLElement).closest?.(".ptmenu,.ntdots")) setMenu(null); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    document.addEventListener("mousedown", off); document.addEventListener("keydown", esc); window.addEventListener("scroll", off, true);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); window.removeEventListener("scroll", off, true); };
  }, [menu]);
  const withdraw = async (ref: string) => {
    setWst("busy");
    const r = await fetch("/api/zone/pubs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "notam-cancel", ref }) }).catch(() => null);
    if (!r?.ok) { setWst("err"); return; }
    setWst(""); setAct(null); setN((k) => k + 1);
  };
  const [per, setPer] = useState(5);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [view, setView] = useState<{ list: NFile[]; at: number } | null>(null);
  const flip = (ref: string) => setOpen((o) => { const n = new Set(o); if (n.has(ref)) n.delete(ref); else n.add(ref); return n; });
  useEffect(() => { try { const v = Number(localStorage.getItem(PER)); if ([5, 10, 20, 25].includes(v)) setPer(v); } catch { /* */ } }, []);
  if (list === null || list === "err") return null;
  if (live && !list.length) return null;
  const shown = live ? list : list.slice(page * per, page * per + per);
  const pages = Math.max(1, Math.ceil(list.length / per));
  // Description = the note only (v10); for one file what changes in it, if there's no note.
  const desc = (x: NotamItem) => {
    if (x.cancelled) return fill(L.cancelled, { r: x.cancelled });
    if (x.files.length > 1) return x.notes;
    return x.files[0]?.changes || x.notes || "";
  };
  const nameOf = (f: NotamItem["files"][number]) => [f.name, f.rev && `${L.rev} ${f.rev}`].filter(Boolean).join(" ");
  // Apri: in the popup when the file can be shown there, else (manuals) the page as before.
  const openLink = (href: string, list: NFile[], f?: NFile) => {
    const at = f ? list.findIndex((y) => y.id === f.id) : 0;
    if (!list.length || at < 0) return <Link href={href}>{L.open} ›</Link>;
    return <a href={href} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); setView({ list, at }); }}>{L.open} ›</a>;
  };
  const popList = (x: NotamItem) => byName(x.files).filter(inPopup);
  const openRow = (x: NotamItem) => (x.files.length === 1 && !inPopup(x.files[0]) ? <Link href={notamHref(x, lang)}>{L.open} ›</Link> : openLink(notamHref(x, lang), popList(x)));
  const go = (n: number) => setPage(Math.min(pages - 1, Math.max(0, n)));
  const nums = [...new Set([0, page - 1, page, page + 1, pages - 1])].filter((n) => n >= 0 && n < pages).sort((a, b) => a - b);
  return (
    <section className={`zcard ntm${live ? " live" : ""}`}>
      <h3>{L.title}</h3>
      {!list.length ? <p className="meta">{L.none}</p> : (
        <div className="ntwrap"><table className="nt">
          <thead><tr><th>{L.no}</th><th>{L.sec}</th><th>{L.when}</th><th>{L.file}</th><th>{L.desc}</th><th /></tr></thead>
          <tbody>{shown.map((x) => {
            const many = x.files.length > 1, on = open.has(x.ref);
            return (
              <Fragment key={x.ref}>
                <tr className={`${x.cancelled ? "x" : ""}${x.unread ? " unread" : ""}${on ? " open" : ""}`}>
                  <td className="n">{x.ref}</td>
                  <td className="a">{x.sec.toLocaleUpperCase("it-IT")}</td>
                  <td className="b">{dtg(x.at)}</td>
                  <td className="f">{many
                    ? <button type="button" className="ntmore" aria-expanded={on} onClick={() => flip(x.ref)}>{fill(L.files, { n: x.files.length })} <span className="ar">{on ? "▴" : "▾"}</span></button>
                    : nameOf(x.files[0])}{x.files.some((f) => f.classified) && <Classified />}</td>
                  <td className="d">{desc(x)}{!x.cancelled && x.temp && <span className="ntag y">{L.tempo}</span>}{!x.cancelled && x.must && <span className="ntag">{x.unread ? L.unread : L.must}</span>}</td>
                  <td className="o">{x.cancelled ? "—" : openRow(x)}{who && !x.cancelled && <button type="button" className={`ntdots${menu?.ref === x.ref ? " on" : ""}`} aria-label={fill(L.menu, { r: x.ref })} aria-expanded={menu?.ref === x.ref}
                    onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); setMenu(menu?.ref === x.ref ? null : { ref: x.ref, x: b.right, y: b.bottom }); }}>⋯</button>}</td>
                </tr>
                {many && on && byName(x.files).map((f) => (
                  <tr key={`${x.ref}/${f.id}`} className={`nsub${x.cancelled ? " x" : ""}`}>
                    <td colSpan={3} />
                    <td className="f" colSpan={2}><span className="nsubn">{nameOf(f)}{f.kind === "rev" && <span className="meta"> · {L.newRev}</span>}{f.classified && <Classified />}</span>{f.changes && <span className="meta nsubc">{f.changes}</span>}</td>
                    <td className="o">{x.cancelled ? "" : inPopup(f) ? openLink(fileHref(f, lang), popList(x), f) : <Link href={fileHref(f, lang)}>{L.open} ›</Link>}</td>
                  </tr>
                ))}
              </Fragment>
            );
          })}</tbody>
        </table></div>
      )}
      {view && <NotamViewer list={view.list} at={view.at} L={L} onClose={() => setView(null)} />}
      {menu && (() => { const x = list.find((y) => y.ref === menu.ref); if (!x) return null; const go = (f: () => void) => () => { setMenu(null); f(); };
        return (
          <div className="ptmenu ntmenu" role="menu" style={{ position: "fixed", top: menu.y + 4, right: Math.max(8, window.innerWidth - menu.x) }}>
            <button type="button" role="menuitem" onClick={go(() => setAct({ kind: "edit", ref: x.ref }))}>{L.edit}</button>
            <a role="menuitem" href={`/${lang}/zona/pubblicazioni?annuncia=${encodeURIComponent(x.ref)}#gestisci`}>{L.again}</a>
            <hr />
            <button type="button" role="menuitem" className={x.temp ? "red" : ""} disabled={!x.temp} onClick={go(() => { setWst(""); setAct({ kind: "withdraw", ref: x.ref }); })}>{x.temp ? L.withdraw : L.withdrawOff}</button>
          </div>
        ); })()}
      {act?.kind === "edit" && (
        <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && setAct(null)}>
          <div className="opmodal-box wide"><NotamEdit lang={lang} nref={act.ref} onClose={() => setAct(null)} onDone={() => setN((k) => k + 1)} /></div>
        </div>
      )}
      {act?.kind === "withdraw" && (
        <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && setAct(null)}>
          <div className="opmodal-box evwarn">
            <h3>⚠ {fill(L.wTitle, { r: act.ref })}</h3>
            <p>{L.wText}</p>
            {wst === "err" && <p className="warn">{L.wFail}</p>}
            <p className="wrow"><button type="button" className="btn s o" onClick={() => setAct(null)}>{L.back}</button><button type="button" className="btn s danger" disabled={wst === "busy"} onClick={() => withdraw(act.ref)}>{wst === "busy" ? "…" : L.wYes}</button></p>
          </div>
        </div>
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
