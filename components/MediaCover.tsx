"use client";
import { useEffect, useState } from "react";

// Cover of the Media page: a big picture that changes every 6 seconds. The order
// comes from the server: the featured pictures first, then all the others
// (Tommy, 6/12/2026). Nothing on the page says which ones are featured.
export function MediaCover({ pics, children }: { pics: { src: string; alt: string }[]; children: React.ReactNode }) {
  const [i, setI] = useState(0);
  const n = pics.length;
  useEffect(() => {
    if (n < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((k) => (k + 1) % n), 6000);
    return () => window.clearInterval(t);
  }, [n]);
  return (
    <div className="mcover">
      {n > 0 && (
        <div className="mcimgs">
          {/* The current picture and the next one (already loading), cross-fading. */}
          {[i, (i + 1) % n].filter((k, j, a) => a.indexOf(k) === j).map((k) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={pics[k].src} src={pics[k].src} alt={pics[k].alt} aria-hidden={k !== i} className={k === i ? "on" : ""} fetchPriority={k === 0 ? "high" : "low"} />
          ))}
        </div>
      )}
      <div className="mctext">{children}</div>
    </div>
  );
}
