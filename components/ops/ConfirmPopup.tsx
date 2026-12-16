"use client";
// «Iscrizione confermata» (Tommy 16/12/2026, anteprima popup-v6): shown after taking a seat.
// Site font, no stamp, no screen effects; the ATO line of the seat on top of the summary.
import type { SquadEvent } from "@/lib/data";
import type { Lang } from "@/lib/i18n";
import type { ExtraFlight } from "@/lib/db/signups";
import { seatInfo, dtg } from "@/lib/ato";
import { EV_TX } from "./event-text";

export function ConfirmPopup({ ev, lang, flights, flightKey, slot, pilot, onClose }: { ev: SquadEvent; lang: Lang; flights: ExtraFlight[]; flightKey: string; slot: number; pilot: string; onClose: () => void }) {
  const E = EV_TX[lang];
  const s = seatInfo(ev, flights, flightKey, slot);
  if (!s) return null;
  const start = Date.parse(ev.date);
  const when = new Date(start).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const meet = new Date(start - 15 * 60_000).toISOString().slice(11, 16).replace(":", "") + "Z";
  const brief = ev.op?.files.find((f) => f.slot === "brief") ?? ev.op?.files.find((f) => f.slot?.startsWith("brief"));
  const up = (x: string) => x.toUpperCase();
  return (
    <div className="opmodal" role="dialog" aria-modal onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cfpop">
        <div className="cftop"><span>527TH AGGRESSOR SQUADRON · FLIGHT OPS</span><span>MSG {dtg(Date.now(), false)}</span></div>
        <div className="cfhead"><img src="/img/patch.webp" alt="" /><div><h2>{E.cTitle}</h2><p>{up(ev.title)}</p></div></div>
        <pre className="cfato">{s.lines.join("\n")}</pre>
        <dl className="cftab">
          <div><dt>{E.cPilot}</dt><dd>{pilot}</dd></div>
          <div><dt>{E.cFlight}</dt><dd>{up(s.flight)}{s.lead ? ` · ${E.lead}` : ""}</dd></div>
          <div><dt>{E.cAc}</dt><dd>{s.aircraft}</dd></div>
          <div><dt>{E.cTask}</dt><dd>{s.task}{s.task2 ? ` / ${s.task2}` : ""}{s.objective ? ` · ${s.objective}` : ""}</dd></div>
          {s.pack && <div><dt>{E.cPack}</dt><dd>{up(s.pack)}{s.mc ? ` · ${(s.mcMe ? E.mcYou : E.mc).replace("{f}", up(s.mc))}` : ""}</dd></div>}
          <div><dt>{E.cDate}</dt><dd>{up(when)} · {new Date(start).toISOString().slice(11, 16).replace(":", "")}Z</dd></div>
          <div><dt>{E.cMeet}</dt><dd>{E.cMeetV.replace("{t}", meet)}</dd></div>
        </dl>
        <ul className="cfnotes"><li>{E.cNote1}</li>{brief && <li>{E.cNote2}</li>}</ul>
        <div className="cfbtn">
          <a className="btn s o" href={`/api/events/${ev.id}/ics?lang=${lang}`}>📅 {E.cal}</a>
          {brief && <a className="btn s o" href={`/api/events/${ev.id}/file?f=${encodeURIComponent(brief.id)}&inline=1`} target="_blank" rel="noopener noreferrer">{E.brief}</a>}
          <button type="button" className="btn s" onClick={onClose}>{E.ok}</button>
        </div>
      </div>
    </div>
  );
}
