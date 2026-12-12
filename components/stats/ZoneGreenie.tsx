"use client";
// Zona Aggressors › La mia Landing Board (Tommy 11/12, ex "La mia Greenie"): carrier passes (Greenie, with
// trend, Case I pattern and Case III approach), runway landings and helicopter landings, each with its trend.
// Tommy 12/12: every aggressor can open anyone's (menu "Pilota", starting on yourself; ?p=<id> in the link).
import { useEffect, useState } from "react";
import { useMe } from "@/components/Zone";
import type { FlightLog } from "@/lib/flight-log";
import type { Params } from "@/lib/stats-params";
import { MyGreenie } from "./MyGreenie";
import { MyLanding } from "./MyLanding";
import { LandingTabs } from "./Landing";
import { StatsNote } from "./StatsNote";
import { Dropdown } from "./Dropdown";

export function ZoneGreenie({ log, lang, params }: { log: FlightLog; lang: "it" | "en"; params: Params }) {
  const me = useMe();
  const [start, setStart] = useState<"g" | "l" | "h" | null>(null);
  const [who, setWho] = useState("");
  useEffect(() => { const q = new URLSearchParams(location.search), t = q.get("t"); setStart(t === "atterraggi" ? "l" : t === "elicotteri" ? "h" : "g"); setWho(q.get("p") ?? ""); }, []);
  if (!me || !start) return null;
  const en = lang === "en";
  const flown = new Set([...log.passes.map((x) => x.p), ...(log.landings ?? []).filter((x) => !x.ga).map((x) => x.p)]);
  const pilots = log.pilots.filter((p, i) => flown.has(i) || p.id === me.id).sort((a, b) => (a.id === me.id ? -1 : b.id === me.id ? 1 : a.name.localeCompare(b.name)));
  const id = pilots.some((p) => p.id === who) ? who : me.id;
  const pick = (v: string) => { setWho(v); const q = new URLSearchParams(location.search); if (v === me.id) q.delete("p"); else q.set("p", v); history.replaceState(null, "", `?${q}`); };
  return (
    <>
      <p className="sub" style={{ marginTop: 0 }}>{en ? "Carrier landings, runway landings and helicopter landings, with the trend and the detail of each. You can open the other aggressors' too." : "Appontaggi, atterraggi e atterraggi in elicottero, con l'andamento e il dettaglio di ognuno. Puoi guardare anche quelli degli altri aggressor."}</p>
      <StatsNote lang={lang} />
      {pilots.length > 1 && <div className="sfilt" style={{ margin: "6px 0 12px" }}><span className="sf"><span className="lab">{en ? "Pilot" : "Pilota"}</span>
        <Dropdown label={en ? "Pilot" : "Pilota"} value={id} onChange={pick} items={pilots.map((p) => ({ v: p.id, t: p.id === me.id ? `${p.name} (${en ? "you" : "tu"})` : p.name }))} /></span></div>}
      <LandingTabs lang={lang} start={start} key={id}
        greenie={<MyGreenie log={log} me={id} lang={lang} params={params} />}
        landings={<MyLanding log={log} me={id} lang={lang} params={params} />}
        helis={<MyLanding log={log} me={id} lang={lang} params={params} heli />} />
    </>
  );
}
