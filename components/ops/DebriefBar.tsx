"use client";
// Red bar under the menu on the Operazioni pages while a debrief of mine is missing
// (no deadline: it stays until someone of the flight writes it). Tommy 6/12/2026.
import { useEffect, useState } from "react";
import { useMe } from "../Zone";
import { useHdr } from "./useHdr";

export function DebriefBar({ lang }: { lang: string }) {
  const me = useMe();
  useHdr();
  const [list, setList] = useState<{ event: string; title: string; flight: string }[]>([]);
  useEffect(() => { if (me) fetch("/api/zone/debrief?pending=1", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).then(setList).catch(() => {}); }, [me]);
  if (!list.length) return null;
  const first = list[0];
  return (
    <a className="debbar" href={`/${lang}/operazioni/${first.event}#debrief`}>
      <b>⚠ {lang === "en" ? "You still have to complete a debrief" : "Devi ancora completare il debrief"}</b>
      <i className="debm">{lang === "en" ? "⚠ Debrief to complete" : "⚠ Debrief da completare"}{list.length > 1 ? ` (${list.length})` : ""} · <em>{lang === "en" ? "open" : "apri"} →</em></i>
      <span>{first.title}{list.length > 1 ? ` (+${list.length - 1})` : ""} · {lang === "en" ? "click here" : "clicca qui"} →</span>
    </a>
  );
}
