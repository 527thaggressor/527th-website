"use client";
import { useState } from "react";
import { subscribeLinks } from "@/lib/ical";

type T = { title: string; lead: string; jatf: string; google: string; apple: string; outlook: string; copy: string; copied: string; note: string };

// Operazioni: subscribe to the squadron calendar from Google, Apple or Outlook.
// One feed (webcal://…/calendario.ics): new events, changes and cancellations arrive by themselves.
export function CalendarSubscribe({ site, lang, t }: { site: string; lang: string; t: T }) {
  const [jatf, setJatf] = useState(false);
  const [ok, setOk] = useState(false);
  const q = [jatf ? "jatf=1" : "", lang === "en" ? "lang=en" : ""].filter(Boolean).join("&");
  const l = subscribeLinks(site, `/calendario.ics${q ? `?${q}` : ""}`);
  return (
    <details className="calsub">
      <summary className="btn s o">📅 {t.title}</summary>
      <div className="calsub-body">
        <p className="meta">{t.lead}</p>
        <label className="chip"><input type="checkbox" checked={jatf} onChange={(e) => setJatf(e.target.checked)} /> {t.jatf}</label>
        <div className="calsub-btns">
          <a className="btn s" href={l.google} target="_blank" rel="noopener noreferrer">{t.google}</a>
          <a className="btn s" href={l.webcal}>{t.apple}</a>
          <a className="btn s o" href={l.outlook} target="_blank" rel="noopener noreferrer">{t.outlook}</a>
          <button type="button" className="btn s o" onClick={() => navigator.clipboard?.writeText(l.https).then(() => { setOk(true); setTimeout(() => setOk(false), 2000); })}>{ok ? t.copied : t.copy}</button>
        </div>
        <small className="meta">{t.note}</small>
      </div>
    </details>
  );
}
