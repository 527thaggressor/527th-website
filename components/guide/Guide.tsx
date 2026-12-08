"use client";
// In-site guide of the Operations section (Tommy 8/12/2026). One floating window per page:
// draggable by its bar, resizable from the corner, pin (pinned = stays open while you work
// below; unpinned = closes on a click outside), minimise, close, a tab per section, arrows
// to the previous/next section. Position, size, pin and highlight are kept in the browser,
// but the window is always put back inside the screen. Phones: a panel from the bottom.
// "Highlight": a yellow border that breathes slowly (1 s up, 1 s down) around the part of
// the page marked data-guide="<topic>/<section>": an overlay, never touching the page.
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { GUIDE, topicOf, type GuideTopic } from "@/lib/guide/ops-guide";
import type { Lang } from "@/lib/i18n";

const TX = {
  it: { guide: "GUIDA", pin: "Fissa: resta aperta mentre compili", unpin: "Non fissare", min: "Riduci", max: "Espandi", close: "Chiudi", hl: "Evidenzia nel modulo la sezione che leggi", none: "Questa parte ora non è nella pagina.", step: "Guida a questo passo", page: "Guida" },
  en: { guide: "GUIDE", pin: "Pin: stays open while you fill in", unpin: "Unpin", min: "Minimise", max: "Expand", close: "Close", hl: "Highlight in the form the section you're reading", none: "This part isn't on the page right now.", step: "Guide to this step", page: "Guide" },
};
type Open = { topic: string; section?: string };
const EV = "guide:open", FOLLOW = "guide:follow";

/** Opens the guide on a topic (and section). */
let followed = "";
/** topic "wiz-current": the wizard step on screen (the general button above Crea evento). */
export function openGuide(topic: string, section?: string) {
  if (topic === "wiz-current") topic = followed || "wiz-event";
  window.dispatchEvent(new CustomEvent<Open>(EV, { detail: { topic, section } }));
}
/** The wizard calls this on every step: an open guide on another wizard step moves along. */
export function followGuide(topic: string) {
  followed = topic;
  window.dispatchEvent(new CustomEvent<Open>(FOLLOW, { detail: { topic } }));
}

export function GuideButton({ topic, section, lang, label, big }: { topic: string; section?: string; lang: Lang; label?: string; big?: boolean }) {
  return (
    <button type="button" className={big ? "btn s o gbtn" : "ghelp"} data-guide-open onClick={(e) => { e.preventDefault(); e.stopPropagation(); openGuide(topic, section); }}>
      <span className="gq" aria-hidden>?</span> {label ?? TX[lang].page}
    </button>
  );
}

/** **bold**, `code`, [links](https://…), "- " bullets, "1. " numbered steps, paragraphs split by a blank line. */
function md(src: string): ReactNode {
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:[^)\s]+\))/).map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**")) return <b key={i}>{p.slice(2, -2)}</b>;
    if (p.startsWith("`") && p.endsWith("`")) return <code key={i}>{p.slice(1, -1)}</code>;
    const a = /^\[([^\]]+)\]\((https?:[^)\s]+)\)$/.exec(p);
    return a ? <a key={i} href={a[2]} target="_blank" rel="noopener noreferrer">{a[1]} ↗</a> : <Fragment key={i}>{p}</Fragment>;
  });
  return src.split(/\n\s*\n/).map((block, i) => {
    const lines = block.split("\n");
    const out: ReactNode[] = [];
    let list: string[] = [];
    let ol: ReactNode[][] = [];
    const flush = () => { if (list.length) { const ul = <ul key={`u${out.length}`}>{list.map((l, j) => <li key={j}>{inline(l)}</li>)}</ul>; if (ol.length) ol[ol.length - 1].push(ul); else out.push(ul); } list = []; };
    const flushOl = () => { flush(); if (ol.length) out.push(<ol key={`o${out.length}`}>{ol.map((x, j) => <li key={j}>{x}</li>)}</ol>); ol = []; };
    for (const l of lines) {
      const n = /^\d+\. (.*)$/.exec(l);
      if (l.startsWith("- ")) list.push(l.slice(2));
      else if (n) { flush(); ol.push([<Fragment key="t">{inline(n[1])}</Fragment>]); }
      else { flushOl(); if (l.trim()) out.push(<p key={`p${out.length}`}>{inline(l)}</p>); }
    }
    flushOl();
    flush();
    return <Fragment key={i}>{out}</Fragment>;
  });
}

