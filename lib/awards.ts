// Medal catalogue and parser for the "Presenze" sheet of the group's
// Google Sheet (527th_Database_PresenzeMedaglie). The sheet is the single
// source of truth: a cell with AWARDED gives that ribbon to that pilot.

export type Series = "aggressor" | "presenza" | "food" | "jatf-presenza" | "iniochos" | "shadder" | "damascus";

export type MedalDef = {
  id: string;                 // file name in public/medals/*
  name: string;
  description: string;        // Italian, from Tommy's list
  en?: { name: string; description: string };   // filled in below from EN_NAME / EN_TEXT
  match: RegExp;              // sheet column header
  series?: Series;            // only the highest level of a series is worn
  ribbonOnly?: boolean;       // no full medal or case
  overlay?: Series;           // drawn on top of the worn ribbon of this series, not worn alone
  level?: number;             // position inside its series
};

const lvl = (series: Series, items: [string, string, RegExp][], name: string, description: string): MedalDef[] =>
  items.map(([id, suffix, match], i) => ({ id, name: suffix ? `${name} ${suffix}` : name, description, match, series, level: i }));

const steps = (prefix: string, sheet: string, from: number, to: number, by: number, plus: string) => {
  const out: [string, string, RegExp][] = [];
  for (let n = from; n <= to; n += by) {
    const last = n === to;
    out.push([`${prefix}-x${n}${last ? "plus" : ""}`, `x${n}${last ? "+" : ""}`, new RegExp(`^${sheet}\\s*x\\s*${n}${last ? `\\s*${plus}?` : ""}\\s*$`, "i")]);
  }
  return out;
};

