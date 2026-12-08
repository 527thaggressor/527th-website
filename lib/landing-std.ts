// Per-aircraft landing standards (Landing Board, Tommy 8/12/2026; preview
// 15-standard-velivoli-v4): AoA window (degrees), highest pitch on the ground and the
// right rate at the contact (ft/min). Shown and changeable in Standard e parametri.
/** Per-aircraft standard (Standard e parametri › Atterraggi per velivolo). */
export type LandingStd = { key: string; it: string; aoa?: [number, number]; pitch?: number; rate: [number, number]; src: "g" | "y" | "r"; note: string };

/** Values from the preview 15-standard-velivoli-v4 (Tommy 8/12): Chuck's guides, the DCS
 *  manuals and the forum. Units-only gauges (F-4E, A-10) are not judged on AoA until the
 *  conversion to degrees is calibrated on a recorder's Tacview. */
export const LANDING_STD: (LandingStd & { re: RegExp })[] = [
  { key: "F-16C", it: "F-16C", re: /F-16/, aoa: [11, 13], pitch: 12, rate: [120, 360], src: "g", note: "Procedura F-16: 11° in avvicinamento, al contatto fino a 13°" },
  { key: "F-15", it: "F-15C / F-15E", re: /F-15/, aoa: [10, 12], pitch: 12, rate: [120, 360], src: "g", note: "Chuck: on speed 20–22 unità (≈ gradi + 10)" },
  { key: "F-4E", it: "F-4E", re: /F-4/, pitch: 12, rate: [300, 600], src: "g", note: "Chuck + Heatblur: 19,2 unità; gradi da tarare" },
  { key: "A-10", it: "A-10A / A-10C / C II", re: /A-10/, pitch: 12, rate: [300, 500], src: "g", note: "Indexer a 20 unità; planata a −500 ft/min senza richiamata" },
  { key: "M-2000C", it: "Mirage 2000C", re: /2000/, aoa: [13.5, 14.5], pitch: 15, rate: [120, 360], src: "g", note: "Manuale: 14° ± 0,5°" },
  { key: "AJS-37", it: "Viggen", re: /Viggen|AJS/, aoa: [10, 12], pitch: 16, rate: [300, 580], src: "g", note: "Chuck: AoA massimo 12°, rateo fino a 2,96 m/s" },
  { key: "JF-17", it: "JF-17", re: /JF-17/, aoa: [9, 11], pitch: 12, rate: [120, 360], src: "g", note: "Chuck: on speed circa 10°" },
  { key: "Su-27", it: "Su-27 / J-11A", re: /Su-27|J-11/, aoa: [9, 12], pitch: 14, rate: [150, 450], src: "y", note: "Forum: max 14° a terra" },
  { key: "MiG-29", it: "MiG-29", re: /MiG-29/, aoa: [8, 11], pitch: 12, rate: [150, 450], src: "y", note: "Forum: planata 7–8°, al contatto ~10°" },
  { key: "Su-25", it: "Su-25 / Su-25T", re: /Su-25/, rate: [200, 400], src: "y", note: "Forum: contatto a 1–2 m/s" },
  { key: "MiG-21", it: "MiG-21bis", re: /MiG-21/, rate: [150, 450], src: "r", note: "Chuck: niente AoA; finale 5 m/s" },
  { key: "Mirage F1", it: "Mirage F1", re: /F1/, aoa: [9, 11], pitch: 13, rate: [300, 550], src: "g", note: "Chuck: incidenza 10° fino al contatto" },
  { key: "F-5E", it: "F-5E", re: /F-5/, rate: [120, 400], src: "y", note: "Chuck: on speed sull'indexer, valore non scritto" },
  { key: "Jet anni '50", it: "F-86F / MiG-15 / MiG-19", re: /F-86|MiG-15|MiG-19/, rate: [120, 360], src: "r", note: "AoA non indicato" },
  { key: "F/A-18C", it: "F/A-18C", re: /F\/A-18|FA-18/, aoa: [7.4, 8.8], pitch: 12, rate: [200, 600], src: "g", note: "Manuale DCS: on speed 8,1°" },
  { key: "F-14", it: "F-14A / F-14B", re: /F-14/, aoa: [9.4, 11.3], pitch: 12, rate: [200, 600], src: "g", note: "Chuck: 15 unità (14–16) ≈ 10,4°" },
  { key: "Su-33", it: "Su-33", re: /Su-33/, aoa: [9, 12], pitch: 14, rate: [200, 600], src: "y", note: "Come Su-27 per la coda" },
  { key: "AV-8B", it: "AV-8B (convenzionale)", re: /AV-8|Harrier/, aoa: [10, 12], rate: [200, 400], src: "g", note: "Pocket guide: CL a 10–12°" },
  { key: "Addestratori", it: "L-39, C-101, MB-339, Hawk, Yak-52", re: /L-39|C-101|MB-339|Hawk|Yak-52/, rate: [120, 360], src: "r", note: "Si giudicano rateo, punto di contatto e allineamento" },
  { key: "C-130J", it: "C-130J", re: /C-130/, rate: [120, 360], src: "r", note: "" },
  { key: "Warbird", it: "Warbird (ruotino di coda)", re: /P-51|P-47|Spitfire|Bf.?109|Fw.?190|Mosquito|I-16|TF-51|Yak-?52/, rate: [60, 300], src: "y", note: "Pitch atteso = assetto a 3 punti" },
  { key: "Elicotteri", it: "Elicotteri", re: /AH-64|UH-1|UH-60|AH-6|MH-6|Ka-50|Mi-24|Mi-8|Gazelle|SA342|OH-?58|CH-47/, rate: [60, 240], src: "g", note: "Niente AoA; rateo e velocità al contatto" },
];
const JET_DEFAULT: LandingStd = { key: "Altri", it: "Altri velivoli", rate: [120, 400], src: "r", note: "Valori di categoria" };
export const stdOf = (ac: string): LandingStd => LANDING_STD.find((s) => s.re.test(ac)) ?? JET_DEFAULT;