type Box = { x: number; y: number; w: number; h: number; cut?: boolean };
type Saved = Box & { pin: boolean; hl: boolean };
const KEY = "527-guide";
const MOBILE = 700;
const AUTO = -99999;   // no position yet: top right
const load = (): Saved => {
  const d = { x: AUTO, y: 110, w: 460, h: 620, pin: false, hl: true };
  try { return { ...d, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return d; }
};
/** Always inside the browser window (Tommy 8/12). */
function clamp(b: Box): Box {
  const W = window.innerWidth, H = window.innerHeight;
  const w = Math.min(Math.max(320, b.w), W - 16), h = Math.min(Math.max(240, b.h), H - 16);
  const x = b.x === AUTO ? W - w - 24 : b.x;
  return { w, h, x: Math.min(Math.max(8, x), W - w - 8), y: Math.min(Math.max(8, b.y), H - h - 8) };
}

/** The visible elements carrying the mark, in runs of adjacent siblings: one yellow box per run
 *  (for example one per coalition column), so a box never spans over other parts of the page. */
function marked(key: string): Element[][] {
  // A window open over the page (for example the debrief): only what is inside it.
  const modal = [...document.querySelectorAll(".opmodal")].pop();
  const all = [...(modal ?? document).querySelectorAll(`[data-guide="${key}"]`)].filter((e) => (e as HTMLElement).getClientRects().length > 0);
  const runs: Element[][] = [];
  for (const e of all) {
    const last = runs[runs.length - 1];
    let prev = e.previousElementSibling;
    while (prev && (prev as HTMLElement).getClientRects().length === 0) prev = prev.previousElementSibling;
    if (last && prev === last[last.length - 1]) last.push(e); else runs.push([e]);
  }
  return runs.slice(0, 8);
}

const PinIcon = ({ on }: { on: boolean }) => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="M9 3h6l-1 6 4 4H6l4-4z" /><path d="M12 13v8" strokeLinecap="round" /></svg>
);