// Order of precedence = order of the columns in the sheet (Tommy, 30/11/2026):
// first columns are worn top left. parseSheet reads the order live from the
// sheet, so moving a column there moves the ribbon on the site. The order
// below is only the fallback and mirrors the sheet as of 30/11/2026.
export const CATALOG: MedalDef[] = [
  { id: "pussyspike", name: "Pussy Spike", description: "Per chi ha partecipato all'Operazione Pussyspike (2023).", match: /pussy\s*spike/i },
  { id: "iron-cross", name: "Croce di Cavaliere della Croce di Ferro con Fronde di Quercia in Oro, Spade e Diamanti", description: "Assegnata ad AngelNoBorders durante l'Operazione Pussyspike: con il suo C-130 Hercules, ali gravemente danneggiate e in fiamme dopo l'attacco di due J-11 nemici, ha completato la missione di logistica in Siria atterrando su una pista per elicotteri.", match: /croce\s*di\s*ferro|iron\s*cross/i, ribbonOnly: true },
  { id: "founder", name: "Fondatore 527th Aggressor", description: "Conferito agli aggressor fondatori della squadriglia.", match: /^founder$/i },
  ...lvl("aggressor", [
    ["cadet-2", "", /^cadetto$/i],
  ], "Cadetto Aggressor", "Conferito ai cadetti neo-aggressor della squadriglia per i primi 6 mesi."),
  ...lvl("aggressor", [
    ["aggressor", "", /^aggressor$/i],
    ...Array.from({ length: 8 }, (_, i): [string, string, RegExp] => [`aggressor-year-${i + 1}`, `anno ${i + 1}`, new RegExp(`^aggressor\\s*y${i + 1}$`, "i")]),
    ["aggressor-year-9", "anno 9+", /^aggressor\s*y9\s*\+?$/i],
  ], "527th Aggressor", "Conferito agli aggressor dopo il sesto mese in squadriglia. A ogni anniversario si aggiunge una foglia d'acero fino al nono anno, quando si appone una V dorata al valore.").map((m) => ({ ...m, level: (m.level ?? 0) + 1 })),
  ...lvl("presenza", steps("presenza", "presenza", 5, 50, 5, "\\+"), "Presenza 527th Aggressor", "Conferito dopo 5 presenze a missioni e/o addestramenti ufficiali. Una stella ogni 5 presenze aggiuntive, fino a 50."),
  { id: "bordo-oro", name: "Food Meets Host", description: "Cornice dorata per chi ha organizzato e ospitato un Food Meet.", match: /^food\s*meets?\s*host$|bordo\s*oro/i, ribbonOnly: true, overlay: "food" },
  ...lvl("food", [["food-meets", "", /^food\s*meets$/i], ...steps("food-meets", "food\\s*meets", 2, 10, 1, "\\+")], "527th Food Meets", "Per chi ha partecipato a uno o più ritrovi dal vivo, come scusa per mangiare e bere in compagnia. Una foglia di quercia per ogni partecipazione in più e la posata d'oro a 10 ritrovi."),
  { id: "shadow", name: "Ombra Aggressor", description: "CLASSIFICATO", match: /^shadow/i },
  { id: "jatf", name: "Pilota abilitato JATF", description: "Conferita agli aggressor abilitati alle missioni della community JATF, dopo la prima partecipazione soddisfacente a una missione della Joint Air Task Force.", match: /^abilitat/i },
  ...lvl("jatf-presenza", steps("jatf", "jatf", 5, 50, 5, "\\+"), "Presenza JATF", "Conferito dopo 5 presenze a missioni e/o serate addestrative della community JATF. Una stella ogni 5 presenze aggiuntive, fino a 50."),
  { id: "4th-jatf", name: "JATF 4th Anniversary", description: "Per chi ha partecipato all'evento del quarto compleanno di JATF.", match: /4th/i },
  ...lvl("iniochos", [["iniochos2025", "", /^iniochos\s*2025$/i], ["iniochos2025-honors", "con onori", /^iniochos\s*hon/i]], "Iniochos 2025", "Per chi ha partecipato ad almeno 2 missioni della campagna Iniochos 2025 di LockOn/DCS World Greece. La spilla con il logo va a chi le ha volate tutte."),
  { id: "fd-joint", name: "Joint FD/527th Ops", description: "Per la missione cooperativa tra Flying Donkeys e 527th e l'impegno a cementare l'amicizia tra le due squadriglie. Medaglia condivisa dai due gruppi.", match: /joint/i },
  { id: "editordoc", name: "Aggressor Editor", description: "Per chi contribuisce in modo continuo alla crescita del gruppo creando o modificando missioni, documenti e materiale.", match: /^editor$/i },
  { id: "master-aa", name: "Maestro Aria-Aria", description: "Per evidente esperienza e abilità nel combattimento aria-aria.", match: /^master\s*aa$/i },
  { id: "master-ag", name: "Maestro Aria-Terra", description: "Per evidente esperienza e abilità nel combattimento aria-terra.", match: /^master\s*ag$/i },
  { id: "expert-airforce", name: "Esperto Air Force", description: "Esperti in procedure e velivoli ad ala fissa basati a terra (F-16C, A-10C...).", match: /^expert\s*af$/i },
  { id: "expert-airforce-instructor", name: "Istruttore Air Force", description: "I più esperti in velivoli ad ala fissa basati a terra. Abilitati all'insegnamento ufficiale ai cadetti.", match: /^instructor\s*af$/i },
  { id: "expert-navy", name: "Esperto Navy", description: "Esperti in procedure e velivoli imbarcati (F-14B, F/A-18C...).", match: /^expert\s*navy$/i },
  { id: "expert-navy-instructor", name: "Istruttore Navy", description: "I più esperti in velivoli imbarcati. Abilitati all'insegnamento ufficiale ai cadetti.", match: /^instructor\s*navy$/i },
  { id: "expert-helo", name: "Esperto Elicotterista", description: "Esperti in procedure e velivoli ad ala rotante.", match: /^expert\s*helo$/i },
  { id: "expert-helo-instructor", name: "Istruttore Elicotterista", description: "I più esperti in velivoli ad ala rotante. Abilitati all'insegnamento ufficiale ai cadetti.", match: /^instructor\s*helo$/i },
  { id: "expert-nato", name: "Esperto NATO", description: "Esperti in velivoli della coalizione NATO.", match: /^expert\s*nato$/i },
  { id: "expert-russian-v2", name: "Esperto Russo", description: "Esperti in velivoli del blocco sovietico/russo.", match: /^expert\s*rus/i },
  { id: "expert-coldwar", name: "Esperto Cold War", description: "Esperti in velivoli della guerra fredda (MiG-15/21, F-86...).", match: /^expert\s*col/i },
  { id: "expert-wwii", name: "Esperto WWII", description: "Esperti in velivoli a elica della seconda guerra mondiale.", match: /^expert\s*ww/i },
  { id: "server-tech", name: "Host/Tecnico Server", description: "Per chi mette a disposizione hardware o competenze per gestire e migliorare i server del 527th.", match: /^host|tecnico/i },
  { id: "jatf-christmasdawn", name: "JATF Christmas Dawn 2025", description: "Per chi ha donato alla raccolta fondi di JATF a Natale 2025.", match: /^chr|christmas|dawn/i },
  ...lvl("shadder", [["shadderstrike2026", "", /^shadder\s*strike/i], ["shadderstrike2026-honors", "con onori", /^shadder\s*hon/i]], "JATF Shadderstrike 2026", "Per chi ha partecipato ad almeno 2 missioni della campagna Shadderstrike 2026 del 1st Bosnian Air Squadron. La spilla con il logo va a chi le ha volate tutte."),
  ...lvl("damascus", [["damascusshield2026", "", /^damascus(\s*shield)?(\s*2026)?$/i], ["damascusshield2026-honors", "con onori", /^damascus.*hon/i]], "Damascus Shield 2026", "Per chi ha partecipato alla campagna Damascus Shield 2026. La versione con onori va a chi ha volato tutte le missioni."),
];

