"use client";
// Zona Aggressors › La mia Greenie: the signed-in pilot's own board and trend.
import { useMe } from "@/components/Zone";
import type { FlightLog } from "@/lib/flight-log";
import type { Params } from "@/lib/stats-params";
import { MyGreenie } from "./MyGreenie";

export function ZoneGreenie({ log, lang, params }: { log: FlightLog; lang: "it" | "en"; params: Params }) {
  const me = useMe();
  if (!me) return null;
  return <MyGreenie log={log} me={me.id} lang={lang} params={params} />;
}
