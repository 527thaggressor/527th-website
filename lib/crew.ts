// Multicrew aircraft (Tommy 11/12): the Tacview writes only who sits at the controls
// (DCS2ACMI "Pilot=", never the back seat). The second seat comes from the server hook
// script (slot "<unitId>_2") or is set by hand in the Tacview name matching.
// Crew get sorties, hours, kills and losses like the pilot; never carrier or landing grades.

export type Seat = { it: string; en: string; max: number };

const SEATS: { re: RegExp; seat: Seat }[] = [
  { re: /^F-14/, seat: { it: "RIO", en: "RIO", max: 1 } },
  { re: /^F-4E/, seat: { it: "WSO", en: "WSO", max: 1 } },
  { re: /^F-15ESE|^F-15E\b/, seat: { it: "WSO", en: "WSO", max: 1 } },
  { re: /^AH-64/, seat: { it: "CPG", en: "CPG", max: 1 } },
  { re: /^Mi-24/, seat: { it: "Operatore", en: "Operator", max: 1 } },
  { re: /^UH-1H|^Mi-8|^CH-47/, seat: { it: "Copilota", en: "Copilot", max: 3 } },
  { re: /^L-39|^C-101|^MB-339|^Yak-52|^MiG-15bis|^T-45/, seat: { it: "Posto dietro", en: "Back seat", max: 1 } },
];

/** The second seat of a DCS type name ("F-14BU" → RIO), or null for a single seater. */
export function seatOf(dcsType: string): Seat | null {
  return SEATS.find((s) => s.re.test(dcsType))?.seat ?? null;
}


/** A seat's name for the pages, from the English one kept in the flight log. */
export function seatName(en: string, lang: string) {
  if (lang === "en") return en;
  return SEATS.find((s) => s.seat.en === en)?.seat.it ?? en;
}