// English (Tommy, 8/12/2026: on /en everything is in English, proper names stay).
const EN_NAME: Record<string, string> = {
  "Croce di Cavaliere della Croce di Ferro con Fronde di Quercia in Oro, Spade e Diamanti": "Knight's Cross of the Iron Cross with Golden Oak Leaves, Swords and Diamonds",
  "Fondatore 527th Aggressor": "527th Aggressor Founder",
  "Cadetto Aggressor": "Aggressor Cadet",
  "Presenza 527th Aggressor": "527th Aggressor Attendance",
  "Ombra Aggressor": "Aggressor Shadow",
  "Pilota abilitato JATF": "JATF Qualified Pilot",
  "Presenza JATF": "JATF Attendance",
  "Maestro Aria-Aria": "Air-to-Air Master",
  "Maestro Aria-Terra": "Air-to-Ground Master",
  "Esperto Air Force": "Air Force Expert",
  "Istruttore Air Force": "Air Force Instructor",
  "Esperto Navy": "Navy Expert",
  "Istruttore Navy": "Navy Instructor",
  "Esperto Elicotterista": "Helicopter Expert",
  "Istruttore Elicotterista": "Helicopter Instructor",
  "Esperto NATO": "NATO Expert",
  "Esperto Russo": "Russian Expert",
  "Esperto Cold War": "Cold War Expert",
  "Esperto WWII": "WWII Expert",
  "Host/Tecnico Server": "Server Host/Technician",
};
const EN_TEXT: Record<string, string> = {
  "Per chi ha partecipato all'Operazione Pussyspike (2023).": "For those who took part in Operation Pussyspike (2023).",
  "Assegnata ad AngelNoBorders durante l'Operazione Pussyspike: con il suo C-130 Hercules, ali gravemente danneggiate e in fiamme dopo l'attacco di due J-11 nemici, ha completato la missione di logistica in Siria atterrando su una pista per elicotteri.": "Awarded to AngelNoBorders during Operation Pussyspike: with his C-130 Hercules, wings badly damaged and on fire after an attack by two enemy J-11s, he completed the logistics mission in Syria by landing on a helicopter strip.",
  "Conferito agli aggressor fondatori della squadriglia.": "Awarded to the squadron's founding aggressors.",
  "Conferito ai cadetti neo-aggressor della squadriglia per i primi 6 mesi.": "Awarded to cadets who have just become aggressors, for their first 6 months.",
  "Conferito agli aggressor dopo il sesto mese in squadriglia. A ogni anniversario si aggiunge una foglia d'acero fino al nono anno, quando si appone una V dorata al valore.": "Awarded to aggressors after their sixth month in the squadron. A maple leaf is added every anniversary up to the ninth year, when a golden V for valour is pinned on.",
  "Conferito dopo 5 presenze a missioni e/o addestramenti ufficiali. Una stella ogni 5 presenze aggiuntive, fino a 50.": "Awarded after 5 official missions and/or training sessions. One star for every 5 more, up to 50.",
  "Cornice dorata per chi ha organizzato e ospitato un Food Meet.": "Golden frame for those who organised and hosted a Food Meet.",
  "Per chi ha partecipato a uno o più ritrovi dal vivo, come scusa per mangiare e bere in compagnia. Una foglia di quercia per ogni partecipazione in più e la posata d'oro a 10 ritrovi.": "For those who came to one or more meet-ups in person, as an excuse to eat and drink together. An oak leaf for every extra meet-up and the golden cutlery at 10.",
  "CLASSIFICATO": "CLASSIFIED",
  "Conferita agli aggressor abilitati alle missioni della community JATF, dopo la prima partecipazione soddisfacente a una missione della Joint Air Task Force.": "Awarded to aggressors qualified for JATF community missions, after their first satisfactory Joint Air Task Force mission.",
  "Conferito dopo 5 presenze a missioni e/o serate addestrative della community JATF. Una stella ogni 5 presenze aggiuntive, fino a 50.": "Awarded after 5 JATF community missions and/or training nights. One star for every 5 more, up to 50.",
  "Per chi ha partecipato all'evento del quarto compleanno di JATF.": "For those who took part in JATF's fourth birthday event.",
  "Per chi ha partecipato ad almeno 2 missioni della campagna Iniochos 2025 di LockOn/DCS World Greece. La spilla con il logo va a chi le ha volate tutte.": "For those who flew at least 2 missions of the Iniochos 2025 campaign by LockOn/DCS World Greece. The pin with the logo goes to those who flew them all.",
  "Per la missione cooperativa tra Flying Donkeys e 527th e l'impegno a cementare l'amicizia tra le due squadriglie. Medaglia condivisa dai due gruppi.": "For the joint mission between the Flying Donkeys and the 527th and the effort to strengthen the friendship between the two squadrons. A medal shared by both groups.",
  "Per chi contribuisce in modo continuo alla crescita del gruppo creando o modificando missioni, documenti e materiale.": "For those who keep helping the group grow by creating or editing missions, documents and material.",
  "Per evidente esperienza e abilità nel combattimento aria-aria.": "For proven experience and skill in air-to-air combat.",
  "Per evidente esperienza e abilità nel combattimento aria-terra.": "For proven experience and skill in air-to-ground combat.",
  "Esperti in procedure e velivoli ad ala fissa basati a terra (F-16C, A-10C...).": "Experts in the procedures and aircraft of land-based fixed-wing aviation (F-16C, A-10C...).",
  "I più esperti in velivoli ad ala fissa basati a terra. Abilitati all'insegnamento ufficiale ai cadetti.": "The most experienced pilots on land-based fixed-wing aircraft. Qualified to officially train cadets.",
  "Esperti in procedure e velivoli imbarcati (F-14B, F/A-18C...).": "Experts in carrier procedures and carrier-based aircraft (F-14B, F/A-18C...).",
  "I più esperti in velivoli imbarcati. Abilitati all'insegnamento ufficiale ai cadetti.": "The most experienced pilots on carrier-based aircraft. Qualified to officially train cadets.",
  "Esperti in procedure e velivoli ad ala rotante.": "Experts in rotary-wing procedures and aircraft.",
  "I più esperti in velivoli ad ala rotante. Abilitati all'insegnamento ufficiale ai cadetti.": "The most experienced pilots on rotary-wing aircraft. Qualified to officially train cadets.",
  "Esperti in velivoli della coalizione NATO.": "Experts in NATO aircraft.",
  "Esperti in velivoli del blocco sovietico/russo.": "Experts in Soviet/Russian aircraft.",
  "Esperti in velivoli della guerra fredda (MiG-15/21, F-86...).": "Experts in Cold War aircraft (MiG-15/21, F-86...).",
  "Esperti in velivoli a elica della seconda guerra mondiale.": "Experts in World War II propeller aircraft.",
  "Per chi mette a disposizione hardware o competenze per gestire e migliorare i server del 527th.": "For those who provide hardware or skills to run and improve the 527th servers.",
  "Per chi ha donato alla raccolta fondi di JATF a Natale 2025.": "For those who donated to the JATF fundraiser at Christmas 2025.",
  "Per chi ha partecipato ad almeno 2 missioni della campagna Shadderstrike 2026 del 1st Bosnian Air Squadron. La spilla con il logo va a chi le ha volate tutte.": "For those who flew at least 2 missions of the Shadderstrike 2026 campaign by the 1st Bosnian Air Squadron. The pin with the logo goes to those who flew them all.",
  "Per chi ha partecipato alla campagna Damascus Shield 2026. La versione con onori va a chi ha volato tutte le missioni.": "For those who took part in the Damascus Shield 2026 campaign. The version with honours goes to those who flew every mission.",
};
/** English name: base name from EN_NAME, then the level suffix ("anno 3", "con onori"). Proper names stay. */
export const enName = (it: string): string => {
  const base = Object.keys(EN_NAME).sort((a, b) => b.length - a.length).find((k) => it === k || it.startsWith(`${k} `));
  const out = base ? EN_NAME[base] + it.slice(base.length) : it;
  return out.replace(/\banno (\d+\+?)$/, "year $1").replace(/\bcon onori$/, "with honours");
};
for (const m of CATALOG) m.en = { name: enName(m.name), description: EN_TEXT[m.description] ?? m.description };
export const medalName = (m: MedalDef, lang: "it" | "en") => (lang === "en" && m.en ? m.en.name : m.name);
export const medalText = (m: MedalDef, lang: "it" | "en") => (lang === "en" && m.en ? m.en.description : m.description);

