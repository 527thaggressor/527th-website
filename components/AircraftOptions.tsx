import { AIRCRAFT_GROUPS } from "@/lib/dcs";
/** Every DCS module (plus mods) as grouped <option>s. */
export function AircraftOptions({ lang = "it" }: { lang?: string }) {
  return <>{AIRCRAFT_GROUPS.map((g) => <optgroup key={g.id} label={lang === "en" ? g.en : g.it}>{g.list.map((a) => <option key={a}>{a}</option>)}</optgroup>)}</>;
}
