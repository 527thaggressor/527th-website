"use client";
// «Cerca nel manuale» (Tommy 14/12/2026, preview ricerca-manuale-v1, option B): its own card at the
// top of the right column of the reader. Results grouped by part, then page (chapter name you can
// click, how many hits, a few lines with the word marked); a click opens that page with every hit
// marked and the chosen one in red; the bar over the text goes to the previous/next hit, also on
// other pages. On phones the card opens full screen from the ⌕ button next to the title.
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { BLOCK, findIn, tagFlag, type FindOpts, type Seg } from "@/lib/pubs-find";

export type FindPage = { sid: string; title: string; part: string; n: number; title_hit: boolean; hits: { k: number; pre: string; hit: string; post: string }[] };
export type FindRes = { total: number; pages: FindPage[] };
export type Scope = "all" | "part" | "chap";
export type Pick = { sid: string; k: number };

export const FX = {
  it: { title: "Cerca nel manuale", ph: "Cerca una parola o una frase…", esc: "Esc per chiudere", whole: "Parola intera", phrase: "Frase esatta", cased: "Maiuscole Aa", near: "Parole vicine",
    fmt: "Formato", fmts: { any: "qualsiasi", b: "grassetto", i: "corsivo", h: "titoli", table: "tabelle", a: "link" }, where: "Dove", scopes: { all: "tutto il manuale", part: "questa parte", chap: "questo capitolo" },
    res: "{n} risultati in {p} pagine", res1: "1 risultato", resN: "{n} risultati", none: "Niente trovato.", openAll: "Apri tutti", closeAll: "Chiudi tutti", more: "+ altri {n} in questa pagina", inTitle: "nel titolo",
    of: "{i} di {n}", prev: "Risultato precedente", next: "Risultato successivo", close: "Chiudi la ricerca", btn: "Cerca nel manuale", other: "Senza parte" },
  en: { title: "Search the manual", ph: "Search a word or a phrase…", esc: "Esc to close", whole: "Whole word", phrase: "Exact phrase", cased: "Match case Aa", near: "Near words",
    fmt: "Format", fmts: { any: "any", b: "bold", i: "italics", h: "headings", table: "tables", a: "links" }, where: "Where", scopes: { all: "whole manual", part: "this part", chap: "this chapter" },
    res: "{n} results in {p} pages", res1: "1 result", resN: "{n} results", none: "Nothing found.", openAll: "Open all", closeAll: "Close all", more: "+ {n} more on this page", inTitle: "in the title",
    of: "{i} of {n}", prev: "Previous result", next: "Next result", close: "Close the search", btn: "Search the manual", other: "No part" },
};
type Fx = (typeof FX)["it"];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));

/** Every hit in order (title first, then the text), for ‹ › and «i of n». */
export const flat = (r: FindRes | null): Pick[] => (r ? r.pages.flatMap((p) => [...(p.title_hit ? [{ sid: p.sid, k: -1 }] : []), ...Array.from({ length: p.n - (p.title_hit ? 1 : 0) }, (_, k) => ({ sid: p.sid, k }))]) : []);

