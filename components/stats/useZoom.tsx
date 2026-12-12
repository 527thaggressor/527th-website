"use client";
// Zoom and pan for the charts seen from above (Tommy 12/12/2026: "zoomabile per vedere i dettagli").
// The wheel (or a pinch with two fingers) zooms where the pointer is, a drag moves, the buttons zoom in,
// out and back. Only the positions change: lines, dots and labels keep their size.
import { useEffect, useRef, useState } from "react";

export function useZoom(W: number, H: number, max = 12) {
  const ref = useRef<SVGSVGElement>(null);
  const [z, setZ] = useState({ k: 1, tx: 0, ty: 0 });
  const drag = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; k: number; cx: number; cy: number; tx: number; ty: number } | null>(null);
  const toSvg = (cx: number, cy: number) => { const r = ref.current!.getBoundingClientRect(); return { x: ((cx - r.left) / r.width) * W, y: ((cy - r.top) / r.height) * H }; };
  const zoomAt = (p: { x: number; y: number }, f: number, base = z) => {
    const k = Math.max(1, Math.min(max, base.k * f)), r = k / base.k;
    setZ(k === 1 ? { k: 1, tx: 0, ty: 0 } : { k, tx: p.x - (p.x - base.tx) * r, ty: p.y - (p.y - base.ty) * r });
  };
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); setZ((cur) => { const p = toSvg(e.clientX, e.clientY), k = Math.max(1, Math.min(max, cur.k * (e.deltaY < 0 ? 1.25 : 0.8))), r = k / cur.k; return k === 1 ? { k: 1, tx: 0, ty: 0 } : { k, tx: p.x - (p.x - cur.tx) * r, ty: p.y - (p.y - cur.ty) * r }; }); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });
  const bind = {
    ref,
    style: { touchAction: z.k > 1 ? "none" : "pan-y", cursor: z.k > 1 ? "grab" : "zoom-in" } as React.CSSProperties,
    onPointerDown: (e: React.PointerEvent) => {
      pts.current.set(e.pointerId, toSvg(e.clientX, e.clientY));
      if (pts.current.size === 2) { const [a, b] = [...pts.current.values()]; pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), k: z.k, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, tx: z.tx, ty: z.ty }; drag.current = null; return; }
      const p = toSvg(e.clientX, e.clientY); drag.current = { x: p.x, y: p.y, tx: z.tx, ty: z.ty };
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (pts.current.has(e.pointerId)) pts.current.set(e.pointerId, toSvg(e.clientX, e.clientY));
      if (pinch.current && pts.current.size === 2) { const [a, b] = [...pts.current.values()], P = pinch.current; zoomAt({ x: P.cx, y: P.cy }, Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, P.d), { k: P.k, tx: P.tx, ty: P.ty }); return; }
      if (!drag.current || z.k === 1 || !(e.buttons & 1)) return;
      const p = toSvg(e.clientX, e.clientY), d = drag.current; setZ({ k: z.k, tx: d.tx + p.x - d.x, ty: d.ty + p.y - d.y });
    },
    onPointerUp: (e: React.PointerEvent) => { pts.current.delete(e.pointerId); if (pts.current.size < 2) pinch.current = null; drag.current = null; },
    onPointerLeave: (e: React.PointerEvent) => { pts.current.delete(e.pointerId); drag.current = null; pinch.current = null; },
    onDoubleClick: (e: React.MouseEvent) => zoomAt(toSvg(e.clientX, e.clientY), 2),
  };
  /** From the chart's own coordinates to the zoomed ones. */
  const zx = (x: number) => x * z.k + z.tx, zy = (y: number) => y * z.k + z.ty;
  const controls = (en: boolean, mid: () => { x: number; y: number } = () => ({ x: W / 2, y: H / 2 })) => (
    <span className="zctl">
      <button type="button" aria-label={en ? "Zoom in" : "Ingrandisci"} onClick={() => zoomAt(mid(), 1.6)}>+</button>
      <button type="button" aria-label={en ? "Zoom out" : "Rimpicciolisci"} onClick={() => zoomAt(mid(), 1 / 1.6)} disabled={z.k === 1}>−</button>
      <button type="button" aria-label={en ? "Back to the whole view" : "Torna alla vista intera"} onClick={() => setZ({ k: 1, tx: 0, ty: 0 })} disabled={z.k === 1}>⟲</button>
    </span>
  );
  return { bind, zx, zy, k: z.k, controls, toSvg };
}
