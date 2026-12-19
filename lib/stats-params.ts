// "Standard e parametri" (Pannello admin, Tommy 8/12/2026): the numbers the site
// judges and counts with. Each has its standard (the correct value, with where it
// comes from) and the value in use, which officers and warrants may change; a
// changed value shows in yellow with "Ripristina". Ranges are [min, max].

import { LANDING_STD, NOTE_EN, stdName } from "./landing-std.ts";
import { CIRCUIT_STD, CIRCUIT_NAME, CIRCUIT_ITEMS, type Family } from "./circuit-std.ts";

export type ParamGroup = "case1" | "case3" | "lso" | "land" | "landrw" | "heli" | "circuit" | "landac" | "aar" | "top" | "rank" | "gulag";
export type ParamDef = { id: string; group: ParamGroup; it: string; en: string; unit: string; std: number | [number, number]; src: string; tol?: string; min?: number; max?: number;
  /** How sure the standard is (landings by aircraft): g manual or Chuck, y forum or partial, r not found (category value). */ dot?: "g" | "y" | "r" };

export const PARAM_GROUPS: { id: ParamGroup; it: string; en: string }[] = [
  { id: "case1", it: "Circuito Case I", en: "Case I pattern" },
  { id: "case3", it: "Case III", en: "Case III" },
  { id: "lso", it: "LSO e appontaggi", en: "LSO and traps" },
  { id: "land", it: "Atterraggi · voto a punti", en: "Landings · points" },
  { id: "landrw", it: "Atterraggi · punto di contatto", en: "Landings · touchdown point" },
  { id: "heli", it: "Atterraggi in elicottero", en: "Helicopter landings" },
  { id: "circuit", it: "Circuito a vista (overhead)", en: "Visual circuit (overhead)" },
  { id: "landac", it: "Atterraggi per velivolo", en: "Landings by aircraft" },
  { id: "aar", it: "Rifornimenti in volo", en: "Air-to-air refuelling" },
  { id: "top", it: "Top Hook e Top Landing", en: "Top Hook and Top Landing" },
  { id: "rank", it: "Classifiche e record", en: "Rankings and records" },
  { id: "gulag", it: "Gulag", en: "Gulag" },
];

/** Sources and units in English (the table keeps the Italian text as written). */
const EN_TEXT: Record<string, string> = { "predefinito del sito": "site default", "regola del 527th": "527th rule", "JATF OM R04 §3.6 (initial a 350 kt)": "JATF OM R04 §3.6 (initial at 350 kt)", "DKS / Marina": "DKS / Navy", "Tommy 8/12": "Tommy 8/12",
  "misurato sui nostri Tacview e confrontato con DKS (8 cavi su 9 uguali)": "measured on our Tacviews and checked against DKS (8 wires out of 9 match)",
  "misurato sui nostri Tacview (classe Nimitz: circa 9°)": "measured on our Tacviews (Nimitz class: about 9°)", appontaggi: "traps",
  punti: "points", atterraggi: "landings", "come la Greenie Board": "as the Greenie Board", "come il Top Hook": "as the Top Hook", "Marina: a periodo (crociera / line period)": "Navy: by period (cruise / line period)", "manuale DCS / guida di Chuck": "DCS manual / Chuck's guide", "forum, da verificare": "forum, to be checked", "valore di categoria": "category value",
  "ICAO Annesso 14 (metà pista se più corta di 1800 m)": "ICAO Annex 14 (half the runway if shorter than 1800 m)", "Tommy 9/12": "Tommy 9/12", giorni: "days", "ILS: 1 dot = 0,35° glideslope, 1,25° localizer": "ILS: 1 dot = 0.35° glideslope, 1.25° localizer",
  "14 CFR 27.725 (limite del carrello ~500 ft/min)": "14 CFR 27.725 (landing gear limit ~500 ft/min)", "predefinito del sito, da tarare per velivolo": "site default, to be tuned by aircraft",
  "FAA Helicopter Flying Handbook (radente ~5°, normale 8–12°, ripido ~15°)": "FAA Helicopter Flying Handbook (shallow ~5°, normal 8–12°, steep ~15°)" };
