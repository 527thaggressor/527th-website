"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { EventType } from "@/lib/data";
import { useMe } from "./Zone";
import { When } from "./When";
import { OpWizard } from "./ops/OpWizard";

type T = ReturnType<typeof import("@/lib/zone").zt>;
export const STAFF = ["officer", "warrant"];

/** Button to the wizard, shown only to officers and warrants (Operazioni and Zona Aggressors). */
export function NewEventButton({ lang, label }: { lang: string; label: string }) {
  const me = useMe();
  return <Link className="btn s newev" href={`/${lang}/zona/nuovo-evento`} hidden={!me || !STAFF.includes(me.level)}>+ {label}</Link>;
}

type SiteEv = { id: string; published: boolean; cancelled?: boolean; title: string; date: string; by: string | null };
type DbT = T["db"];
/** Events made on the site, drafts too (officers and warrants, in Iscrizioni agli eventi). */
export function SiteEvents({ t, lang }: { t: DbT; lang: string }) {
  const me = useMe();
  const [list, setList] = useState<SiteEv[] | null>(null);
  const staff = !!me && STAFF.includes(me.level);
  const load = () => fetch("/api/zone/events", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).then(setList).catch(() => setList([]));
  useEffect(() => { if (staff) load(); }, [staff]);
  if (!staff || !list) return null;
  const cancel = async (id: string, cancelled: boolean) => {
    await fetch("/api/zone/events", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, cancelled }) });
    load();
  };
  const del = async (id: string) => {
    if (!confirm(t.evDelSure)) return;
    await fetch(`/api/zone/events?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    load();
  };
  return (
    // Closed at first: the list grows with every event (Tommy 14/12/2026).
    <details className="siteev foldh">
      <summary>{t.evList} <span className="fold-n">{list.length}</span></summary>
      {!list.length && <p className="meta">{t.evNone}</p>}
      <ul>{list.map((e) => (
        <li key={e.id}>
          <span className={e.cancelled ? "tag no" : e.published ? "tag yes" : "tag"}>{e.cancelled ? t.evCancelled : e.published ? t.evPub : t.evDraft}</span>
          <b>{e.title}</b> <When iso={e.date} lang={lang} />{e.by && <small className="meta"> · {e.by}</small>}
          <span className="sevact">
            <Link className="btn s o" href={`/${lang}/zona/nuovo-evento?id=${encodeURIComponent(e.id)}`}>{t.evEdit}</Link>
            {e.published && <button type="button" className="btn s o" onClick={() => cancel(e.id, !e.cancelled)}>{e.cancelled ? t.evRestore : t.evCancel}</button>}
            <button type="button" className="btn s o" onClick={() => del(e.id)}>{t.evDel}</button>
          </span>
        </li>
      ))}</ul>
    </details>
  );
}

// Crea evento (v2, components/ops/OpWizard.tsx): officers and warrants.
export function EventWizard({ t, lang, site }: { t: T; lang: "it" | "en"; types?: Record<EventType, string>; site: string }) {
  return <OpWizard lang={lang} site={site} labels={{ copy: t.copy, copied: t.copied, post: t.post, note: t.embedNote, staffOnly: t.staffOnly }} />;
}