export function GuideHost({ lang }: { lang: Lang }) {
  const L = TX[lang];
  const [open, setOpen] = useState<GuideTopic | null>(null);
  const [sec, setSec] = useState(0);
  const [mini, setMini] = useState(false);
  const [st, setSt] = useState<Saved | null>(null);
  const [mobile, setMobile] = useState(false);
  const [hlBox, setHlBox] = useState<Box[] | null | "none">(null);
  const win = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => { setSt((s) => s ?? load()); const m = () => setMobile(window.innerWidth <= MOBILE); m(); window.addEventListener("resize", m); return () => window.removeEventListener("resize", m); }, []);
  const save = useCallback((p: Partial<Saved>) => setSt((s) => { const n = { ...(s ?? load()), ...p }; try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* private mode */ } return n; }), []);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const d = (e as CustomEvent<Open>).detail;
      const t = topicOf(d.topic);
      if (!t) return;
      setOpen(t); setMini(false);
      setSec(Math.max(0, d.section ? t.sections.findIndex((s) => s.id === d.section) : 0));
    };
    const onFollow = (e: Event) => {
      const t = topicOf((e as CustomEvent<Open>).detail.topic);
      setOpen((o) => (o && t && o.id !== t.id && o.id.startsWith("wiz-") ? (setSec(0), t) : o));
    };
    window.addEventListener(EV, onOpen); window.addEventListener(FOLLOW, onFollow);
    return () => { window.removeEventListener(EV, onOpen); window.removeEventListener(FOLLOW, onFollow); };
  }, []);

  // Back inside the screen when the browser window shrinks.
  useEffect(() => {
    if (!open) return;
    const fit = () => setSt((s) => (s ? { ...s, ...clamp(s) } : s));
    fit(); window.addEventListener("resize", fit); return () => window.removeEventListener("resize", fit);
  }, [open]);

  // Not pinned: a click outside closes it (a click on a guide button only changes the topic).
  useEffect(() => {
    if (!open || st?.pin) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Element;
      if (win.current?.contains(t) || t.closest?.("[data-guide-open]")) return;
      setOpen(null);
    };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [open, st?.pin]);

  useEffect(() => { body.current?.scrollTo(0, 0); }, [open, sec]);

  // Highlight: follow the marked part while the page scrolls or changes.
  const section = open?.sections[sec];
  const key = open && section ? `${open.id}/${section.id}` : "";
  const hlOn = !!open && !!st?.hl && !mini;
  useEffect(() => {
    if (!hlOn || !key) { setHlBox(null); return; }
    let raf = 0, last = "";
    const tick = () => {
      const runs = marked(key);
      if (!runs.length) { if (last !== "none") { last = "none"; setHlBox("none"); } }
      else {
        // Just around the marked part (7 px), so it stays inside its section like a small panel.
        // Cut under the site bar and the debrief ribbon stuck at the top: it passes below them, like the page.
        const top = document.querySelector(".opmodal") ? 0 : [...document.querySelectorAll("header.site, .debbar")].reduce((t, e) => { const q = e.getBoundingClientRect(); return q.top <= t + 2 && q.bottom > t ? q.bottom : t; }, 0);
        const boxes = runs.map((els) => {
          const r = els.map((e) => e.getBoundingClientRect());
          let y = Math.min(...r.map((q) => q.top)) - 6;
          const x = Math.min(...r.map((q) => q.left)) - 7, bottom = Math.max(...r.map((q) => q.bottom)) + 6;
          const cut = y < top; if (cut) y = top;
          return { x, y, w: Math.max(...r.map((q) => q.right)) + 7 - x, h: bottom - y, cut };
        }).filter((q) => q.h > 4);
        const s = boxes.map((b) => `${b.x | 0},${b.y | 0},${b.w | 0},${b.h | 0}`).join(";");
        if (s !== last) { last = s; setHlBox(boxes); }
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [hlOn, key]);
  // Bring the highlighted part into view when the section changes.
  useEffect(() => {
    if (!hlOn || !key) return;
    const el = marked(key)[0]?.[0] as HTMLElement | undefined;
    if (!el) return;
    const r = el.getBoundingClientRect();
    // Phone: the panel covers the bottom, so the part goes just under the top bar.
    if (window.innerWidth <= MOBILE) { if (r.top < 70 || r.top > window.innerHeight * 0.3) window.scrollTo({ top: r.top + window.scrollY - 80, behavior: "smooth" }); }
    else if (r.bottom < 60 || r.top > window.innerHeight - 60) el.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [hlOn, key]);

  const drag = (kind: "move" | "size") => (e: React.PointerEvent) => {
    if (mobile || !st || (e.target as Element).closest("button")) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY, b0 = clamp(st);
    const mv = (ev: PointerEvent) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      setSt((s) => (s ? { ...s, ...clamp(kind === "move" ? { ...b0, x: b0.x + dx, y: b0.y + dy } : { ...b0, w: b0.w + dx, h: b0.h + dy }) } : s));
    };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); setSt((s) => { if (s) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* */ } return s; }); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };

  if (!open || !st || !section) return null;
  const b = clamp(st);
  const all = GUIDE.filter((t) => t.id.startsWith("wiz-") === open.id.startsWith("wiz-") && t.id !== "wiz-meeting");
  // Arrows: through the sections, then to the next/previous wizard step.
  const ti = all.findIndex((t) => t.id === open.id);
  const prev = sec > 0 ? { t: open, s: sec - 1 } : open.id.startsWith("wiz-") && ti > 0 ? { t: all[ti - 1], s: all[ti - 1].sections.length - 1 } : null;
  const next = sec < open.sections.length - 1 ? { t: open, s: sec + 1 } : open.id.startsWith("wiz-") && ti >= 0 && ti < all.length - 1 ? { t: all[ti + 1], s: 0 } : null;
  const go = (x: { t: GuideTopic; s: number }) => { setOpen(x.t); setSec(x.s); };
  const name = (x: { t: GuideTopic; s: number }) => (x.t === open ? x.t.sections[x.s].title[lang] : x.t.title[lang]);
  const style = mobile ? undefined : { left: b.x, top: b.y, width: b.w, height: mini ? undefined : b.h };

  return (
    <>
      {hlBox && hlBox !== "none" && hlBox.map((h, i) => <div key={i} className={h.cut ? "ghi cut" : "ghi"} aria-hidden style={{ left: h.x, top: h.y, width: h.w, height: h.h }} />)}
      <div ref={win} className={`gwin${mobile ? " mob" : ""}${mini ? " mini" : ""}`} style={style} role="dialog" aria-label={`${L.guide} · ${open.title[lang]}`}>
        <div className="bar" onPointerDown={drag("move")}>
          {!mobile && <span className="grip" aria-hidden>⋮⋮</span>}
          <span className="tt"><small>{L.guide}</small>{open.title[lang]}</span>
          {!mobile && <button type="button" className={`ib${st.pin ? " on" : ""}`} title={st.pin ? L.unpin : L.pin} aria-pressed={st.pin} onClick={() => save({ pin: !st.pin })}><PinIcon on={st.pin} /></button>}
          <button type="button" className="ib" title={mini ? L.max : L.min} onClick={() => setMini(!mini)}>{mini ? "▢" : "–"}</button>
          <button type="button" className="ib" title={L.close} aria-label={L.close} onClick={() => setOpen(null)}>×</button>
        </div>
        {!mini && <>
          {open.sections.length > 1 && <div className="tabs" role="tablist">{open.sections.map((s, i) => <button type="button" role="tab" key={s.id} aria-selected={i === sec} className={i === sec ? "on" : ""} onClick={() => setSec(i)}>{s.title[lang]}</button>)}</div>}
          <label className="hl"><input type="checkbox" checked={st.hl} onChange={(e) => save({ hl: e.target.checked })} /> {L.hl}{st.hl && hlBox === "none" && <em> · {L.none}</em>}</label>
          <div className="body" ref={body}>
            <h4>{section.title[lang]}</h4>
            {md(section.body[lang])}
            {section.img && <figure><a href={`/guida/${section.img}.webp`} target="_blank" rel="noopener noreferrer"><img src={`/guida/${section.img}.webp`} alt={section.cap?.[lang] ?? section.title[lang]} loading="lazy" /></a>{section.cap && <figcaption>{section.cap[lang]}</figcaption>}</figure>}
          </div>
          <div className="nav">
            {prev ? <button type="button" onClick={() => go(prev)}>← {name(prev)}</button> : <span />}
            {next ? <button type="button" onClick={() => go(next)}>{name(next)} →</button> : <span />}
          </div>
          {!mobile && <span className="rs" onPointerDown={drag("size")} aria-hidden />}
        </>}
      </div>
    </>
  );
}
