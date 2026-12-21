"use client";
import Link from "next/link";
import type { EventType } from "@/lib/data";
import { useMe } from "./Zone";
import { OpWizard } from "./ops/OpWizard";

type T = ReturnType<typeof import("@/lib/zone").zt>;
export const STAFF = ["officer", "warrant"];

/** Button to the wizard, shown only to officers and warrants (Operazioni and Zona Aggressors). */
export function NewEventButton({ lang, label }: { lang: string; label: string }) {
  const me = useMe();
  return <Link className="btn s newev" href={`/${lang}/operazioni/nuovo`} hidden={!me || !STAFF.includes(me.level)}>+ {label}</Link>;
}

// Crea evento (v2, components/ops/OpWizard.tsx): officers and warrants.
export function EventWizard({ t, lang, site }: { t: T; lang: "it" | "en"; types?: Record<EventType, string>; site: string }) {
  return <OpWizard lang={lang} site={site} labels={{ copy: t.copy, copied: t.copied, post: t.post, note: t.embedNote, staffOnly: t.staffOnly }} />;
}
