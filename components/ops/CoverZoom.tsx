"use client";
import { useState } from "react";

/** Event cover, always whole: portrait, square or landscape up to 16:9; wider ones sit in a 16:9 box over a blurred copy. Click: big picture in a popup. */
export function CoverZoom({ src, alt, href }: { src: string; alt: string; href?: string }) {
  const [big, setBig] = useState(false);
  const [wide, setWide] = useState(false);
  const img = (
    <span className={`opcov${wide ? " wide" : ""}`} style={{ ["--bg" as string]: `url("${src}")` }}>
      <img src={src} alt={alt} onLoad={(e) => setWide(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight > 16 / 9 + 0.01)} />
    </span>
  );
  if (href) return <a className="opcov-a" href={href}>{img}</a>;
  return (
    <>
      <button type="button" className="opcov-a" onClick={() => setBig(true)} aria-label={alt}>{img}</button>
      {big && <div className="opmodal" role="dialog" aria-modal onClick={() => setBig(false)}><img className="opbig" src={src} alt={alt} /></div>}
    </>
  );
}
