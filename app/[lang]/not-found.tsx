"use client";
import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";

// "Contact faded": AWACS brevity for a contact lost from the scope.
// Not-found pages get no params, so the language comes from the path.
const TXT = {
  it: { k: "Errore 404", call: "“Bear 1-1, contact faded.”", p: "La pagina che cerchi è sparita dallo scope: forse è stata spostata, oppure il link è sbagliato.", rtb: "Rientra alla base" },
  en: { k: "Error 404", call: "“Bear 1-1, contact faded.”", p: "The page you are looking for has dropped off the scope: it may have moved, or the link is wrong.", rtb: "Return to base" },
};

const SWEEP = 6; // seconds per turn
// Contacts as [bearing from north, range 0..1 of the scope, altitude in thousands of feet, aspect].
// An odd number, spread out; each lights up as the sweep passes. Hover (or tap) gives a BRAA call.
type Aspect = "hot" | "cold" | "flank" | "beam";
const BLIPS: [number, number, number, Aspect][] = [[34, 0.78, 22, "hot"], [97, 0.41, 8, "flank"], [151, 0.86, 31, "cold"], [208, 0.57, 15, "beam"], [262, 0.29, 4, "hot"], [303, 0.69, 26, "flank"], [347, 0.47, 12, "cold"]];
const RANGE_NM = 80; // scope radius in nautical miles
const braa = ([b, r, alt, asp]: (typeof BLIPS)[number]) =>
  `BRAA ${String(Math.round(b)).padStart(3, "0")}/${Math.round(r * RANGE_NM)}, angels ${alt}, ${asp === "flank" ? "flanking" : asp === "beam" ? "beaming" : asp}`;
const R = 200;

export default function NotFound() {
  const lang = usePathname()?.startsWith("/en") ? "en" : "it";
  const t = TXT[lang];
  const [on, setOn] = useState<number | null>(null);
  const ticks = Array.from({ length: 72 }, (_, i) => i * 5);
  return (
    <section className="band nf">
      <div className="in">
        <div className="scope" aria-hidden="true" style={{ ["--sw" as string]: `${SWEEP}s` }}>
          <svg viewBox="-220 -220 440 440">
            <defs>
              <radialGradient id="nfbg"><stop offset="0" stopColor="#2a0608" /><stop offset=".7" stopColor="#120304" /><stop offset="1" stopColor="#060101" /></radialGradient>
              <filter id="nfglow"><feGaussianBlur stdDeviation="2.2" /><feMerge><feMergeNode /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            </defs>
            <circle r={R + 14} fill="#0b0b0b" stroke="#3a0b0f" strokeWidth="2" />
            <circle r={R} fill="url(#nfbg)" />
            <g className="grid">
              {[0.25, 0.5, 0.75, 1].map((f) => <circle key={f} r={R * f} />)}
              {[0, 30, 60, 90, 120, 150].map((a) => <line key={a} x1={-R} x2={R} transform={`rotate(${a})`} className={a % 90 ? "thin" : ""} />)}
              {ticks.map((a) => <line key={a} y1={-R} y2={-R + (a % 30 ? (a % 10 ? 5 : 9) : 14)} transform={`rotate(${a})`} />)}
              {[0.125, 0.375, 0.625, 0.875].map((f) => <circle key={f} r={R * f} className="dash" />)}
            </g>
            <g className="sweep">
              {/* fading trail behind the beam: thin wedges, brighter near the beam */}
              {Array.from({ length: 12 }, (_, i) => {
                const a0 = -(i * 4) * (Math.PI / 180), a1 = -((i + 1) * 4) * (Math.PI / 180);
                return <path key={i} d={`M0 0 L${Math.sin(a0) * R} ${-Math.cos(a0) * R} A${R} ${R} 0 0 0 ${Math.sin(a1) * R} ${-Math.cos(a1) * R} Z`} style={{ fillOpacity: 0.34 * (1 - i / 12) }} />;
              })}
              <line y2={-R} className="beam" filter="url(#nfglow)" />
            </g>
            {BLIPS.map((c, i) => {
              const [b, r] = c, a = (b * Math.PI) / 180;
              const x = Math.sin(a) * r * R, y = -Math.cos(a) * r * R;
              return (
                <g key={i} className={on === i ? "ct on" : "ct"} onMouseEnter={() => setOn(i)} onMouseLeave={() => setOn(null)} onClick={() => setOn(on === i ? null : i)}>
                  <circle className="hit" cx={x} cy={y} r="16" />
                  <circle className="blip" cx={x} cy={y} r={i % 3 ? 3.2 : 4.5} filter="url(#nfglow)" style={{ animationDelay: `${(b / 360) * SWEEP}s` }} />
                  <rect className="box" x={x - 9} y={y - 9} width="18" height="18" />
                </g>
              );
            })}
            <circle r="3" fill="#ec1b30" />
          </svg>
          <i className="noise" />
        </div>
        <div className={on === null ? "braa" : "braa on"} aria-live="polite">{on === null ? "\u00a0" : `Bear 1-1, ${braa(BLIPS[on])}`}</div>
        <span className="k">{t.k}</span>
        <h1 className="disp page">Contact faded</h1>
        <p className="call">{t.call}</p>
        <p>{t.p}</p>
        <div className="nfb"><Link className="btn" href={`/${lang}`}>{t.rtb}</Link></div>
      </div>
    </section>
  );
}
