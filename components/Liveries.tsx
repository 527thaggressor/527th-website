"use client";
import { useEffect, useState } from "react";
import type { Livery } from "@/lib/media";

// Slideshow of the squadron's liveries; picking an aircraft shows only its own.
export function Liveries({ aircraft, liveries, all, empty }: { aircraft: string[]; liveries: Livery[]; all: string; empty: string }) {
  const [pick, setPick] = useState<string | null>(null);
  const [i, setI] = useState(0);
  const shown = pick ? liveries.filter((l) => l.aircraft === pick) : liveries;
  useEffect(() => {
    if (shown.length < 2) return;
    const t = window.setInterval(() => setI((n) => n + 1), 4500);
    return () => window.clearInterval(t);
  }, [shown.length, pick]);
  const cur = shown.length ? shown[i % shown.length] : null;
  return (
    <div className="liv">
      <div className="planes">
        <button className={pick === null ? "on" : ""} onClick={() => { setPick(null); setI(0); }}>{all}</button>
        {aircraft.map((a) => (
          <button key={a} className={`${pick === a ? "on" : ""}${a.startsWith("Warbird") ? " ww" : ""}`} onClick={() => { setPick(a); setI(0); }}>{a}</button>
        ))}
      </div>
      <div className="show">
        {cur ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={cur.src} src={cur.src} alt={cur.desc ? `${cur.aircraft}, ${cur.desc}` : cur.aircraft} />
            <span className="cap"><b>{cur.aircraft}</b> {cur.desc}</span>
          </>
        ) : (
          <div className="ph"><b>{pick ?? all}</b><span>{empty}</span></div>
        )}
      </div>
    </div>
  );
}