/** Marks the hits in the page on screen (same reading of the text as the server); the k-th in red. */
export function markHits(root: HTMLElement, q: string, o: FindOpts, cur: number | null): HTMLElement | null {
  root.querySelectorAll("mark.fhit").forEach((m) => { const p = m.parentNode!; while (m.firstChild) p.insertBefore(m.firstChild, m); p.removeChild(m); p.normalize(); });
  if (!q.trim()) return null;
  const segs: (Seg & { n?: Text })[] = [];
  const walk = (el: Node, f: number) => {
    for (const c of Array.from(el.childNodes)) {
      if (c.nodeType === 3) { segs.push({ t: c.textContent ?? "", f, n: c as Text }); continue; }
      if (c.nodeType !== 1) continue;
      const e = c as HTMLElement, tag = e.tagName.toLowerCase();
      const block = BLOCK.has(tag), empty = ["br", "img", "hr"].includes(tag);
      if (block) segs.push({ t: " ", f: 0 });
      if (empty) continue;
      walk(e, f | tagFlag(tag));
      if (block) segs.push({ t: " ", f: 0 });
    }
  };
  walk(root, 0);
  const rs = findIn(segs, q, o);
  const pieces: { n: Text; a: number; b: number; k: number }[] = [];
  let pos = 0;
  for (const s of segs) {
    const end = pos + s.t.length;
    if (s.n) rs.forEach((r, k) => { const a = Math.max(r.s, pos), b = Math.min(r.e, end); if (a < b) pieces.push({ n: s.n!, a: a - pos, b: b - pos, k }); });
    pos = end;
  }
  let curEl: HTMLElement | null = null;
  // From the end, so the offsets of what is still to wrap stay right.
  for (const p of pieces.reverse()) {
    const r = document.createRange();
    r.setStart(p.n, p.a); r.setEnd(p.n, p.b);
    const m = document.createElement("mark");
    m.className = `fhit${p.k === cur ? " cur" : ""}`;
    m.dataset.k = String(p.k);
    try { r.surroundContents(m); if (p.k === cur) curEl = m; } catch { /* */ }
  }
  return curEl;
}

