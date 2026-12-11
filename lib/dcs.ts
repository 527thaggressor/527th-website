// DCS World reference data for events: every module (current and retired, plus
// the mods the squadron flies), the maps with their airfields, mission types,
// eras and controller roles.

export type AircraftGroup = { id: string; it: string; en: string; list: string[] };
export const AIRCRAFT_GROUPS: AircraftGroup[] = [
  { id: "jet", it: "Jet moderni", en: "Modern jets", list: ["F/A-18C", "F-16C", "F-15E", "F-15C", "F-14A", "F-14B", "F-4E", "AV-8B", "A-10A", "A-10C", "A-10C II", "M-2000C", "Mirage F1", "JF-17", "J-11A", "Su-27", "Su-33", "Su-25", "Su-25T", "MiG-29A", "MiG-29S", "MiG-29G", "C-130J"] },
  { id: "cw", it: "Guerra fredda e addestratori", en: "Cold War and trainers", list: ["AJS-37 Viggen", "F-5E", "F-86F", "F-100D", "F-104G", "MiG-15bis", "MiG-19P", "MiG-21bis", "L-39 Albatros", "C-101", "MB-339", "Hawk T.1A", "Christen Eagle II", "Yak-52", "TF-51D"] },
  { id: "helo", it: "Elicotteri", en: "Helicopters", list: ["AH-64D", "UH-1H", "Ka-50", "Mi-24P", "Mi-8MTV2", "SA342 Gazelle", "OH-58D", "CH-47F"] },
  { id: "ww2", it: "Seconda guerra mondiale", en: "World War II", list: ["Bf 109 K-4", "Fw 190 A-8", "Fw 190 D-9", "I-16", "La-7", "Mosquito FB VI", "P-47D", "P-51D", "F4U-1D Corsair", "Spitfire LF Mk. IX"] },
  { id: "mod", it: "Mod", en: "Mods", list: ["A-4E-C (mod)", "F/A-18E (mod)", "F/A-18F (mod)", "EA-18G (mod)", "UH-60L (mod)", "AH-6J (mod)", "MH-6J (mod)", "Su-30 (mod)", "Su-35 (mod)"] },
];
export const ALL_AIRCRAFT = AIRCRAFT_GROUPS.flatMap((g) => g.list);

/** Maps with their main airfields; "Portaerei", "FARP" and "Altro" are always offered too. */
export const MAPS: { name: string; airfields: string[] }[] = [
  { name: "Caucaso", airfields: ["Anapa-Vityazevo", "Batumi", "Beslan", "Gelendzhik", "Gudauta", "Kobuleti", "Krasnodar-Center", "Krasnodar-Pashkovsky", "Krymsk", "Kutaisi", "Maykop-Khanskaya", "Mineralnye Vody", "Mozdok", "Nalchik", "Novorossiysk", "Senaki-Kolkhi", "Sochi-Adler", "Soganlug", "Sukhumi-Babushara", "Tbilisi-Lochini", "Vaziani"] },
  { name: "Golfo Persico", airfields: ["Abu Dhabi Intl", "Abu Musa", "Al Ain", "Al Dhafra", "Al Maktoum Intl", "Al Minhad", "Bandar Abbas", "Bandar Lengeh", "Dubai Intl", "Fujairah", "Havadarya", "Kerman", "Khasab", "Kish", "Lar", "Lavan", "Qeshm", "Ras Al Khaimah", "Sharjah", "Shiraz", "Sirri"] },
  { name: "Siria", airfields: ["Abu al-Duhur", "Adana Sakirpasa", "Akrotiri", "Al Dumayr", "Aleppo", "Bassel Al-Assad", "Beirut", "Damascus", "Ercan", "H4", "Haifa", "Hama", "Hatay", "Incirlik", "Khalkhalah", "King Hussein", "Kuweires", "Larnaca", "Marj Ruhayyil", "Mezzeh", "Palmyra", "Paphos", "Ramat David", "Rayak", "Shayrat", "Tabqa", "Tiyas"] },
  { name: "Marianne", airfields: ["Andersen AFB", "Antonio B. Won Pat Intl", "Olf Orote", "Pagan", "Rota Intl", "Saipan Intl", "Tinian Intl"] },
  { name: "Nevada", airfields: ["Nellis AFB", "Creech AFB", "Groom Lake", "Tonopah Test Range", "Tonopah", "Harry Reid Intl", "Henderson Executive", "North Las Vegas", "Boulder City", "Laughlin", "Mesquite", "Pahute Mesa", "Beatty", "Lincoln County"] },
  { name: "Sinai", airfields: ["Abu Rudeis", "Ben Gurion", "Bir Hasanah", "Cairo Intl", "Cairo West", "El Arish", "El Gora", "Fayed", "Hatzerim", "Inshas", "Kibrit", "Melez", "Nevatim", "Ovda", "Palmachim", "Ramon", "Sharm el-Sheikh", "St Catherine", "Tel Nof"] },
  { name: "Kola", airfields: ["Afrikanda", "Alta", "Andøya", "Banak", "Bardufoss", "Bodø", "Evenes", "Ivalo", "Jokkmokk", "Kemi-Tornio", "Kilpyavr", "Kirkenes", "Kiruna", "Kittilä", "Luleå-Kallax", "Monchegorsk", "Murmansk", "Olenya", "Rovaniemi", "Severomorsk-1", "Severomorsk-3", "Vidsel"] },
  { name: "Afghanistan", airfields: ["Bagram", "Camp Bastion", "Farah", "FOB Salerno", "Herat", "Jalalabad", "Kabul Intl", "Kandahar", "Kunduz", "Mazar-i-Sharif", "Shindand", "Tarinkot"] },
  { name: "Iraq", airfields: ["Al Asad", "Al Sahra", "Al Taqaddum", "Baghdad Intl", "Balad", "Basra", "Erbil", "H-2", "H-3", "Kirkuk", "Mosul", "Qayyarah West", "Sulaymaniyah", "Tallil"] },
  { name: "Germania (Guerra fredda)", airfields: ["Bitburg", "Brüggen", "Frankfurt", "Gatow", "Gütersloh", "Hahn", "Laage", "Laarbruch", "Neubrandenburg", "Parchim", "Ramstein", "Schönefeld", "Sembach", "Spangdahlem", "Tegel", "Tempelhof", "Werneuchen", "Wildenrath", "Wittstock", "Zerbst"] },
  { name: "Normandia", airfields: ["Carpiquet", "Evreux", "Ford", "Funtington", "Lantheuil", "Maupertus", "Saint-Pierre-du-Mont", "Tangmere"] },
  { name: "Canale della Manica", airfields: ["Abbeville Drucat", "Detling", "Dunkirk Mardyck", "Hawkinge", "High Halden", "Lympne", "Manston", "Merville Calonne", "Saint-Omer Longuenesse"] },
  { name: "South Atlantic", airfields: ["Comandante Luis Piedrabuena", "Mount Pleasant", "Puerto Williams", "Punta Arenas", "Rio Gallegos", "Rio Grande", "San Julian", "Stanley", "Ushuaia"] },
];
export const EXTRA_BASES = ["Portaerei", "FARP", "Altro"];

