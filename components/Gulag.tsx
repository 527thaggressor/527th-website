"use client";
// The Gulag for the detainee (Tommy, 10/12/2026; lib/gulag-core.ts): the banner in
// the Ops desk (pink tape with the mugshot placard) and the painted placard with a
// flip clock fixed in the bottom-right corner of every page. Nobody else sees them.
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMe } from "./Zone";
import { countdown, plateDate, releaseText } from "@/lib/gulag-core";

type G = { since: string; until: string } | null;
let gP: Promise<G> | null = null;
let gFor = "";
function useGulag() {
  const me = useMe();
  const [g, setG] = useState<G>(null);
  useEffect(() => {
    if (!me || me.level === "guest") { setG(null); return; }
    if (!gP || gFor !== me.id) { gFor = me.id; gP = fetch("/api/zone/gulag", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null); }
    let on = true;
    gP.then((v) => { if (on) setG(v); });
    return () => { on = false; };
  }, [me]);
  return { g, modex: me?.modex };
}

function Plate({ since, modex }: { since: string; modex?: string }) {
  return <span className="gplate"><small>527th Gulag · {plateDate(since)}</small><b>⛓ {modex ? `Detenuto ${modex}` : "Detenuto"}</b></span>;
}

const pad = (n: number) => String(n).padStart(2, "0");
function Flip({ until, en }: { until: string; en: boolean }) {
  const [now, setNow] = useState(0);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (!now) return null;
  const c = countdown(until, now);
  const cells: [string, string][] = [[pad(c.d), en ? "days" : "giorni"], [pad(c.h), en ? "hrs" : "ore"], [pad(c.m), "min"], [pad(c.s), en ? "sec" : "sec"]];
  return (
    <span className="gflip" aria-label={en ? "Release countdown" : "Conto alla rovescia del rilascio"}>
      {cells.map(([v, l]) => <span key={l}><b key={v}>{v}</b><i>{l}</i></span>)}
    </span>
  );
}

/** Ops desk: the pink tape with the placard and the days left (option 2, 10/12). */
export function GulagBar({ lang }: { lang: string }) {
  const { g, modex } = useGulag();
  if (!g) return null;
  return (
    <div className="gulbar" role="status">
      <Plate since={g.since} modex={modex} />
      <span className="cd">{releaseText(g.until, Date.now(), lang === "en")}</span>
    </div>
  );
}

/** Every page: the painted placard with the flip clock, bottom right (B3, 10/12). */
export function GulagCorner({ lang }: { lang: string }) {
  const { g, modex } = useGulag();
  if (!g) return null;
  return (
    <Link className="gcorner" href={`/${lang}/zona/plancia`} title={lang === "en" ? "Ops desk" : "Ops desk"}>
      <span className="gpaint"><Plate since={g.since} modex={modex} /><Flip until={g.until} en={lang === "en"} /></span>
    </Link>
  );
}
