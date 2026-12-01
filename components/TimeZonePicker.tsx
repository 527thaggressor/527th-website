"use client";
import { useEffect, useState } from "react";
import { TZ_KEY, ZONES, offsetLabel } from "@/lib/time";

// Profile setting: which time zone event times are shown in (auto = browser).
export function TimeZonePicker({ label, auto, note, lang }: { label: string; auto: string; note: string; lang: string }) {
  const [v, setV] = useState("");
  const [mine, setMine] = useState("");
  useEffect(() => { try { setV(localStorage.getItem(TZ_KEY) ?? ""); } catch {} setMine(Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""); }, []);
  const now = new Date();
  const set = (x: string) => { setV(x); try { x ? localStorage.setItem(TZ_KEY, x) : localStorage.removeItem(TZ_KEY); } catch {} dispatchEvent(new Event("tzchange")); };
  return (
    <div className="tzpick">
      <label>{label}
        <select value={v} onChange={(e) => set(e.target.value)} id="tzsel">
          <option value="">{auto}{mine ? ` (${offsetLabel(now, mine)})` : ""}</option>
          {ZONES.map(([z, it, en]) => <option key={z} value={z}>{lang === "en" ? en : it} ({offsetLabel(now, z)})</option>)}
        </select>
      </label>
      <span className="meta">{note}</span>
    </div>
  );
}
