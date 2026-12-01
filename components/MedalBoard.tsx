"use client";
import Image from "next/image";
import { savePng } from "@/lib/save-png";
import { useEffect, useRef, useState } from "react";
import type { Medal } from "@/lib/data";
import { rackRows } from "@/lib/rack";
import { drapeSpan } from "@/lib/drape";
import { boxCols } from "@/lib/patches";

// Scales the full medal so its ribbon drape is exactly as wide as the ribbon
// bar and sits on it, whatever margins the image has around the drape.
function fitDrape(img: HTMLImageElement) {
  // Measure on a plain copy: with srcset the element's natural size is
  // density-corrected and would skew the canvas coordinates.
  const probe = new window.Image();
  probe.onload = () => {
    try {
      const w = probe.naturalWidth, h = probe.naturalHeight;
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx || !w) return;
      ctx.drawImage(probe, 0, 0);
      const px = ctx.getImageData(0, 0, w, h).data;
      // First row with something opaque: the drape's top edge.
      let top = 0;
      rows: for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 128) { top = y; break rows; }
      const y = Math.min(h - 1, top + Math.round(h * 0.02));
      const d = drapeSpan((x) => px[(y * w + x) * 4 + 3], w);
      img.style.width = `${100 / d.width}%`;
      img.style.marginLeft = `${(-100 * d.left) / d.width}%`;
      // Pull the picture up so the top of every drape sits on the same line.
      img.style.marginTop = `${(-100 * top) / (w * d.width)}%`;
      img.style.maxWidth = "none";
    } catch { /* keep the plain layout */ }
  };
  probe.src = img.currentSrc || img.src;
}

type Item = { medal: Medal; frame?: string; date: string; by: string; description: string };

export type BoxPatch = { src: string; name: string; text: string };
export type Box = { slug: string; download: string; callsign: string; modex: string; cadet: boolean; pairs: [BoxPatch, BoxPatch][] };

function Patch({ p }: { p: BoxPatch }) {
  const [on, setOn] = useState(false);
  return (
    <figure className={on ? "sb-patch on" : "sb-patch"} tabIndex={0} onClick={() => setOn(!on)} onBlur={() => setOn(false)}>
      <Image unoptimized src={p.src} alt="" width={240} height={300} />
      <figcaption><b>{p.name}</b><span>{p.text}</span></figcaption>
    </figure>
  );
}

// Width the shadow box is drawn at (its desktop size); smaller screens scale it down.
const SB_WIDTH = 1240;

