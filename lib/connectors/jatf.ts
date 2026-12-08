import { JATF_API, jatfEvents } from "../jatf.ts";
import { JATF_SNAPSHOT } from "../jatf-snapshot.ts";
import type { ExternalEvent } from "../ics.ts";
import { now, probe, type Connector } from "./types.ts";

async function bookings() {
  const r = await fetch(JATF_API, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  const j = (await r.json()) as { ok?: boolean; bookings?: Parameters<typeof jatfEvents>[0] };
  if (!j?.ok || !j.bookings) throw new Error("risposta non valida");
  return j.bookings;
}

// JATF calendar (their Apps Script web app): confirmed missions.
export const jatf: Connector<ExternalEvent> = {
  id: "jatf", label: "Calendario JATF", kind: "data", env: [],
  fallback: "Copia del calendario salvata nel codice (lib/jatf-snapshot.ts)",
  en: { label: "JATF calendar", fallback: "Copy of the calendar kept in the code (lib/jatf-snapshot.ts)" }, table: "snapshots (jatf)",
  async pull() {
    try { return { records: jatfEvents(await bookings()), live: true, at: now() }; }
    catch (e) { return { records: jatfEvents(JATF_SNAPSHOT), live: false, at: now(), error: e instanceof Error ? e.message : "errore" }; }
  },
  check: () => probe(async () => `${jatfEvents(await bookings()).length} missioni confermate`),
};
