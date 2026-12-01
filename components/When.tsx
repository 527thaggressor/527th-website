"use client";
import { useEffect, useState } from "react";
import { TZ_KEY, localTime, zulu } from "@/lib/time";

// Event time in the reader's zone (or the one set in the profile) plus Zulu.
// Rendered first in Italian time, then switched in the browser.
export function useTz() {
  const [tz, setTz] = useState("Europe/Rome");
  useEffect(() => {
    const read = () => { let v = ""; try { v = localStorage.getItem(TZ_KEY) ?? ""; } catch {} setTz(v || Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Rome"); };
    read(); addEventListener("tzchange", read); return () => removeEventListener("tzchange", read);
  }, []);
  return tz;
}
export function When({ iso, lang, day = true }: { iso: string; lang: string; day?: boolean }) {
  const tz = useTz();
  return (
    <time dateTime={iso} data-day={day ? "1" : "0"} className="when">
      <span className="lt" suppressHydrationWarning>{localTime(iso, lang, tz, day)}</span>{" "}<span className="z">{zulu(iso)}</span>
    </time>
  );
}
