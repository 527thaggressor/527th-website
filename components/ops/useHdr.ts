"use client";
// Bars that stick under the header (debrief warning, live meeting) use --hdr: set it to the real
// height of the header, which changes with the screen, so they never slide under it (Tommy 10/12/2026).
import { useEffect } from "react";

export function useHdr() {
  useEffect(() => {
    const h = document.querySelector<HTMLElement>("header.site");
    if (!h) return;
    const set = () => document.documentElement.style.setProperty("--hdr", `${h.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(h);
    return () => ro.disconnect();
  }, []);
}