const SHEET_ORDER = ["founder", "cadet-2", "aggressor", "aggressor-year-", "presenza-", "editordoc", "server-tech",
  "expert-airforce", "expert-airforce-instructor", "expert-navy", "expert-navy-instructor", "expert-helo", "expert-helo-instructor",
  "expert-russian-v2", "expert-nato", "expert-wwii", "expert-coldwar", "master-aa", "master-ag", "fd-joint", "pussyspike",
  "food-meets", "bordo-oro", "4th-jatf", "jatf-christmasdawn", "iniochos2025", "shadderstrike2026", "damascusshield2026", "jatf", "jatf-x", "shadow", "iron-cross"];
const rankOf = (id: string) => {
  let best = -1, len = 0;
  SHEET_ORDER.forEach((k, i) => { if ((id === k || (k.endsWith("-") || k === "jatf-x" || k === "food-meets" || k.startsWith("iniochos") || k.startsWith("shadder") || k.startsWith("damascus")) && id.startsWith(k)) && k.length > len) { best = i; len = k.length; } });
  return best;
};
CATALOG.sort((a, b) => rankOf(a.id) - rankOf(b.id));

// Ribbons that stand for a campaign or operation flown (pilot stats list).
const CAMPAIGN = /^(pussyspike|iniochos2025|shadderstrike2026|damascusshield2026)/;
export const isCampaign = (id: string) => CAMPAIGN.test(id);

