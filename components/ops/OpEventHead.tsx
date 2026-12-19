// Head of a v2 event page: type, date, map and mission, cover (always whole, up to
// 16:9, blurred fill), short intro, "Mod in uso" (yellow label + box), the last
// "Aggiornato" line (48 h) and the calendar links.
import type { SquadEvent } from "@/lib/data";
import { mapName, PARTICIPANT_ROLES } from "@/lib/dcs";
import type { Lang } from "@/lib/i18n";
import { opsT } from "@/lib/ops-text";
import { KIND_COLORS, endsAt } from "@/lib/ops";
import { When } from "../When";
import { OpsGuide } from "../guide/OpsGuide";
import { CoverZoom } from "./CoverZoom";
import { TranslateScope, TranslateBar, Tr } from "./Translate";
import { eventTexts } from "@/lib/translate";
import { DKS_TX } from "./dks-text";

const TX = {
  it: { openTo: "Aperto a", all: "tutti", mods: "Mod in uso", updated: "Aggiornato", ago: "", cancelled: "ANNULLATO", addCal: "Aggiungi al calendario", meetPlace: "Dove", duration: "Durata", none: "non specificata", camp: "Campagna", intel: "Intel della campagna", done: "Missione conclusa", inTime: "IN MISSIONE" },
  en: { openTo: "Open to", all: "everyone", mods: "Mods in use", updated: "Updated", ago: "", cancelled: "CANCELLED", addCal: "Add to calendar", meetPlace: "Where", duration: "Duration", none: "not given", camp: "Campaign", intel: "Campaign Intel", done: "Mission over", inTime: "MISSION TIME" },
};

export function OpEventHead({ e, lang, google, ics }: { e: SquadEvent; lang: Lang; google: string; ics: string }) {
  const op = e.op!;
  const T = opsT(lang), L = TX[lang];
  const last = [...op.changes].reverse()[0];
  const recent = last && Date.now() - Date.parse(last.at) < 48 * 3600_000;
  const over = Date.now() >= endsAt(e.date, op.hours);
  const dur = `${op.hours ? `${String(op.hours).replace(".5", ",5")} h` : `${L.duration.toLowerCase()} ${L.none}`}`;
  const DX = DKS_TX[lang], dks = op.dks;
  const ago = (iso?: string) => { if (!iso) return ""; const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000)); return m < 1 ? (lang === "en" ? "just now" : "ora") : m < 120 ? (lang === "en" ? `${m} min ago` : `${m} min fa`) : new Date(iso).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" }); };
  const pill = (t: string, c = "a") => <span key={t} className={`opl ${c}`}>{t.toUpperCase()}</span>;
  return (
    <TranslateScope src={eventTexts(e)}>
    <header className="ophead" data-guide="event/head">
      <div className="ophead-txt">
        <p className="opkind">
          <span className="tag" style={{ background: KIND_COLORS[op.kind], color: "#111" }}>{T.kinds[op.kind]}</span>
          {op.campaign && <a className="tag o" href={`/${lang}/operazioni/intel/${encodeURIComponent(op.campaign.name)}`}>{op.campaign.name} · Day {op.campaign.day}</a>}
          {dks && <span className="dks-tag">{DX.tag}</span>}
          {op.mods.length > 0 && <span className="modtag" tabIndex={0}>{L.mods} ({op.mods.length})<span className="modpop">{op.mods.map((m) => <span key={m.name}>{m.name}{m.info ? ` · ${m.info}` : ""}</span>)}</span></span>}
        </p>
        <h1 className="disp page">{e.cancelled && <span className="tag no">{L.cancelled}</span>} {(() => {
          // "Campagna - Day N": the Day always on its own line, a bit smaller (Tommy 19/12).
          const m = e.title.match(/^(.+?) - (Day \d+.*)$/);
          return m ? <><Tr k="title">{m[1]}</Tr><span className="dayl">{m[2]}</span></> : <Tr k="title">{e.title}</Tr>;
        })()}{e.test && <span className="ttag" title={lang === "en" ? "Test event: not counted in statistics, attendance or medals" : "Evento di test: non conta per statistiche, presenze e medagliere"}>TEST</span>}</h1>
        {lang === "en" && <TranslateBar />}
        <p className="opwhen"><When iso={e.date} lang={lang} /> · {dur}{e.theatre ? ` · ${mapName(e.theatre, lang)}` : ""}{over && !e.cancelled ? <span className="tag done">{L.done}</span> : null}</p>
        {dks && <p className="meta dksmeta">{[dks.server, dks.synced ? DX.synced.replace("{t}", ago(dks.synced)) : ""].filter(Boolean).join(" · ")}{(dks.server || dks.synced) ? " · " : ""}<a className="dks-link" href={dks.link} target="_blank" rel="noopener noreferrer">{DX.openOn}</a>{dks.view && <> · <a className="dks-link" href={dks.view} target="_blank" rel="noopener noreferrer">{DX.kneeboard}</a></>}</p>}
        {dks?.gone && !e.cancelled && <p className="warn">⚠ {DX.gone}</p>}
        {op.jatfUrl && <p className="meta"><a className="dks-link" href={op.jatfUrl} target="_blank" rel="noopener noreferrer">{lang === "en" ? "Event on the JATF site ↗" : "Evento sul sito JATF ↗"}</a></p>}
        {op.kind !== "meeting" && <p className="opl-row">
          {op.coals.length > 1 ? <>{pill(T.coal.blue, "b")}<span className="vs">vs</span>{pill(T.coal.red, "r")}</> : pill(T.coal.blue, "b")}
          {op.missionKind && pill(op.missionKind)}{op.era && pill(T.era[op.era])}{(op.wx ?? []).map((w) => pill(T.wx[w]))}
          {op.inTime && <span className="opl a">🕓 {op.inTime} {L.inTime}</span>}
          {(() => { const names = (e.access ?? []).map((id) => PARTICIPANT_ROLES.find((r) => r[0] === id)?.[lang === "en" ? 2 : 1]).filter(Boolean); return <span className="opl a">{L.openTo}: {names.length ? names.join(" · ") : L.all}</span>; })()}
        </p>}
        {e.brief && <p className="lead brief"><Tr k="brief">{e.brief}</Tr></p>}
        {op.mods.length > 0 && <div className="modbox"><b>{L.mods}</b><ul>{op.mods.map((m) => <li key={m.name}>{m.name}{m.info && <> · {/^https?:\/\//.test(m.info) ? <a href={m.info} target="_blank" rel="noopener noreferrer">{m.info}</a> : <span className="meta">{m.info}</span>}</>}</li>)}</ul></div>}
        {recent && <p className="opupd"><b>{L.updated}</b> · {new Date(last.at).toLocaleString(lang === "en" ? "en-GB" : "it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" })} · <Tr k="upd">{last.text}</Tr></p>}
      </div>
      <div className="opside">
        {e.image && <CoverZoom src={e.image} alt={e.title} />}
        <div className="opact">
          <details className="calmenu"><summary className="btn s">📅 {L.addCal} ▾</summary><div><a href={google} target="_blank" rel="noopener noreferrer">Google Calendar</a><a href={ics}>iCal (Apple, Outlook)</a></div></details>
          <OpsGuide lang={lang} host={false} topic={over && !e.cancelled ? "after" : "event"} label={lang === "en" ? "Guide" : "Guida"} />
        </div>
      </div>
    </header>
    </TranslateScope>
  );
}
