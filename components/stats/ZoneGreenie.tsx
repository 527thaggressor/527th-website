"use client";
// Zona Aggressors › La mia Landing Board (Tommy 11/12, ex "La mia Greenie"): the signed-in pilot's
// carrier passes (Greenie, with trend and faults), runway landings and helicopter landings, in tabs.
import { useEffect, useState } from "react";
import { useMe } from "@/components/Zone";
import type { FlightLog } from "@/lib/flight-log";
import type { Params } from "@/lib/stats-params";
import { MyGreenie } from "./MyGreenie";
import { LandingBoard, LandingTabs } from "./Landing";
import { StatsNote } from "./StatsNote";

export function ZoneGreenie({ log, lang, params }: { log: FlightLog; lang: "it" | "en"; params: Params }) {
  const me = useMe();
  const [start, setStart] = useState<"g" | "l" | "h" | null>(null);
  useEffect(() => { const t = new URLSearchParams(location.search).get("t"); setStart(t === "atterraggi" ? "l" : t === "elicotteri" ? "h" : "g"); }, []);
  if (!me || !start) return null;
  return (
    <LandingTabs lang={lang} start={start}
      greenie={<MyGreenie log={log} me={me.id} lang={lang} params={params} />}
      landings={<div className="stx"><StatsNote lang={lang} /><LandingBoard log={log} lang={lang} params={params} only={me.id} /></div>}
      helis={<div className="stx"><StatsNote lang={lang} /><LandingBoard log={log} lang={lang} params={params} only={me.id} heli /></div>} />
  );
}