export const precedence = (id: string) => CATALOG.findIndex((m) => m.id === id);
export const medalDef = (id: string) => CATALOG.find((m) => m.id === id);

export type SheetPilot = {
  name: string;
  modex: string;
  since: string;             // YYYY-MM
  attendance: { squadron: number; jatf: number; food: number };
  awards: string[];          // medal ids, series collapsed, in precedence order
  aircraft: string[];        // "Combat Ready" column: aircraft the pilot is ready on, comma separated
  overlays: string[];        // frames drawn on a worn ribbon (e.g. Food Meets Host)
  grounded: boolean;
  discordId?: string;        // "Discord ID" column: ties the row to the Discord account for good
  city?: string;             // "Città" column, filled by admins only (members map)
  motto?: string;            // "Motto" column, until each pilot writes it from the profile
};

/** Keeps the highest level of each series, then sorts by precedence. */
export function wornRibbons(ids: string[], rank: (id: string) => number = precedence): string[] {
  const best = new Map<string, MedalDef>();
  const single: MedalDef[] = [];
  // An Instructor ribbon supersedes the Expert one of the same branch (Tommy, 30/11/2026).
  const has = new Set(ids);
  for (const id of ids) {
    const m = medalDef(id);
    if (!m || m.overlay) continue;
    if (/^expert-(airforce|navy|helo)$/.test(id) && has.has(`${id}-instructor`)) continue;
    if (!m.series) { single.push(m); continue; }
    const cur = best.get(m.series);
    if (!cur || (m.level ?? 0) > (cur.level ?? 0)) best.set(m.series, m);
  }
  return [...single, ...best.values()].map((m) => m.id).sort((a, b) => rank(a) - rank(b));
}

