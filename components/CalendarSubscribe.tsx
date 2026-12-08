"use client";
import { useEffect, useState } from "react";
import { subscribeLinks } from "@/lib/ical";

type T = { title: string; lead: string; jatf: string; google: string; apple: string; outlook: string; copy: string; copied: string; note: string; personal: string; apple15: string; google15: string };

// Subscribe to the squadron calendar from Google, Apple or Outlook. Signed in,
// the link is personal: the same calendar, plus a reminder 15 minutes before
// the events you signed up for. New events, changes and cancellations arrive by themselves.
export function CalendarSubscribe({ site, lang, t, open = false }: { site: string; lang: string; t: T; open?: boolean }) {
  const [jatf, setJatf] = useState(false);
  const [ok, setOk] = useState(false);
  const [mine, setMine] = useState<string | null>(null);
  useEffect(() => { fetch("/api/zone/calendar").then((r) => (r.ok ? r.json() : null)).then((j) => j?.path && setMine(j.path)).catch(() => {}); }, []);
  const q = [jatf ? "jatf=1" : "", lang === "en" ? "lang=en" : ""].filter(Boolean).join("&");
  const l = subscribeLinks(site, `${mine ?? "/calendario.ics"}${q ? `?${q}` : ""}`);
  const body = (
    <div className={open ? "calsub-body inline" : "calsub-body"}>
      <p className="meta">{t.lead}</p>
      {mine && <p className="meta ok">{t.personal}</p>}
      <label className="chip"><input type="checkbox" checked={jatf} onChange={(e) => setJatf(e.target.checked)} /> {t.jatf}</label>
      <div className="calsub-btns">
        <a className="btn s" href={l.google} target="_blank" rel="noopener noreferrer">{t.google}</a>
        <a className="btn s" href={l.webcal}>{t.apple}</a>
        <a className="btn s o" href={l.outlook} target="_blank" rel="noopener noreferrer">{t.outlook}</a>
        <button type="button" className="btn s o" onClick={() => navigator.clipboard?.writeText(l.https).then(() => { setOk(true); setTimeout(() => setOk(false), 2000); })}>{ok ? t.copied : t.copy}</button>
      </div>
      {mine && <ul className="calsub-tips"><li>{t.apple15}</li><li>{t.google15}</li></ul>}
      <small className="meta">{t.note}</small>
    </div>
  );
  if (open) return <section className="calsub-prof"><h2 className="disp sub">📅 {t.title}</h2>{body}</section>;
  return <details className="calsub" data-guide="ops/sub"><summary className="btn s o">📅 {t.title}</summary>{body}</details>;
}