export const paramEn = (s: string) => EN_TEXT[s] ?? NOTE_EN[s] ?? s.replace(/(\d),(\d)/g, "$1.$2");

export const PARAMS: ParamDef[] = [
  { id: "break", group: "case1", it: "Break", en: "Break", unit: "ft", std: 800, src: "CV NATOPS / P-1211", tol: "± 50" },
  { id: "downwind", group: "case1", it: "Sottovento", en: "Downwind", unit: "ft", std: 600, src: "P-1211", tol: "± 50" },
  { id: "abeam", group: "case1", it: "Sottovento: distanza dalla nave (abeam)", en: "Downwind: distance from the ship (abeam)", unit: "nm", std: [1, 1.5], src: "JATF OM R04 §3.6" },
  { id: "initialKt", group: "case1", it: "Velocità all'initial (3 nm dietro la nave, 800 ft)", en: "Speed at the initial (3 nm astern, 800 ft)", unit: "kt", std: 350, src: "JATF OM R04 §3.6", tol: "± 25" },
  { id: "breakKt", group: "case1", it: "Velocità alla break", en: "Speed at the break", unit: "kt", std: 350, src: "JATF OM R04 §3.6 (initial a 350 kt)", tol: "± 25" },
  { id: "shBreak", group: "case1", it: "Shit hot break: velocità minima all'inizio della break", en: "Shit hot break: minimum speed at the start of the break", unit: "kt", std: 450, src: "regola del 527th" },
  { id: "shG", group: "case1", it: "Shit hot break: G minimi in virata, in proporzione alla velocità (con 1%, a 500 kt servono 5 G)", en: "Shit hot break: minimum G in the turn, as % of the speed (500 kt × 1% = 5 G)", unit: "%", std: 1, src: "regola del 527th" },
  { id: "ninety", group: "case1", it: "Al 90°", en: "At the 90", unit: "ft", std: [450, 500], src: "JATF OM R04 §3.6" },
  { id: "fortyfive", group: "case1", it: "Al 45°", en: "At the 45", unit: "ft", std: [370, 400], src: "JATF OM R04 §3.6" },
  { id: "groove", group: "case1", it: "Groove", en: "Groove", unit: "s", std: [15, 18], src: "P-1211" },
  { id: "glide", group: "lso", it: "Glideslope", en: "Glideslope", unit: "°", std: 3.5, src: "P-1211", tol: "± 0,25" },
  { id: "gsTol", group: "lso", it: "Glideslope: scarto da (x) \"un po'\" e da x", en: "Glideslope: deviation for (x) \"a little\" and for x", unit: "°", std: [0.75, 1.5], src: "guida DCS Supercarrier (fuori da 1,5°)" },
  { id: "gsTol3", group: "lso", it: "Glideslope: scarto da _x_ \"molto\"", en: "Glideslope: deviation for _x_ \"very much\"", unit: "°", std: 2.7, src: "guida DCS Supercarrier (molto fuori da 2,7°)" },
  { id: "luTol", group: "lso", it: "Allineamento: scarto da (x) \"un po'\" e da x", en: "Lineup: deviation for (x) \"a little\" and for x", unit: "°", std: [1.2, 1.7], src: "guida DCS Supercarrier (fuori asse oltre 1,7°)" },
  { id: "luTol3", group: "lso", it: "Allineamento: scarto da _x_ \"molto\"", en: "Lineup: deviation for _x_ \"very much\"", unit: "°", std: 2.9, src: "guida DCS Supercarrier (molto fuori oltre 2,9°)" },
  { id: "aoaTol", group: "lso", it: "AoA: gradi fuori dalla finestra on speed per (x) e per x", en: "AoA: degrees outside the on-speed window for (x) and for x", unit: "°", std: [0.5, 0.8], src: "tarato sul voto DCS di Tommy 19/12 (6,5° = F, 7,1° niente)" },
  { id: "aoaTol3", group: "lso", it: "AoA: gradi fuori dalla finestra on speed per _x_", en: "AoA: degrees outside the on-speed window for _x_", unit: "°", std: 1.5, src: "predefinito del sito" },
  { id: "rampH", group: "lso", it: "Rampa: piedi sopra o sotto il glideslope per (x) e per x", en: "Ramp: feet above or below the glideslope for (x) and for x", unit: "ft", std: [8, 15], src: "predefinito del sito" },
  { id: "rampH3", group: "lso", it: "Rampa: piedi sopra o sotto il glideslope per _x_", en: "Ramp: feet above or below the glideslope for _x_", unit: "ft", std: 25, src: "predefinito del sito" },
  { id: "rampS", group: "lso", it: "Rampa: metri a destra o a sinistra dell'asse per (x) e per x", en: "Ramp: metres right or left of the centreline for (x) and for x", unit: "m", std: [4, 8], src: "predefinito del sito" },
  { id: "rampS3", group: "lso", it: "Rampa: metri a destra o a sinistra dell'asse per _x_", en: "Ramp: metres right or left of the centreline for _x_", unit: "m", std: 12, src: "predefinito del sito" },
  { id: "cutH", group: "lso", it: "Cut: piedi sotto il glideslope alla rampa", en: "Cut: feet below the glideslope at the ramp", unit: "ft", std: 12, src: "predefinito del sito" },
  { id: "cutS", group: "lso", it: "Cut: metri fuori asse alla rampa", en: "Cut: metres off the centreline at the ramp", unit: "m", std: 9, src: "predefinito del sito" },
  { id: "aoa", group: "lso", it: "AoA on speed (F/A-18C)", en: "On-speed AoA (F/A-18C)", unit: "°", std: 8.1, src: "NATOPS", tol: "6,7 – 9,1" },
  { id: "wires", group: "lso", it: "Cavi: distanza dalla rampa (1° – 4°, passo uguale)", en: "Wires: distance from the ramp (1st – 4th, evenly spaced)", unit: "m", std: [33, 84], src: "misurato sui nostri Tacview e confrontato con DKS (8 cavi su 9 uguali)" },
  { id: "angled", group: "lso", it: "Ponte angolato rispetto alla prua", en: "Angled deck from the bow", unit: "°", std: 9.7, src: "misurato sui nostri Tacview (classe Nimitz: circa 9°)" },
  { id: "platform", group: "case3", it: "Platform", en: "Platform", unit: "ft", std: 5000, src: "P-1211" },
  { id: "dirty", group: "case3", it: "Quota livellata fino all'intercetto (dopo il platform)", en: "Level height down to the intercept (after the platform)", unit: "ft", std: 1200, src: "P-1211 / JATF OM R04 §3.7" },
  { id: "dirtyNm", group: "case3", it: "Dirty-up: distanza dalla nave", en: "Dirty-up: distance from the ship", unit: "nm", std: 8, src: "JATF OM R04 §3.7 (P-1211: 10 nm)" },
  { id: "intercept", group: "case3", it: "Intercetto del glideslope", en: "Glideslope intercept", unit: "nm", std: 3, src: "P-1211" },
  // Landing Board · Atterraggi (Tommy 8/12): starts at 5, −0,5 a little out, −1,5 a lot, −1 big bounce.
  { id: "ldSlight", group: "land", it: "Voce un po' fuori finestra", en: "Item a little out of its window", unit: "punti", std: 0.5, src: "Tommy 8/12" },
  { id: "ldFar", group: "land", it: "Voce molto fuori finestra", en: "Item well out of its window", unit: "punti", std: 1.5, src: "Tommy 8/12" },
  { id: "ldBounce", group: "land", it: "Rimbalzone", en: "Big bounce", unit: "punti", std: 1, src: "Tommy 8/12" },
  { id: "ldBounceM", group: "land", it: "Rimbalzone: più alto di", en: "Big bounce: higher than", unit: "m", std: 1, src: "Tommy 8/12" },
  { id: "ldBounceS", group: "land", it: "Rimbalzone: più lungo di", en: "Big bounce: longer than", unit: "s", std: 1.5, src: "Tommy 19/12" },
  { id: "ldCrashFpm", group: "land", it: "Schianto, non atterraggio: rateo al contatto da", en: "A crash, not a landing: sink rate at the contact from", unit: "ft/min", std: 3000, src: "Tommy 17/12 (un atterraggio duro vero resta sotto ~1.500)" },
  { id: "ldRateTol", group: "land", it: "Rateo di discesa: \"un po'\" oltre il massimo fino a", en: "Rate: \"a little\" over the top up to", unit: "%", std: 50, src: "predefinito del sito" },
  { id: "ldAoaTol", group: "land", it: "AoA: \"un po'\" fuori finestra fino a", en: "AoA: \"a little\" out up to", unit: "°", std: 1.5, src: "predefinito del sito" },
  { id: "ldPitchTol", group: "land", it: "Assetto (pitch): \"un po'\" sopra il massimo fino a", en: "Pitch: \"a little\" over the top up to", unit: "°", std: 1, src: "predefinito del sito" },
  { id: "ldG", group: "land", it: "G al contatto: in finestra / un po' (oltre = molto)", en: "G at the contact: in window / a little (beyond = a lot)", unit: "G", std: [1.5, 2], src: "predefinito del sito, da tarare sui Tacview" },
  { id: "ldDrift", group: "land", it: "Deriva: in finestra / un po' (oltre = molto)", en: "Drift: in window / a little (beyond = a lot)", unit: "°", std: [3, 6], src: "predefinito del sito" },
  { id: "ldCl", group: "land", it: "Asse pista: in finestra / un po' (% di metà pista)", en: "Centreline: in window / a little (% of half the width)", unit: "%", std: [20, 40], src: "Tommy 9/12" },
  { id: "ldFormS", group: "land", it: "Atterraggio in formazione: contatti entro", en: "Formation landing: contacts within", unit: "s", std: 10, src: "Tommy 19/12" },
  { id: "ldFormM", group: "land", it: "Atterraggio in formazione: distanza massima tra i due velivoli nell'ultimo minuto in volo", en: "Formation landing: greatest distance between the two aircraft in the last minute in the air", unit: "m", std: 600, src: "Tommy 19/12" },
  { id: "ldFormX", group: "land", it: "Atterraggio in formazione: moltiplicatore delle fasce dell'asse (dal centro della propria metà)", en: "Formation landing: centreline bands multiplier (from the centre of one's own half)", unit: "×", std: 2, src: "Tommy 19/12" },
  { id: "ldCuFormS", group: "land", it: "Overhead in formazione: intervallo massimo tra due break consecutive", en: "Overhead in formation: longest interval between two consecutive breaks", unit: "s", std: 15, src: "Tommy 19/12" },
  { id: "ldDots", group: "land", it: "Ultimo miglio: in finestra / un po' (glideslope e localizer)", en: "Last mile: in window / a little (glideslope and localizer)", unit: "dot", std: [1, 2], src: "ILS: 1 dot = 0,35° glideslope, 1,25° localizer" },
  { id: "ldTdz", group: "landrw", it: "Touchdown zone dalla soglia (oltre = L)", en: "Touchdown zone from the threshold (beyond = L)", unit: "m", std: 900, src: "ICAO Annesso 14 (metà pista se più corta di 1800 m)" },
  // Bands of the touchdown point from the centre of the aiming point, by runway length (Tommy 9/12/2026, "Taratura pista ICAO").
  ...([["a", "< 800 m", 25, 25, 75, 100], ["b", "800–1199 m", 50, 50, 150, 150], ["c", "1200–2399 m", 50, 50, 150, 200], ["d", "≥ 2400 m", 75, 75, 225, 225]] as const).flatMap(([k, t, ob, oa, sh, lo]): ParamDef[] => [
    { id: `ldZob.${k}`, group: "landrw", it: `Piste ${t} · ottimale: prima dell'aiming point fino a`, en: `Runways ${t} · optimal: before the aiming point up to`, unit: "m", std: ob, src: "Tommy 9/12" },
    { id: `ldZoa.${k}`, group: "landrw", it: `Piste ${t} · ottimale: dopo l'aiming point fino a`, en: `Runways ${t} · optimal: past the aiming point up to`, unit: "m", std: oa, src: "Tommy 9/12" },
    { id: `ldZs.${k}`, group: "landrw", it: `Piste ${t} · un po' corto: prima dell'aiming point fino a (oltre = molto corto)`, en: `Runways ${t} · a little short: before the aiming point up to (beyond = well short)`, unit: "m", std: sh, src: "Tommy 9/12" },
    { id: `ldZl.${k}`, group: "landrw", it: `Piste ${t} · un po' lungo: dopo l'aiming point fino a (oltre = molto lungo)`, en: `Runways ${t} · a little long: past the aiming point up to (beyond = well long)`, unit: "m", std: lo, src: "Tommy 9/12" },
  ]),
  ...(["usaf", "navy"] as Family[]).flatMap((f) => CIRCUIT_ITEMS.filter((x) => CIRCUIT_STD[f][x.k]).map((x): ParamDef => (
    { id: `cu.${f}.${x.k}`, group: "circuit", it: `${CIRCUIT_NAME[f].it} · ${x.it}`, en: `${CIRCUIT_NAME[f].en} · ${x.en}`, unit: x.unit, std: CIRCUIT_STD[f][x.k]!, src: CIRCUIT_NAME[f].src }))),
  // Helicopters (Tommy 11/12/2026): in window / a little (beyond = a lot).
  { id: "hCrashFpm", group: "heli", it: "Schianto, non atterraggio: rateo al contatto da", en: "A crash, not a landing: sink rate at the contact from", unit: "ft/min", std: 2000, src: "Tommy 17/12 (limite del carrello ~500 ft/min)" },
  { id: "hRate", group: "heli", it: "Rateo al contatto: \"un po'\" oltre la finestra fino a (finestra in Atterraggi per velivolo)", en: "Sink rate: \"a little\" over the window up to (window in Landings by aircraft)", unit: "ft/min", std: 250, src: "14 CFR 27.725 (limite del carrello ~500 ft/min)" },
  { id: "hSlLat", group: "heli", it: "Scivolata di lato al contatto (media dell'ultimo secondo)", en: "Sideways slide at the contact (last second's average)", unit: "kt", std: [2, 4], src: "US Army ATM (TC 3-04.42)" },
  { id: "hSlBack", group: "heli", it: "Scivolata all'indietro al contatto", en: "Backward slide at the contact", unit: "kt", std: [1, 2], src: "US Army ATM (TC 3-04.42)" },
  { id: "hSlFwd", group: "heli", it: "Avanti al contatto, da hover", en: "Forward at the contact, from a hover", unit: "kt", std: [3, 6], src: "US Army ATM (TC 3-04.42)" },
  { id: "hRun", group: "heli", it: "Avanti al contatto, senza hover (running landing)", en: "Forward at the contact, without a hover (running landing)", unit: "kt", std: [17, 25], src: "FAA Helicopter Flying Handbook" },
  { id: "hYaw", group: "heli", it: "Prua rispetto alla traiettoria al contatto (senza hover)", en: "Heading against the track at the contact (without a hover)", unit: "°", std: [10, 20], src: "US Army ATM (TC 3-04.42)" },
  { id: "hAtt", group: "heli", it: "Rollio e beccheggio al contatto", en: "Roll and pitch at the contact", unit: "°", std: [5, 10], src: "predefinito del sito, da tarare per velivolo" },
  { id: "hHovS", group: "heli", it: "Hover: durata minima per contarlo", en: "Hover: shortest that counts", unit: "s", std: 2, src: "predefinito del sito" },
  { id: "hHovH", group: "heli", it: "Hover: quota ± dalla media", en: "Hover: height ± from its mean", unit: "ft", std: [2, 4], src: "US Army ATM (TC 3-04.42)" },
  { id: "hHovD", group: "heli", it: "Hover: deriva dalla posizione media", en: "Hover: drift from its mean position", unit: "ft", std: [3, 6], src: "US Army ATM (TC 3-04.42)" },
  { id: "hHovY", group: "heli", it: "Hover: prua ± dalla media", en: "Hover: heading ± from its mean", unit: "°", std: [10, 20], src: "US Army ATM (TC 3-04.42)" },
  { id: "hHop", group: "heli", it: "Ritocca entro (stesso atterraggio, rimbalzo); oltre = spostamento, si vota l'atterraggio finale", en: "Touches again within (same landing, a bounce); beyond = a move, the final landing is graded", unit: "s", std: 3, src: "Tommy 11/12" },
  { id: "hMove", group: "heli", it: "Spostamento: volo più breve di così che finisce in campo aperto; non è una sortita né un atterraggio", en: "Move: a flight shorter than this that ends in a field; it is neither a sortie nor a landing", unit: "s", std: 180, src: "Tommy 17/12" },
  { id: "hFarp", group: "heli", it: "FARP: distanza massima dallo statico dell'heliport", en: "FARP: farthest from the heliport static", unit: "m", std: 50, src: "Tommy 11/12" },
  { id: "hBase", group: "heli", it: "Aeroporto: distanza massima da una pista (pista, taxiway, piazzale)", en: "Airport: farthest from a runway (runway, taxiway, apron)", unit: "m", std: 1500, src: "predefinito del sito" },
  { id: "hApp", group: "heli", it: "Avvicinamento: tratto giudicato (ultimi)", en: "Approach: part judged (the last)", unit: "nm", std: 0.6, src: "predefinito del sito" },
  { id: "hKind", group: "heli", it: "Avvicinamento: radente sotto / ripido sopra (normale in mezzo)", en: "Approach: shallow below / steep above (normal between)", unit: "°", std: [7, 13], src: "FAA Helicopter Flying Handbook (radente ~5°, normale 8–12°, ripido ~15°)" },
  { id: "hAng", group: "heli", it: "Avvicinamento: angolo costante ± dalla media", en: "Approach: angle kept within ± of its mean", unit: "°", std: [2, 4], src: "FAA Helicopter Flying Handbook" },
  { id: "hAcc", group: "heli", it: "Avvicinamento: velocità che risale (finestra = fino a)", en: "Approach: speed going up again (window = up to)", unit: "kt", std: [5, 10], src: "FAA Helicopter Flying Handbook" },
  { id: "ldLast", group: "land", it: "Media atterraggi: ultimi", en: "Landing average: last", unit: "atterraggi", std: 20, src: "come la Greenie Board" },
  ...LANDING_STD.flatMap((a): ParamDef[] => {
    const src = a.src === "g" ? "manuale DCS / guida di Chuck" : a.src === "y" ? "forum, da verificare" : "valore di categoria";
    return [
      ...(a.aoa ? [{ id: `ld.${a.key}.aoa`, group: "landac" as const, it: `${a.it} · AoA in finestra`, en: `${stdName(a, "en")} · AoA window`, unit: "°", std: a.aoa, src: a.note || src, dot: a.src }] : []),
      ...(a.pitch !== undefined ? [{ id: `ld.${a.key}.pitch`, group: "landac" as const, it: `${a.it} · pitch massimo al contatto`, en: `${stdName(a, "en")} · highest pitch at the contact`, unit: "°", std: a.pitch, src, dot: a.src }] : []),
      { id: `ld.${a.key}.rate`, group: "landac" as const, it: `${a.it} · rateo al contatto`, en: `${stdName(a, "en")} · rate at the contact`, unit: "ft/min", std: a.rate, src, dot: a.src },
    ];
  }),
  { id: "aarRange", group: "aar", it: "Sessione col tanker (raggio)", en: "Tanker session (radius)", unit: "nm", std: 5, src: "Tommy 8/12" },
  { id: "aarContact", group: "aar", it: "Aggancio: distanza dal tanker", en: "Contact: distance from the tanker", unit: "m", std: 35, src: "predefinito del sito" },
  { id: "aarMin", group: "aar", it: "Aggancio: durata minima", en: "Contact: shortest", unit: "s", std: 30, src: "predefinito del sito" },
  // Top Hook and Top Landing by period (Tommy 9/12/2026): mode 0 last N, 1 weeks, 2 months, 3 year, 4 campaign, 5 dates (yyyymmdd). Edited in their own box.
  { id: "thMode", group: "top", it: "Top Hook: su cosa si fa la media", en: "Top Hook: what the average is taken on", unit: "", std: 0, src: "Marina: a periodo (crociera / line period)" },
  { id: "thN", group: "top", it: "Top Hook: quanti (passaggi, settimane o mesi)", en: "Top Hook: how many (passes, weeks or months)", unit: "", std: 10, src: "DKS / Marina" },
  { id: "thFrom", group: "top", it: "Top Hook: dal", en: "Top Hook: from", unit: "", std: 0, src: "" },
  { id: "thTo", group: "top", it: "Top Hook: al", en: "Top Hook: to", unit: "", std: 0, src: "" },
  { id: "topHook", group: "top", it: "Top Hook: appontaggi minimi", en: "Top Hook: fewest traps", unit: "", std: 5, src: "DKS / Marina" },
  { id: "tlMode", group: "top", it: "Top Landing: su cosa si fa la media", en: "Top Landing: what the average is taken on", unit: "", std: 0, src: "come il Top Hook" },
  { id: "tlN", group: "top", it: "Top Landing: quanti (atterraggi, settimane o mesi)", en: "Top Landing: how many (landings, weeks or months)", unit: "", std: 10, src: "come il Top Hook" },
  { id: "tlFrom", group: "top", it: "Top Landing: dal", en: "Top Landing: from", unit: "", std: 0, src: "" },
  { id: "tlTo", group: "top", it: "Top Landing: al", en: "Top Landing: to", unit: "", std: 0, src: "" },
  { id: "tlMin", group: "top", it: "Top Landing: atterraggi minimi", en: "Top Landing: fewest landings", unit: "", std: 5, src: "come il Top Hook" },
  { id: "gbLast", group: "rank", it: "Greenie Board: caselle mostrate", en: "Greenie Board: squares shown", unit: "appontaggi", std: 20, src: "Tommy 9/12" },
  { id: "gpaLast", group: "rank", it: "Media voti: ultimi", en: "Grade average: last", unit: "appontaggi", std: 10, src: "DKS / Marina" },
  { id: "gulagDays", group: "gulag", it: "Durata del Gulag: il ruolo Discord si toglie da solo dopo", en: "Gulag sentence: the Discord role is taken away after", unit: "giorni", std: 30, src: "Tommy 9/12", min: 1 },
  { id: "accMin", group: "rank", it: "Precisione armi: lanci minimi", en: "Weapon accuracy: fewest shots", unit: "", std: 4, src: "predefinito del sito" },
];

