// "Statistiche di volo" summary inside the pilot's Statistiche box (Tommy 8/12/2026, preview
// rifiniture-statistiche-v1/2): the main totals with the position in the squadron, the most
// flown aircraft, the most flown role, the last carrier passes and, in a box of their own
// (Tommy 8/12: traps and landings always apart), the last runway landings of the Landing Board.
import { totals, totalRank, byKey, ord, posLabel, landingAvg, type FlightLog } from "@/lib/flight-log";
import { LRound, LHex } from "./Landing";
import { taskText, taskCode } from "@/lib/ops";
import { GSquare } from "./Greenie";

type L = "it" | "en";
const T = {
  it: { title: "Statistiche di volo", all: "Tutte le statistiche di volo ↓", sorties: "Sortite", hours: "Ore di volo", aa: "Velivoli abbattuti", ag: "Bersagli a terra", surv: "Survivability", survD: "% di sortite in cui sei rientrato alla base", pos: "{n}° in squadriglia", ac: "Velivolo più volato", role: "Ruolo più svolto", of: "{n} sortite su {t}", nS: "{n} sortite", greenie: "Greenie · ultimi appontaggi", lands: "Atterraggi · ultimi", helis: "Elicotteri · ultimi atterraggi", avg: "media {v}" },
  en: { title: "Flight statistics", all: "All flight statistics ↓", sorties: "Sorties", hours: "Flight hours", aa: "Aircraft shot down", ag: "Ground targets", surv: "Survivability", survD: "% of sorties you came back to base from", pos: "{n}th in the squadron", ac: "Most flown aircraft", role: "Most flown role", of: "{n} of {t} sorties", nS: "{n} sorties", greenie: "Greenie · last passes", lands: "Landings · last", helis: "Helicopters · last landings", avg: "average {v}" },
};
const nf = (v: number, lang: L) => v.toLocaleString(lang === "en" ? "en-GB" : "it-IT", { maximumFractionDigits: 1 });
const posText = (n: number, lang: L) => (lang === "en" ? `${posLabel(n, "en")} in the squadron` : T.it.pos.replace("{n}", String(n)));

export function PilotSummary({ log, pilotId, lang, last = 10 }: { log: FlightLog; pilotId: string; lang: L; last?: number }) {
  const L = T[lang];
  const p = log.pilots.findIndex((x) => x.id === pilotId);
  if (p < 0 || !log.sorties.some((s) => s.p === p)) return null;
  const t = totals(log, p, last);
  const tile = (v: string, label: string, key: "sorties" | "hours" | "aa" | "ag" | "survivability", sub?: string) => {
    const r = totalRank(log, p, key, last);
    return (
      <div key={key}><b>{v}</b><span>{label}</span>
        <em className={`rk${r && r <= 3 ? " pod" : ""}`}>{sub ?? (r ? `${r <= 3 ? "★ " : ""}${posText(r, lang)}` : "—")}</em>
      </div>
    );
  };
  const ac = byKey(log, p, "ac")[0];
  const role = byKey(log, p, "task").filter((x) => x.key !== "—")[0];
  const passes = log.passes.filter((x) => x.p === p).sort((a, b) => ord(b) - ord(a)).slice(0, 6);
  // Runway landings and helicopter landings in separate boxes (Tommy 11/12: helicopters have their own board).
  const mineL = (log.landings ?? []).filter((x) => x.p === p && !x.heli), mineH = (log.landings ?? []).filter((x) => x.p === p && x.heli);
  const lands = [...mineL].sort((a, b) => ord(b) - ord(a)).slice(0, 6), helis = [...mineH].sort((a, b) => ord(b) - ord(a)).slice(0, 6);
  const lAvg = landingAvg(mineL, last), hAvg = landingAvg(mineH, last);
  return (
    <div className="flysum">
      <div className="flyh"><h3>{L.title}</h3><a href="#statistiche-volo">{L.all}</a></div>
      <div className="kpi">
        {tile(String(t.sorties), L.sorties, "sorties")}
        {tile(nf(t.hours, lang), L.hours, "hours")}
        {tile(nf(t.aa, lang), L.aa, "aa")}
        {tile(nf(t.ag, lang), L.ag, "ag")}
        {tile(`${t.survivability}%`, L.surv, "survivability", L.survD)}
      </div>
      <div className="fly2">
        {ac && <div><span className="l">{L.ac}</span><b>{ac.key}</b><small>{L.nS.replace("{n}", String(ac.sorties))} · {nf(ac.hours, lang)} h</small></div>}
        {role && <div><span className="l">{L.role}</span><b title={taskText(role.key, lang) || undefined}>{taskCode(role.key)}</b><small>{L.of.replace("{n}", String(role.sorties)).replace("{t}", String(t.sorties))}</small></div>}
        {passes.length > 0 && <div><span className="l">{L.greenie}</span><span className="gmini">{[...passes].reverse().map((x) => <GSquare key={x.id} p={x} />)}</span>{t.gpa !== null && <small>{L.avg.replace("{v}", nf(t.gpa, lang))}</small>}</div>}
        {lands.length > 0 && <div><a className="l" href={`/${lang}/squadriglia/greenie?t=atterraggi`}>{L.lands}</a><span className="gmini">{[...lands].reverse().map((x) => <LRound key={x.id} l={x} />)}</span>{lAvg !== null && <small>{L.avg.replace("{v}", nf(lAvg, lang))}</small>}</div>}
        {helis.length > 0 && <div><a className="l" href={`/${lang}/squadriglia/greenie?t=elicotteri`}>{L.helis}</a><span className="gmini">{[...helis].reverse().map((x) => <LHex key={x.id} l={x} />)}</span>{hAvg !== null && <small>{L.avg.replace("{v}", nf(hAvg, lang))}</small>}</div>}
      </div>
    </div>
  );
}
