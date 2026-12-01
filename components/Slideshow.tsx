"use client";
import { useEffect, useState } from "react";
import type { Shot } from "@/lib/media";

// Automatic slideshow of screenshots: buttons to show one module only, dots to
// jump to a picture, and arrows on the sides (on hover; always on touch screens).
export function Slideshow({ shots: all, all: allLabel, every = 5000 }: { shots: Shot[]; all: string; every?: number }) {
  const mods = [...new Set(all.map((s) => s.aircraft).filter((a): a is string => !!a))];
  const [pick, setPick] = useState<string | null>(null);
  const shots = pick ? all.filter((s) => s.aircraft === pick) : all;
  const [i, setI] = useState(0);
  const n = shots.length;
  useEffect(() => {
    if (n < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((k) => (k + 1) % n), every);
    return () => window.clearInterval(t);
  }, [n, every, i, pick]);
  if (!n) return null;
  const k0 = i % n;
  const go = (d: number) => setI((k) => (k % n + d + n) % n);
  const choose = (m: string | null) => { setPick(m); setI(0); };
  return (
    <>
      {mods.length > 1 && (
        <div className="planes shotf">
          <button className={pick === null ? "on" : ""} onClick={() => choose(null)}>{allLabel}</button>
          {mods.map((m) => <button key={m} className={pick === m ? "on" : ""} onClick={() => choose(m)}>{m}</button>)}
        </div>
      )}
      <div className="show shots">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={shots[k0].src} src={shots[k0].src} alt={shots[k0].desc ? `${shots[k0].aircraft ?? ""} ${shots[k0].desc}`.trim() : shots[k0].aircraft ?? ""} />
        {shots[k0].desc && <span className="cap"><b>{shots[k0].aircraft}</b> {shots[k0].desc}</span>}
        {n > 1 && (
          <>
            <button className="arr l" onClick={() => go(-1)} aria-label="‹">‹</button>
            <button className="arr r" onClick={() => go(1)} aria-label="›">›</button>
            <div className="dots">{shots.map((s, k) => <button key={s.src} className={k === k0 ? "on" : ""} onClick={() => setI(k)} aria-label={`${k + 1}`} />)}</div>
          </>
        )}
      </div>
    </>
  );
}