export type Params = Record<string, number | [number, number]>;
export type ParamChange = { id: string; from: string; to: string; by: string; at: string };
/** What the database keeps: only the values changed from the standard, and the history. */
export type StoredParams = { values: Params; log: ParamChange[] };

export const DEFAULTS: Params = Object.fromEntries(PARAMS.map((p) => [p.id, p.std]));
export const withDefaults = (v?: Params): Params => ({ ...DEFAULTS, ...(v ?? {}) });
export const num = (p: Params, id: string): number => { const v = p[id] ?? DEFAULTS[id]; return Array.isArray(v) ? (v[0] + v[1]) / 2 : v; };
export const range = (p: Params, id: string): [number, number] => { const v = p[id] ?? DEFAULTS[id]; return Array.isArray(v) ? v : [v, v]; };
export const fmtParam = (v: number | [number, number], lang = "it") => { const t = Array.isArray(v) ? `${v[0]} – ${v[1]}` : String(v); return lang === "en" ? t : t.replace(/\./g, ","); };
/** A window: a range as it is, a single value ± `pm` (settings saved before it became a range). */
export const win = (p: Params, id: string, pm: number): [number, number] => { const [a, b] = range(p, id); return a === b ? [a - pm, b + pm] : [a, b]; };
export const same = (a: number | [number, number], b: number | [number, number]) => JSON.stringify(a) === JSON.stringify(b);

/** Reads "1,1 – 1,3" or "800": a number or a range; null if it isn't one. */
export function parseParam(s: string, like: number | [number, number]): number | [number, number] | null {
  const n = s.replace(/,/g, ".").split(/[–-]/).map((x) => Number(x.trim())).filter((x) => x !== 0 || /0/.test(s));
  if (!n.length || n.some((x) => !isFinite(x))) return null;
  if (Array.isArray(like)) return n.length >= 2 ? [Math.min(n[0], n[1]), Math.max(n[0], n[1])] : [n[0], n[0]];
  return n[0];
}
