// Reads a Discord server nickname into modex + callsign.
// Pilot format:  "141 | {527th} ienatom"
// Cadet format:  "527 (C) | Moose"
// Anything else: shown with the full name and flagged for the admin panel.

export type ParsedNickname = {
  /** Personal modex ("141"), "CDT" for cadets, or null if not found. */
  modex: string | null;
  callsign: string;
  cadet: boolean;
  /** False when the nickname did not match a known format. */
  ok: boolean;
};

const PILOT = /^\s*(\d{1,4})\s*[|¦]\s*(?:\{[^}]*\}\s*)?(.+?)\s*$/;
const CADET = /^\s*527\s*\(\s*C\s*\)\s*[|¦]\s*(.+?)\s*$/i;

export function parseNickname(raw: string): ParsedNickname {
  const name = (raw ?? "").trim();
  const cadet = CADET.exec(name);
  if (cadet) return { modex: "CDT", callsign: cadet[1], cadet: true, ok: true };
  const pilot = PILOT.exec(name);
  if (pilot && pilot[2]) return { modex: pilot[1], callsign: pilot[2], cadet: false, ok: true };
  return { modex: null, callsign: name, cadet: false, ok: false };
}
