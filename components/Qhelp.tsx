"use client";
// Small red "?" that opens a short explanation: on hover with a mouse, on tap on a phone
// (Tommy 12/12/2026: for technical terms such as Boarding rate, Bolter rate, Groove).
// The bubble is fixed to the screen, so a card with overflow hidden never cuts it.
import { useEffect, useRef, useState } from "react";

export default function Qhelp({ text }: { text: string }) {
  const [on, setOn] = useState(false);
  const [hov, setHov] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number; below: boolean }>({ x: 0, y: 0, below: false });
  const ref = useRef<HTMLSpanElement>(null);
  const place = () => {
    const r = ref.current?.getBoundingClientRect(); if (!r) return;
    const x = Math.min(Math.max(r.left + r.width / 2, 140), window.innerWidth - 140);
    const below = r.top < 140;
    setPos({ x, y: below ? r.bottom + 8 : r.top - 8, below });
  };
  useEffect(() => {
    if (!on && !hov) return;
    const off = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOn(false); };
    const close = () => { setOn(false); setHov(false); };
    document.addEventListener("pointerdown", off);
    window.addEventListener("scroll", close, { passive: true });
    return () => { document.removeEventListener("pointerdown", off); window.removeEventListener("scroll", close); };
  }, [on, hov]);
  const show = on || hov;
  return (
    <span ref={ref} className="qhelp" tabIndex={0} role="button" aria-label={text}
      onMouseEnter={() => { place(); setHov(true); }} onMouseLeave={() => setHov(false)}
      onFocus={place} onClick={(e) => { e.stopPropagation(); place(); setOn((v) => !v); }} onKeyDown={(e) => { if (e.key === "Escape") setOn(false); }}>
      ?{show && <span className="qtip" role="tooltip" style={{ left: pos.x, top: pos.y, translate: pos.below ? "-50% 0" : "-50% -100%" }}>{text}</span>}
    </span>
  );
}