export function FindCard({ lang, q, setQ, o, setO, scope, setScope, res, sel, onPick, show, setShow }: {
  lang: string; q: string; setQ: (s: string) => void; o: FindOpts; setO: (o: FindOpts) => void; scope: Scope; setScope: (s: Scope) => void;
  res: FindRes | null | "wait"; sel: Pick | null; onPick: (p: Pick) => void; show: boolean; setShow: (b: boolean) => void;
}) {
  const L: Fx = FX[lang === "en" ? "en" : "it"];
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [more, setMore] = useState<Set<string>>(new Set());
  useEffect(() => { setClosed(new Set()); setMore(new Set()); }, [res]);
  const groups = useMemo(() => {
    const g: { part: string; pages: FindPage[] }[] = [];
    if (res && res !== "wait") for (const p of res.pages) { const last = g[g.length - 1]; if (last && last.part === p.part) last.pages.push(p); else g.push({ part: p.part, pages: [p] }); }
    return g;
  }, [res]);
  const flip = (set: Set<string>, k: string, to: (s: Set<string>) => void) => { const n = new Set(set); if (n.has(k)) n.delete(k); else n.add(k); to(n); };
  const chip = (on: boolean, label: string, click: () => void) => <button type="button" className={`ch${on ? " on" : ""}`} aria-pressed={on} onClick={click}>{label}</button>;
  const r = res && res !== "wait" ? res : null;
  const card = (
    <div className={`zcard pfind${show ? " show" : ""}`} onKeyDown={(e) => { if (e.key === "Escape") { setQ(""); setShow(false); } }}>
      <h4><span>{L.title}</span>{q && <span className="pfesc">{L.esc}</span>}{show && <button type="button" className="x" onClick={() => setShow(false)} aria-label={L.close}>×</button>}</h4>
      <div className="pfin"><span aria-hidden>⌕</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={L.ph} aria-label={L.title} />{q && <button type="button" className="x" onClick={() => setQ("")} aria-label={L.close}>✕</button>}</div>
      <div className="pfopts">
        {chip(o.whole, L.whole, () => setO({ ...o, whole: !o.whole }))}
        {chip(o.mode === "phrase", L.phrase, () => setO({ ...o, mode: o.mode === "phrase" ? "all" : "phrase" }))}
        {chip(o.cased, L.cased, () => setO({ ...o, cased: !o.cased }))}
        {chip(o.mode === "near", L.near, () => setO({ ...o, mode: o.mode === "near" ? "all" : "near" }))}
      </div>
      <div className="pfopts">
        <label className="ch sel">{L.fmt}: <select value={o.fmt} onChange={(e) => setO({ ...o, fmt: e.target.value as FindOpts["fmt"] })}>{(Object.keys(L.fmts) as (keyof Fx["fmts"])[]).map((k) => <option key={k} value={k}>{L.fmts[k]}</option>)}</select></label>
        <label className="ch sel">{L.where}: <select value={scope} onChange={(e) => setScope(e.target.value as Scope)}>{(Object.keys(L.scopes) as Scope[]).map((k) => <option key={k} value={k}>{L.scopes[k]}</option>)}</select></label>
      </div>
      {res === "wait" && <p className="meta">…</p>}
      {r && (!r.total ? <p className="meta">{L.none}</p> : <>
        <div className="pftot"><span>{r.total === 1 ? L.res1 : fill(L.res, { n: r.total, p: r.pages.length })}</span>
          {r.pages.length > 1 && <span><button type="button" onClick={() => setClosed(new Set())}>{L.openAll}</button> · <button type="button" onClick={() => setClosed(new Set(r.pages.map((p) => p.sid)))}>{L.closeAll}</button></span>}</div>
        <div className="pfres">{groups.map((g, gi) => (
          <div key={`${g.part}-${gi}`}>
            {g.part && <p className="pfpart">{g.part}</p>}
            {g.pages.map((p) => {
              const open = !closed.has(p.sid);
              const list = more.has(p.sid) ? p.hits : p.hits.slice(0, 3);
              const left = p.n - (p.title_hit ? 1 : 0) - list.length;
              return (
                <div key={p.sid} className="pfg">
                  <div className="pfgh">
                    <button type="button" className="ar" aria-expanded={open} onClick={() => flip(closed, p.sid, setClosed)}>{open ? "▾" : "▸"}</button>
                    <button type="button" className="pfname" onClick={() => onPick({ sid: p.sid, k: p.title_hit ? -1 : 0 })}>{p.title}</button>
                    <span className="fold-n">{p.n}</span>
                  </div>
                  {open && <>
                    {p.title_hit && <button type="button" className={`pfhit t${sel?.sid === p.sid && sel.k === -1 ? " cur" : ""}`} onClick={() => onPick({ sid: p.sid, k: -1 })}>{L.inTitle}</button>}
                    {list.map((h) => (
                      <button type="button" key={h.k} className={`pfhit${sel?.sid === p.sid && sel.k === h.k ? " cur" : ""}`} onClick={() => onPick({ sid: p.sid, k: h.k })}>
                        {h.pre}<mark>{h.hit}</mark>{h.post}
                      </button>
                    ))}
                    {left > 0 && (more.has(p.sid) ? <span className="pfmore meta">{fill(L.more, { n: left })}</span>
                      : <button type="button" className="pfmore" onClick={() => flip(more, p.sid, setMore)}>{fill(L.more, { n: left })}</button>)}
                  </>}
                </div>
              );
            })}
          </div>
        ))}</div>
      </>)}
    </div>
  );
  // On phones the card opens full screen: out of the page (a parent may hold fixed boxes in place).
  return show && typeof document !== "undefined" ? <>{createPortal(<div className="pfind-ov">{card}</div>, document.body)}</> : card;
}

/** The bar over the text while searching: «⌕ word · 3 of 22 ‹ › ✕». */
export function FindBar({ lang, q, i, n, onStep, onClose }: { lang: string; q: string; i: number; n: number; onStep: (d: number) => void; onClose: () => void }) {
  const L: Fx = FX[lang === "en" ? "en" : "it"];
  return (
    <div className="pfbar">
      <span>⌕ <b>{q}</b> · {i >= 0 ? fill(L.of, { i: i + 1, n }) : n === 1 ? L.res1 : n ? fill(L.resN, { n }) : L.none}</span>
      <span className="pfnav">
        <button type="button" disabled={!n} onClick={() => onStep(-1)} aria-label={L.prev}>‹</button>
        <button type="button" disabled={!n} onClick={() => onStep(1)} aria-label={L.next}>›</button>
        <button type="button" className="x" onClick={onClose} aria-label={L.close}>✕</button>
      </span>
    </div>
  );
}
