"use client";
// Foto e livree are managed from their own pages (Tommy 21/12/2026, revisione del sito n. 17): who has
// the right (officers and warrants) sees «Gestisci» in Media and in Livree, and «+ Carica livrea»
// next to each module of Livree. The management opens in place of the page (#gestisci); «Fine
// gestione» goes back. The pictures go straight from the browser to Google Drive.
import { lazy, Suspense, useEffect, useState } from "react";
import { useMe } from "@/components/Zone";
import { canSection } from "@/lib/admin-rights";

const MediaAdmin = lazy(() => import("./MediaAdmin").then((m) => ({ default: m.MediaAdmin })));
const TX = {
  it: { manage: "Gestisci", done: "Fine gestione", add: "+ Carica livrea" },
  en: { manage: "Manage", done: "Done", add: "+ Upload livery" },
};
const KEY = "gestisci";
/** #gestisci, or #gestisci=<module> to upload a livery of that module. */
const read = () => { const h = decodeURIComponent(location.hash.slice(1)); return h === KEY ? "" : h.startsWith(`${KEY}=`) ? h.slice(KEY.length + 1) : null; };

export function MediaManage({ lang, kind, children }: { lang: string; kind: "photo" | "livery"; children: React.ReactNode }) {
  const L = TX[lang === "en" ? "en" : "it"];
  const me = useMe();
  const can = !!me && canSection(me.level, "media");
  const [at, setAt] = useState<string | null>(null);
  useEffect(() => { const f = () => setAt(read()); f(); window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  const close = () => { history.replaceState(null, "", location.pathname); setAt(null); };
  if (!can || at === null) return <>
    {can && <p className="mmanage"><a className="btn s" href={`#${KEY}`}>{L.manage}</a></p>}
    {children}
  </>;
  return <>
    <p className="mmanage"><button type="button" className="btn s" onClick={close}>✓ {L.done}</button></p>
    <Suspense fallback={<p className="meta">…</p>}><MediaAdmin key={at} lang={lang} kind0={at ? "livery" : kind} module0={at || undefined} /></Suspense>
  </>;
}

/** «+ Carica livrea» next to a module of Livree. */
export function LiveryAdd({ lang, module }: { lang: string; module: string }) {
  const me = useMe();
  if (!me || !canSection(me.level, "media")) return null;
  return <a className="btn s o livadd" href={`#${KEY}=${encodeURIComponent(module)}`} onClick={() => window.scrollTo({ top: 0 })}>{TX[lang === "en" ? "en" : "it"].add}</a>;
}