const num = (s: string | undefined) => { const n = parseInt((s ?? "").trim(), 10); return Number.isFinite(n) ? n : 0; };
// "dd/mm/yyyy" keeps the day (the formulas count whole months from it); "mm/yyyy" the month.
const ym = (s: string | undefined) => {
  const d = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s ?? "");
  if (d) return `${d[3]}-${d[2].padStart(2, "0")}-${d[1].padStart(2, "0")}`;
  const m = /(\d{1,2})\/(\d{4})/.exec(s ?? ""); return m ? `${m[2]}-${m[1].padStart(2, "0")}` : "";
};

/** Parses the sheet as rows of cells (CSV). Robust to extra rows and column moves. */
export function parseSheet(rows: string[][]): SheetPilot[] {
  const hi = rows.findIndex((r) => r.some((c) => /^cadetto$/i.test(c.trim())));
  if (hi < 0) return [];
  const headers = rows[hi].map((c) => c.trim());
  const cReady = headers.findIndex((h) => /^combat\s*ready$/i.test(h));
  const cDid = headers.findIndex((h) => /^discord\s*id$/i.test(h));
  const cCity = headers.findIndex((h) => /^(citt[aà]|city)$/i.test(h));
  const cMotto = headers.findIndex((h) => /^(motto|citazione)$/i.test(h));
  const colMedal = headers.map((h) => (h ? CATALOG.find((m) => m.match.test(h))?.id : undefined));
  // Rack order = column order, except Founder, which is always worn before
  // the Cadetto/Aggressor/anno series (Tommy, 30/11/2026).
  const firstAggr = colMedal.findIndex((id) => id && medalDef(id)?.series === "aggressor");
  const rank = (id: string) => {
    const i = colMedal.indexOf(id);
    return id === "founder" && firstAggr >= 0 ? Math.min(i, firstAggr - 0.5) : i;
  };
  const sub = rows[hi + 1] ?? [];
  const col = (re: RegExp) => sub.findIndex((c) => re.test(c.trim()));
  // Fixed layout (A Aggressor, B Modex, C 527th, D JATF, E Food, F Membro da) when a
  // sub-header cell comes back blank (gviz drops text in numeric columns).
  const at = (re: RegExp, d: number) => { const i = col(re); return i >= 0 ? i : d; };
  const cName = at(/^aggressor$/i, 0), cId = at(/^(id|modex)$/i, 1), c527 = at(/^527/i, 2), cJatf = at(/^jatf$/i, 3), cFood = at(/^food/i, 4), cSince = at(/^membro/i, 5);
  const out: SheetPilot[] = [];
  let grounded = false;
  for (const r of rows.slice(hi + 2)) {
    const name = (r[cName] ?? "").trim();
    if (/^grounded$/i.test(name)) { grounded = true; continue; }
    if (!name) continue;
    const ids = colMedal.flatMap((id, i) => (id && /awarded/i.test(r[i] ?? "") ? [id] : []));
    out.push({
      name, modex: (r[cId] ?? "").trim(), since: ym(r[cSince]),
      attendance: { squadron: num(r[c527]), jatf: num(r[cJatf]), food: num(r[cFood]) },
      awards: wornRibbons(ids, rank), overlays: ids.filter((id) => medalDef(id)?.overlay), grounded,
      discordId: cDid >= 0 ? (r[cDid] ?? "").replace(/\D/g, "") || undefined : undefined,
      city: cCity >= 0 ? (r[cCity] ?? "").trim() || undefined : undefined,
      motto: cMotto >= 0 ? (r[cMotto] ?? "").trim() || undefined : undefined,
      aircraft: cReady >= 0 ? (r[cReady] ?? "").split(/[,;\n]/).map((a) => a.trim()).filter(Boolean) : [],
    });
  }
  return out;
}

/** Minimal CSV parser (quotes, commas, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cell = ""; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