// Map names are saved in Italian (events, sheet columns); on /en they are shown with
// the official DCS names (Tommy 8/12/2026: everything in English on /en).
const MAP_EN: Record<string, string> = {
  "Caucaso": "Caucasus", "Golfo Persico": "Persian Gulf", "Persico": "Persian Gulf", "Siria": "Syria", "Marianne": "Marianas",
  "Germania (Guerra fredda)": "Cold War Germany", "Germania": "Cold War Germany", "Germany": "Cold War Germany",
  "Normandia": "Normandy", "Canale della Manica": "The Channel", "Canale": "The Channel",
  "Portaerei": "Carrier", "Altro": "Other",
};
/** A map (or base) name in the reader's language; unknown names are returned as they are. */
export const mapName = (name: string | null | undefined, lang: string): string => (name ? (lang === "en" ? MAP_EN[name] ?? name : name) : "");
export const airfieldsFor = (map: string) => [...(MAPS.find((m) => m.name === map)?.airfields ?? []), ...EXTRA_BASES];

export const MISSION_TYPES = ["PvE", "PvP", "PvPvE", "Coop/Training"] as const;
export const ERAS: [id: string, it: string, en: string][] = [
  ["modern", "Moderno (dal 2000)", "Modern (2000 onwards)"],
  ["lcw", "Tarda guerra fredda (1970-1991)", "Late Cold War (1970-1991)"],
  ["ecw", "Prima guerra fredda e Corea (1950-1970)", "Early Cold War and Korea (1950-1970)"],
  ["ww2", "Seconda guerra mondiale", "World War II"],
  ["free", "Libero, nessuna restrizione", "Unrestricted"],
];
export const CONTROL_ROLES = ["ATC", "AWACS", "JTAC", "GCI"] as const;
export const POSITIONS = ["Delivery", "Ground", "Tower", "Approach", "Departure", "Radar", "Center", "Marshal (CATCC)", "LSO", "Picture", "FAC(A)", "Altro"];
export type Controller = { role: (typeof CONTROL_ROLES)[number]; callsign: string; base: string; position?: string };
export const TIMES_OF_DAY: [id: string, it: string, en: string][] = [["dawn", "Alba", "Dawn"], ["day", "Giorno", "Day"], ["dusk", "Tramonto", "Dusk"], ["night", "Notte", "Night"]];
export const SIDES: [id: string, it: string, en: string][] = [["blue", "Blu", "Blue"], ["red", "Rossa", "Red"], ["both", "Entrambe", "Both"]];
// Who can join an event: Discord server roles (ids are stable if a role is renamed).
export const PARTICIPANT_ROLES: [id: string, it: string, en: string][] = [
  ["978783760608804894", "Aggressor", "Aggressors"], ["978788184618061904", "Cadetti", "Cadets"], ["978796436630159360", "Alleati", "Allies"],
  ["1067424482890891344", "Flying Donkeys", "Flying Donkeys"], ["1245443080304463935", "10° Stormo Phoenix", "10° Stormo Phoenix"],
];
export const SQUAD_ONLY = PARTICIPANT_ROLES.slice(0, 2).map((r) => r[0]);
/** Discord role "Testers" (Tommy 11/12): an event open to it is a test seen only by testers. It's left out of
 *  the lists, calendars and feeds, never announced on Discord, never counted; its page opens with the link. */
export const TESTERS = "1581057114250547290";
export const testerOnly = (e: { access?: string[] }) => !!e.access?.includes(TESTERS);
