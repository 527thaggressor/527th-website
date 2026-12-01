"use client";
import Link from "next/link";

export type Face = { id: string; slug: string; callsign: string; modex: string; level: string; avatar?: string };

// Wall of small Discord avatars. Hover shows modex, callsign and level; a click
// or a tap opens the pilot's page straight away.
// Keeps the tooltip inside the screen for avatars near the edges.
function edge(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  el.dataset.edge = r.left < 70 ? "l" : window.innerWidth - r.right < 70 ? "r" : "";
}

export function RosterFaces({ faces, base }: { faces: Face[]; base: string }) {
  return (
    <div className="faces">
      {faces.map((f) => (
        <Link
          key={f.id}
          href={`${base}/${f.slug}`}
          className="face"
          aria-label={`${f.modex} ${f.callsign}, ${f.level}`}
          onMouseEnter={(e) => edge(e.currentTarget)}
          onFocus={(e) => edge(e.currentTarget)}
        >
          {f.avatar ? <img src={f.avatar} alt="" /> : f.callsign[0]?.toUpperCase()}
          <span className="tip" aria-hidden>{f.modex && <i>{f.modex}</i>}<b>{f.callsign}</b><small>{f.level}</small></span>
        </Link>
      ))}
    </div>
  );
}
