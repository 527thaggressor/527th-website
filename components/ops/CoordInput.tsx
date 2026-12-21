"use client";
import { useEffect, useState } from "react";
import { COORD_FORMATS, formatCoord, parseCoord, type CoordFormat, type LatLon } from "@/lib/coords";
import type { Lang } from "@/lib/i18n";

export const COORD_KEY = "527th-coord-format";
/** Coordinates in any DCS format (MGRS, DMS, DMS precise, DDM, DD): shows what it understood in every format. */
export function CoordInput({ value, onChange, lang }: { value: LatLon | null; onChange: (v: LatLon | null) => void; lang: Lang }) {
  const [text, setText] = useState(value ? formatCoord(value, "mgrs") : "");
  const p = parseCoord(text);
  return (
    <div className="coordin">
      <input value={text} placeholder={lang === "en" ? "40R DR 37288 10772 · N 27°13'06\" E 56°22'00\" · 27.218, 56.367" : "40R DR 37288 10772 · N 27°13'06\" E 56°22'00\" · 27,218 56,367"}
        onChange={(e) => { setText(e.target.value); onChange(parseCoord(e.target.value)); }} />
      {text && (p ? <div className="coordall">{COORD_FORMATS.map((f) => <span key={f.id}><small>{lang === "en" ? f.en : f.it}</small>{formatCoord(p, f.id)}</span>)}</div> : <p className="warn">{lang === "en" ? "Can't read these coordinates." : "Coordinate non riconosciute."}</p>)}
    </div>
  );
}

/** One coordinate shown in the format the reader picked (saved on the device). */
/** Every user of the hook on the page follows the same choice (21/12: the campaign page's selector and its map). */
export function useCoordFormat(): [CoordFormat, (f: CoordFormat) => void] {
  const [f, setF] = useState<CoordFormat>(() => (typeof localStorage !== "undefined" && (localStorage.getItem(COORD_KEY) as CoordFormat)) || "mgrs");
  useEffect(() => {
    const on = (e: Event) => setF((e as CustomEvent<CoordFormat>).detail);
    window.addEventListener("527th-coord", on);
    return () => window.removeEventListener("527th-coord", on);
  }, []);
  return [f, (x) => { setF(x); try { localStorage.setItem(COORD_KEY, x); } catch {} window.dispatchEvent(new CustomEvent("527th-coord", { detail: x })); }];
}
