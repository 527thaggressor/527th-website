// Greenie Board look (Tommy 8/12, previews greenie-board v1–v4): the grade in the
// middle of the square, the wire small bottom-right, a black corner for night or
// Case III, DKS's gold border for the shit hot break, dashed and faded while the
// grade is only the automatic one. Colours darker than DKS's.
import type { Grade } from "./tacstats.ts";

export const GRADES: Grade[] = ["_OK_", "OK", "(OK)", "B", "---", "B---", "WO", "OWO", "C", "FD", "NH"];
export const GRADE_STYLE: Record<Grade, { bg: string; fg: string; it: string; en: string; pts: string }> = {
  "_OK_": { bg: "#0f6b37", fg: "#fff", it: "Perfetto", en: "Perfect", pts: "5" },
  OK: { bg: "#1d8f4a", fg: "#fff", it: "OK", en: "OK", pts: "4" },
  "(OK)": { bg: "#c99a1c", fg: "#1a1a1a", it: "Discreto", en: "Fair", pts: "3" },
  B: { bg: "#2f68b0", fg: "#fff", it: "Bolter", en: "Bolter", pts: "2,5" },
  "---": { bg: "#7a4b2a", fg: "#fff", it: "No grade", en: "No grade", pts: "2" },
  "B---": { bg: "#5e3a24", fg: "#fff", it: "Bolter no grade", en: "Bolter, no grade", pts: "2" },
  WO: { bg: "#5b6170", fg: "#fff", it: "Wave-off", en: "Wave-off", pts: "2 / 1" },
  OWO: { bg: "#454a57", fg: "#fff", it: "Wave-off proprio", en: "Own wave-off", pts: "2" },
  C: { bg: "#b3202e", fg: "#fff", it: "Cut", en: "Cut", pts: "0" },
  FD: { bg: "#3b4150", fg: "#cacaca", it: "Ponte occupato", en: "Foul deck", pts: "–" },
  NH: { bg: "#3b4150", fg: "#cacaca", it: "Senza gancio", en: "No hook", pts: "–" },
};
export const gradeLabel = (g: Grade) => (g === "---" ? "––" : g === "B---" ? "B––" : g === "_OK_" ? "OK" : g);
/** Carrier aircraft only for Top Hook and the board's aircraft menu (Tommy 8/12). */
export const CARRIER_AC = /F\/?A-18|FA-18|Hornet|F-14|Tomcat|AV-?8|Harrier|E-2|S-3|C-2|Rafale ?M|Su-33|MiG-29K|T-45|F-35C|A-4/i;
