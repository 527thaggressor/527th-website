// Texts of the packages, Mode 1 and squawk in Crea evento (Tommy 16/12/2026): short, complete sentences.
export const NATO = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel", "India", "Juliett", "Kilo", "Lima", "Mike", "November", "Oscar"];
/** ATC positions (Tommy 16/12): Approach covers departures and arrivals, Radar the en-route control. */
export const ATC_POS = ["Ground", "Tower", "Approach", "Radar"];
export const PK_TX = {
  it: {
    coalsH: "Coalizioni", coalsPvp: "Blu e Rossa scelte: la missione è PvP.", coalsPve: "Una sola coalizione.",
    vis: "Visibilità dei voli", visAll: "Tutto", visAllD: "Entrambe le coalizioni sono visibili.", visOwn: "Solo la propria coalizione", visOwnD: "Prima si sceglie la coalizione, poi si vedono i voli.",
    unlock: "Sblocco dell'altra coalizione", unlockS: "file, voli e ruoli", unCamp: "A fine campagna", unCampD: "Quando la campagna viene chiusa.", unMis: "A fine missione", unDate: "Data e ora", unNever: "Mai", unNeverD: "Restano riservati.",
    scope: "Cosa si sblocca", scMis: "Solo questa missione", scCamp: "Tutta la campagna", scCampD: "Tutti i Day.",
    lock: "Coalizione nella campagna", lockOn: "Bloccata", lockOnD: "Si sceglie al primo Day.", lockOff: "Libera", lockOffD: "Si sceglie a ogni Day.",
    flights: "Voli", flightsD: "Raggruppati per pacchetto. Fissi e dinamici insieme.", flightsD0: "Voli fissi e dinamici. Aggiungi un pacchetto per raggrupparli.",
    tot: "{p} pacchetti · {f} voli fissi · fino a {d} dinamici", newPack: "Nuovo pacchetto", openAll: "Apri tutti", closeAll: "Chiudi tutti",
    pack: "Pacchetto", noPack: "Senza pacchetto", noPackD: "Voli che non fanno parte di un pacchetto", rename: "Rinomina", open: "Apri", close: "Chiudi",
    sum: "{f} voli fissi · fino a {d} dinamici", packSq: "Squawk pacchetto", packDigit: "Cifra del pacchetto",
    seats: "Posti", task1: "Task pri.", task2: "Task sec.", objective: "Obiettivo (facoltativo)",
    mcTip: "Mission Commander del pacchetto: il n° 1 di questo volo.",
    m1Tip: "Mode 1 — Assegnato automaticamente in base al task primario.",
    pTip: "Cifra del pacchetto — Assegnata automaticamente con lo squawk del pacchetto.",
    nTip: "Posizione in formazione — Assegnata automaticamente in base al posto occupato.",
    vv: "Cifre del volo", dynamic: "DINAMICO", dynMax: "Fino a {n} voli aperti dai piloti", dynNoMax: "Voli aperti dai piloti senza limite",
    perFlight: "Posti per volo", planes: "Aerei", edit: "Modifica", done: "Fatto", addFixed: "Volo fisso", addDyn: "Voli dinamici",
    legend: "Squawk P·VV·N. In giallo i valori automatici.",
    seatsN: "{n} posti", type: "Tipo", position: "Posizione", notes: "Note", assign: "Assegnazione manuale", nobody: "Nessuno", none: "Nessuno",
    notUsed: "non serve", other: "Altro…", typePos: "Scrivi la posizione", optF: "Facoltativa", optP: "Facoltative", addRole: "Aggiungi un ruolo",
    supLegend: "Il pacchetto è facoltativo e non si usa per ATC e Commander. Per l'ATC la posizione è obbligatoria: Ground, Tower, Approach (partenze e arrivi), Radar (controllo in rotta) o un'altra scritta a mano. Per gli altri ruoli è facoltativa.",
  },
  en: {
    coalsH: "Coalitions", coalsPvp: "Blue and Red chosen: the mission is PvP.", coalsPve: "One coalition.",
    vis: "Flight visibility", visAll: "Everything", visAllD: "Both coalitions are visible.", visOwn: "Own coalition only", visOwnD: "The coalition is chosen first, then the flights are shown.",
    unlock: "Other coalition unlock", unlockS: "files, flights and roles", unCamp: "At the end of the campaign", unCampD: "When the campaign is closed.", unMis: "At the end of the mission", unDate: "Date and time", unNever: "Never", unNeverD: "They stay restricted.",
    scope: "What unlocks", scMis: "This mission only", scCamp: "The whole campaign", scCampD: "Every Day.",
    lock: "Coalition in the campaign", lockOn: "Locked", lockOnD: "Chosen on the first Day.", lockOff: "Free", lockOffD: "Chosen on every Day.",
    flights: "Flights", flightsD: "Grouped by package. Fixed and dynamic together.", flightsD0: "Fixed and dynamic flights. Add a package to group them.",
    tot: "{p} packages · {f} fixed flights · up to {d} dynamic", newPack: "New package", openAll: "Open all", closeAll: "Close all",
    pack: "Package", noPack: "No package", noPackD: "Flights outside any package", rename: "Rename", open: "Open", close: "Close",
    sum: "{f} fixed flights · up to {d} dynamic", packSq: "Package squawk", packDigit: "Package digit",
    seats: "Seats", task1: "Primary task", task2: "Secondary task", objective: "Objective (optional)",
    mcTip: "Mission Commander of the package: number 1 of this flight.",
    m1Tip: "Mode 1 — Assigned automatically from the primary task.",
    pTip: "Package digit — Assigned automatically with the package squawk.",
    nTip: "Position in the formation — Assigned automatically from the seat taken.",
    vv: "Flight digits", dynamic: "DYNAMIC", dynMax: "Up to {n} flights opened by the pilots", dynNoMax: "Flights opened by the pilots, no limit",
    perFlight: "Seats per flight", planes: "Aircraft", edit: "Edit", done: "Done", addFixed: "Fixed flight", addDyn: "Dynamic flights",
    legend: "Squawk P·VV·N. Automatic values in yellow.",
    seatsN: "{n} seats", type: "Type", position: "Position", notes: "Notes", assign: "Manual assignment", nobody: "Nobody", none: "None",
    notUsed: "not used", other: "Other…", typePos: "Type the position", optF: "Optional", optP: "Optional", addRole: "Add a role",
    supLegend: "The package is optional and not used for ATC and Commander. ATC needs a position: Ground, Tower, Approach (departures and arrivals), Radar (en-route control) or another one typed by hand. For the other roles it is optional.",
  },
} as const;

/** Counts of 1 in the singular ("1 fixed flight", "1 posto"), in both languages. */
export const one = (s: string) => s
  .replace(/(^|\D)1 packages\b/g, "$11 package").replace(/(^|\D)1 fixed flights\b/g, "$11 fixed flight").replace(/(^|\D)1 (open )?seats\b/g, "$11 $2seat")
  .replace(/(^|\D)1 pacchetti\b/g, "$11 pacchetto").replace(/(^|\D)1 voli fissi\b/g, "$11 volo fisso").replace(/(^|\D)1 posti liberi\b/g, "$11 posto libero").replace(/(^|\D)1 posti\b/g, "$11 posto");