// "Vetrina": a career shadow box. Gold name plate on top, wings and ribbon rack
// side by side, full medals below, patches in pairs on the two sides.
function ShadowBox({ items, box, show }: { items: Item[]; box: Box; show: (it: Item) => void }) {
  const full = items.filter((it) => it.medal.medal);
  const cols = boxCols(full.length);
  // The box keeps its desktop layout everywhere: on narrow screens it is
  // shrunk as a whole to fit the width (like a photo of it), never rearranged.
  const fit = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = fit.current;
    if (!el) return;
    const on = () => setZoom(Math.min(1, el.clientWidth / SB_WIDTH));
    on();
    const ro = new ResizeObserver(on);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  // Download the shadow box as a PNG, at twice the screen resolution.
  const download = async () => {
    if (!ref.current) return;
    setBusy(true);
    try {
      await savePng(ref.current, `vetrina-${box.slug}.png`, { pixelRatio: 2 });
    } finally { setBusy(false); }
  };
  return (
    <div className="sbwrap" ref={fit}>
      <div className="sbstage" style={{ zoom, ["--unzoom" as string]: 1 / zoom }}>
      <div ref={ref} className={full.length <= 6 && box.pairs.length <= 1 ? "sbox compact" : "sbox"}>
        <div className="sb-in">
          <div className="sb-side l">{box.pairs.map(([a], i) => <Patch key={i} p={a} />)}</div>
          <div className="sb-mid">
            <div className="sb-plate"><b>{box.callsign.toUpperCase()}</b><span>{box.modex}</span></div>
            <div className="sb-top">
              {box.cadet
                ? <Image unoptimized className="sb-wing cadet" src="/img/wing_cadet.webp" alt="527th cadet wing" width={300} height={126} />
                : <Image unoptimized className="sb-wing" src="/img/wing.webp" alt="527th wings" width={340} height={118} />}
              <div className="sb-rack">
                {rackRows(items).map((row, i) => (
                  <div className="rr" key={i}>
                    {row.map((it) => <span className="rib" key={it.medal.id} title={it.medal.name}><Image unoptimized src={it.medal.ribbon} alt="" width={132} height={42} />{it.frame && <Image unoptimized className="frame" src={it.frame} alt="" width={132} height={42} />}</span>)}
                  </div>
                ))}
              </div>
            </div>
            <div className="sb-medals">
              {rackRows(full, cols).map((row, i) => (
                <div className="fr" key={i}>
                  {row.map((it) => (
                    <button key={it.medal.id} className="fm" onClick={() => show(it)} title={it.medal.name} aria-label={it.medal.name}>
                      <Image unoptimized src={it.medal.medal!} alt="" width={132} height={263} onLoad={(e) => fitDrape(e.currentTarget)} />
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="sb-side r">{box.pairs.map(([, b], i) => <Patch key={i} p={b} />)}</div>
        </div>
      </div>
      </div>
      <button className="btn s sb-dl" onClick={download} disabled={busy}>{box.download}</button>
    </div>
  );
}

// Ribbon rack (max 3 per row, centred, leftover on top). Hovering a ribbon
// drops the full medal down from its top edge, same width, hanging over the rack. Clicking a ribbon
// opens the medal case, or the full medal, or the ribbon if neither exists yet.
type View = "ribbons" | "full" | "case";

export function MedalBoard({ items, empty, hint, awarded, close, views, file = "527th", download = "Scarica PNG", box }: { items: Item[]; empty: string; hint: string; awarded: string; close: string; views: Record<View, string>; file?: string; download?: string; box: Box }) {
  const board = useRef<HTMLDivElement>(null);
  // Transparent PNG of what is on screen: the ribbon rack or the medals, no cloth behind.
  const save = async () => {
    const el = board.current?.querySelector<HTMLElement>(".rack, .fullrack, .showcase");
    if (!el) return;
    await savePng(el, `${file}-${view === "ribbons" ? "nastrini" : view === "full" ? "grande-uniforme" : "medaglie"}.png`, { pixelRatio: 3, backgroundColor: "transparent", filter: (n) => !(n instanceof HTMLElement && n.classList.contains("pop")) });
  };
  const [view, setView] = useState<View>("ribbons");
  const dlg = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<Item | null>(null);
  const [tap, setTap] = useState<string | null>(null);
  const show = (it: Item) => { setOpen(it); dlg.current?.showModal(); };
  // Touch screens have no hover: a tap first drops the medal from the ribbon,
  // then opens the case once it has settled.
  const press = (it: Item) => {
    const touch = window.matchMedia("(hover: none)").matches;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!touch || still || !it.medal.medal) return show(it);
    if (tap) return;
    setTap(it.medal.id);
    window.setTimeout(() => { show(it); setTap(null); }, 1300);
  };
  const big = open ? open.medal.case ?? open.medal.medal : undefined;
  return (
    <>
      {items.some((it) => it.medal.medal) && (
        <div className="views" role="tablist">
          {(Object.keys(views) as View[]).map((v) => <button key={v} role="tab" aria-selected={view === v} className={view === v ? "on" : ""} onClick={() => setView(v)}>{views[v]}</button>)}
        </div>
      )}
      <div className={view === "case" && items.length ? "medals boxed" : "medals"} ref={board}>
        {items.length === 0 ? <p className="meta">{empty}</p> : view === "case" ? <ShadowBox items={items} box={box} show={show} /> : view !== "ribbons" ? (
          // "full": full-dress rack, medals overlapping like on a uniform, senior rows over the ones below.
          // "case": every medal side by side, to look at each one.
          <div className={view === "full" ? "fullrack" : "showcase"}>
            {(view === "full" ? rackRows(items, 4) : [items]).map((row, i, rows) => (
              <div className="fr" key={i} style={{ zIndex: rows.length - i }}>
                {row.map((it, j) => (
                  <button key={it.medal.id} className="fm" style={{ zIndex: row.length - j }} onClick={() => show(it)} title={it.medal.name} aria-label={it.medal.name}>
                    {it.medal.medal
                      ? <Image unoptimized src={it.medal.medal} alt="" width={132} height={263} onLoad={(e) => fitDrape(e.currentTarget)} />
                      : <span className="rib"><Image unoptimized src={it.medal.ribbon} alt="" width={132} height={42} />{it.frame && <Image unoptimized className="frame" src={it.frame} alt="" width={132} height={42} />}</span>}
                  </button>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div className="rack l">
            {rackRows(items).map((row, i) => (
              <div className="rr" key={i}>
                {row.map((it) => (
                  <button key={it.medal.id} className={tap === it.medal.id ? "rb tap" : "rb"} onClick={() => press(it)} title={it.medal.name} aria-label={it.medal.name}>
                    <span className="rib"><Image unoptimized src={it.medal.ribbon} alt="" width={132} height={42} />{it.frame && <Image unoptimized className="frame" src={it.frame} alt="" width={132} height={42} />}</span>
                    {it.medal.medal && (
                      <span className="pop"><Image unoptimized src={it.medal.medal} alt="" width={132} height={263} onLoad={(e) => fitDrape(e.currentTarget)} /></span>
                    )}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
      {items.length > 0 && <div className="dl"><p className="note">{hint}</p>{view !== "case" && <button className="btn s o" onClick={save}>{download}</button>}</div>}
      <dialog ref={dlg} onClick={(e) => { if (e.target === dlg.current) dlg.current?.close(); }}>
        {open && (
          <>
            {big
              ? <Image unoptimized src={big} alt={open.medal.name} width={1100} height={722} loading="eager" />
              : <div className="ribbon-only"><span className="rib"><Image unoptimized src={open.medal.ribbon} alt={open.medal.name} width={330} height={103} loading="eager" />{open.frame && <Image unoptimized className="frame" src={open.frame} alt="" width={330} height={103} />}</span></div>}
            <div className="c">
              <div><b>{open.medal.name}{open.frame ? " · Host" : ""}</b><br /><span className="meta">{[open.description, open.date && `${awarded} ${open.date}`, open.by].filter(Boolean).join(" · ")}</span></div>
              <button className="btn s" onClick={() => dlg.current?.close()}>{close}</button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
