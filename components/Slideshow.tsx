"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Shot } from "@/lib/media";

// Automatic slideshow of screenshots: buttons to show one module only, dots to
// jump to a picture, and arrows on the sides (on hover; always on touch screens).
// Caption (Tommy, 8/12/2026): the module in white in its red frame, then the mission and its
// day (or the map, without a mission), the text if any, and who took it (link to their page).
function Caption({ s, lang }: { s: Shot; lang: string }) {
  const when = s.date ? new Date(`${s.date}T12:00:00Z`).toLocaleDateString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "long", year: "numeric" }) : "";
  const where = [s.mission ?? s.map, when].filter(Boolean).join(" · ");
  if (!s.desc && !where && !s.by) return null;
  return (
    <span className="cap">
      <span className="capl">{s.aircraft && <b className="capm">{s.aircraft}</b>}{where && <small>{where}</small>}</span>
      {s.desc && <span className="capd">{s.desc}</span>}
      {s.by && <small className="capby">{lang === "en" ? "Photo by" : "Foto di"} {s.bySlug ? <Link href={`/${lang}/roster/${s.bySlug}`}>{s.by}</Link> : <b>{s.by}</b>}</small>}
    </span>
  );
}

export function Slideshow({ shots: all, all: allLabel, every = 5000, lang = "it" }: { shots: Shot[]; all: string; every?: number; lang?: string }) {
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
        <Caption s={shots[k0]} lang={lang} />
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
