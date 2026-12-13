"use client";
// A dropdown that floats above everything (position: fixed), so opening it never makes its
// popup window grow or scroll (Tommy 12/12/2026, "Apri un volo"). Below the button when
// there is room, otherwise above it. On phones (≤700 px) the CSS bottom sheet is used instead.
import { useLayoutEffect, useState, type CSSProperties, type RefObject } from "react";

export function usePopPos(open: boolean, anchor: RefObject<HTMLElement | null>, height = 340): CSSProperties | undefined {
  const [st, setSt] = useState<CSSProperties>();
  useLayoutEffect(() => {
    if (!open) { setSt(undefined); return; }
    const place = () => {
      const el = anchor.current; if (!el || window.innerWidth <= 700) { setSt(undefined); return; }
      const r = el.getBoundingClientRect(), vh = window.innerHeight, below = vh - r.bottom - 12, above = r.top - 12;
      const down = below >= height || below >= above;
      setSt({ position: "fixed", left: Math.max(8, Math.min(r.left, window.innerWidth - 8 - Math.min(560, window.innerWidth * 0.92))), zIndex: 200,
        ...(down ? { top: r.bottom + 4, bottom: "auto" } : { bottom: vh - r.top + 4, top: "auto" }) });
    };
    place();
    window.addEventListener("resize", place); window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open, anchor, height]);
  return st;
}
