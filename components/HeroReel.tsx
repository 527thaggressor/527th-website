"use client";
import { useEffect, useState } from "react";
import { PROMO_CLIPS } from "@/lib/media";

// Muted background clips from the presentation video, random order per visit.
export function HeroReel() {
  const [order, setOrder] = useState<number[] | null>(null);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setOrder(PROMO_CLIPS.map((_, k) => k).sort(() => Math.random() - 0.5));
  }, []);
  if (!order) return null;
  const clip = PROMO_CLIPS[order[i % order.length]];
  return (
    <div className="reel" aria-hidden>
      <video key={i} src={clip.src} poster={clip.poster} autoPlay muted playsInline preload="auto" tabIndex={-1} onEnded={() => setI((n) => n + 1)} />
    </div>
  );
}
