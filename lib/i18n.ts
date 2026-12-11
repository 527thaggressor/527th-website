export const LANGS = ["it", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const isLang = (l: string): l is Lang => (LANGS as readonly string[]).includes(l);

const it = {
  nav: { pilotsMenu: "Piloti e mappa", pilotsD: "Roster, medaglie e mappa dei membri", liveries: "Livree", liveriesD: "Le livree del 527th, modulo per modulo", yearMenu: "Il nostro anno in volo", yearD: "Statistiche e classifiche dai Tacview", greenie: "Landing Board", greenieD: "Appontaggi con i voti LSO e atterraggi su pista", flightOps: "Flight Ops", opsD: "Eventi, calendario, iscrizioni", intel: "Intel", intelD: "Intel delle campagne, con la mappa", newEvD: "Crea un evento passo per passo", squadron: "Squadriglia", events: "Operazioni", pilots: "Roster", recruit: "Arruolamento", media: "Media", stats: "Debriefing", archive: "Hangar", login: "Accedi con Discord" },
  hero: {
    lead: "Squadriglia virtuale italiana di DCS World. Facciamo da avversario credibile: tattiche, aerei e dottrina dell'altra parte, per allenare chi ci vola contro.",
    join: "Unisciti su Discord", calendar: "Calendario eventi", next: "Prossimo evento",
  },
  media: { lead: "Video delle operazioni, dirette e foto di squadriglia: seguici sui nostri canali.", shots: "Dal cockpit", liveries: "Livree", livLead: "Le livree della squadriglia, aereo per aereo. Ogni pilota le trova anche nell'Hangar per installarle.", livPride: "Abbiamo un gran numero di livree personalizzate, create e curate da noi: lavori di alta qualità, frutto dell'esperienza dei nostri livreisti. Le indossiamo ogni volta che voliamo insieme, sono il nostro orgoglio e portano in volo i colori della squadriglia.", livSoon: "Livree in arrivo", livCount: "livree", toLiv: "Tutte le livree →", back: "← Media", igT: "Su Instagram", igNote: "Gli ultimi post dal nostro profilo: un clic apre il post su Instagram.", igPost: "Post Instagram del 527th", reel: "Reel" },
  join: {
    lead: "Non cerchiamo assi del volo: cerchiamo persone con cui stare bene insieme. Se hai voglia di volare in gruppo, imparare e divertirti, c'è posto per te.",
    needT: "Cosa ti serve", need: ["DCS World e almeno un modulo con cui volare", "Discord e un microfono", "Il mercoledì sera libero per voli e addestramenti", "Voglia di imparare e di stare in compagnia"],
    noNeed: "Non serve esperienza: ti insegniamo tutto noi.",
    stepsT: "Come si entra",
    steps: [
      ["Conosciamoci", "Entra nel nostro Discord e presentati, o fatti presentare da uno di noi: l'importante è farsi conoscere."],
      ["Questionario", "Completi un breve questionario su di te, la tua esperienza e gli aerei che ti interessano."],
      ["Cadetto", "Entri nella 527th Tactical School: circa sei mesi di presenza, con addestramenti e missioni insieme al resto degli Aggressor e ai suoi istruttori."],
      ["Aggressor", "Valutiamo la partecipazione, non solo la tecnica. Diventi Aggressor e fai parte del gruppo."],
    ],
    afterT: "E dopo?",
    after: ["Qualifiche Expert e Instructor per Air Force, Navy ed elicotteri", "Qualifica JATF dopo un breve Line Check, per volare le missioni del lunedì", "Campagne, operazioni speciali e raduni dal vivo", "Medaglie e traguardi, dal primo anno da Aggressor in poi"],
    modsD: "Cosa vola la squadriglia: se hai uno di questi moduli troverai sempre qualcuno con cui volarlo. Ma per iniziare basta il gratuito.", faqT: "Domande frequenti",
    faq: [
      ["Devo saper già volare su DCS?", "No. Molti di noi sono partiti da zero: la Tactical School serve proprio a questo."],
      ["C'è un'età minima?", "Sì: per entrare devi avere almeno 18 anni."],
      ["Posso entrare se faccio già parte di un altro gruppo di volo?", "No. Se sei in un altro gruppo, prima esci da lì e poi fai domanda da noi."],
      ["Devo sapere l'inglese?", "Nella squadriglia no, si parla italiano. Serve per le comunicazioni radio nelle missioni JATF, ma fa parte dell'addestramento: lo impari con noi."],
      ["Che attrezzatura mi serve?", "Un PC che faccia girare DCS, un joystick e un microfono per Discord. Manetta, pedaliera e tracciamento della testa (TrackIR o simili) aiutano, ma non servono per iniziare."],
      ["Devo comprare dei moduli?", "No, per iniziare bastano quelli gratuiti di DCS. Nel questionario ci dici quali hai, così sappiamo con chi farti volare."],
      ["Quanto tempo devo dedicarci?", "La serata fissa è il mercoledì. Nelle altre sere non è detto che si voli su DCS, ma esserci è sempre molto apprezzato: lo scopo principale è fare gruppo ed essere parte di un gruppo."],
      ["Quale aereo devo usare?", "Quello che ti piace di più. Abbiamo istruttori per la maggior parte dei caccia, degli aerei imbarcati e degli elicotteri, e ti aiutiamo a scegliere."],
      ["Quanto è realistico il volo?", "Usiamo procedure, radio e tattiche reali per quanto DCS lo permette, ma senza esagerare: prima di tutto siamo un gruppo di amici."],
      ["Posso volare con la JATF?", "Sì. Dopo un breve Line Check ottieni la qualifica JATF e puoi volare le missioni del lunedì insieme agli altri gruppi."],
      ["Cosa mi chiede il questionario?", "Il tuo nome su Discord, se fai parte di altri gruppi, l'attrezzatura e i moduli che hai, che tipo di esperienza cerchi, quando di solito sei online e un'autovalutazione da 1 a 10 su procedure, strumenti e armamenti. Non è un esame: serve agli istruttori per capire da dove partire."],
    ],
    cta: "Entra nel Discord",
  },
  home: {
    tagline: "Prendiamo la simulazione sul serio. Noi stessi, un po' meno.",
    nextOp: "Prossima operazione", join: "Unisciti a noi",
    aboutT: "Chi siamo",
    about: [
      "Il 527th Aggressor Squadron è un gruppo di appassionati con anni di esperienza nel mondo della simulazione di volo. È nato a dicembre 2020 principalmente come un gruppo di amici che amano volare, con l'obiettivo di rendere l'esperienza il più realistica e immersiva possibile, ma sempre con un pizzico di eccitazione e senza mai dimenticare il motivo principale per cui siamo qui: il divertimento.",
      "Cerchiamo di simulare procedure reali senza strafare, in un ambiente molto rilassato. Ognuno porta in squadriglia le proprie competenze: tra noi c'è chi vola davvero per lavoro, chi lavora nell'informatica, chi nell'ingegneria, e molto altro. Ma chi entra da noi entra in una compagnia di amici, non in un reparto.",
      "Per questo non ci sono gradi: tutti gli Aggressor hanno lo stesso peso e le decisioni importanti si prendono insieme. Gli Officer e i Warrant Officer rappresentano il gruppo e lo coordinano, senza comandarlo.",
      "Negli anni siamo diventati un gruppo esperto a tutto tondo: jet moderni, elicotteri, aerei della guerra fredda e warbird. Chi sa insegna, chi arriva impara, e nessuno resta indietro. E tra un briefing e un appontaggio si ride tantissimo: le serate finiscono quasi sempre tardi, tra battute, replay e storie di guerra.",
    ],
    facts: [["Amici", "prima che piloti"], ["Pari", "ogni Aggressor ha lo stesso peso, si decide insieme"], ["Tactical School", "dal primo avvio al primo volo in formazione"], ["Ogni aereo", "jet moderni, elicotteri, guerra fredda e warbird"], ["Realismo", "sì, ma il divertimento viene prima"]],
    upcoming: "Prossime operazioni", allOps: "Tutte le operazioni",
    roster: "Gli Aggressor", pilots: "aggressor in squadriglia", cadets: "Più i cadetti in addestramento.", seeRoster: "Tutti gli Aggressor",
    what: "Cosa facciamo",
    tiles: [
      { k: "Mercoledì", t: "Training e missioni", d: "La serata della squadriglia, dopo cena: addestramento, missioni e operazioni tutti insieme. È il momento in cui ci si ritrova e si vola in compagnia." },
      { k: "Lunedì", t: "JATF", d: "Siamo un gruppo di volo ufficiale della Joint Air Task Force: il lunedì voliamo le sue missioni insieme alle altre squadriglie della community." },
      { k: "Campagne", t: "Con squadriglie amiche", d: "Campagne a più serate con altri gruppi italiani e stranieri, come Iniochos e Shadderstrike: si vola insieme, si impara e nascono nuove amicizie." },
      { k: "Tactical School", t: "Addestramento", d: "Con la 527th Tactical School passiamo ai cadetti quello che abbiamo imparato in anni di DCS, in qualche mese e con istruttori qualificati." },
      { k: "Procedure", t: "Come si combatte davvero", d: "BVR e dogfight, SEAD contro i SAM, strike coordinati, CAS con il JTAC e scorta agli elicotteri: pacchetti con brief, brevity e debrief su Tacview. E per tornare a casa, appontaggi CASE I e III e avvicinamenti IFR, tutto nel manuale della squadriglia." },
      { k: "Food Meets", t: "Anche dal vivo", d: "Ogni tanto lasciamo la cloche e ci troviamo di persona, con la scusa di mangiare e bere insieme. Un gruppo di amici si vede anche fuori dai cockpit virtuali e lontano dalla scrivania." },
    ],
    hangarT: "Nell'hangar", hangarD: "I moduli su cui voliamo di più: quanti dei nostri piloti li possiedono.", hangarA: "Aerei ed elicotteri", hangarM: "Mappe",
    fly: "Cosa voliamo", all: "Tutti", liveriesEmpty: "Qui scorreranno le livree della squadriglia, una foto per livrea. Clicca un aereo per vedere solo le sue.",
    cal: "Calendario", calNote: "Le prossime due settimane: le nostre serate e gli eventi JATF.",
    jatfK: "Attività esterne", jatfT: "527th e JATF",
    jatf: [
      "La Joint Air Task Force è la community che riunisce squadriglie virtuali di DCS World per missioni e campagne congiunte su larga scala.",
      "Il 527th è in JATF fin dalla propria fondazione: appena nato, il gruppo ha subito fatto domanda per entrarci. Oggi è uno dei gruppi di volo ufficiali e siede nel consiglio. Ci crediamo e ci investiamo tempo, piloti e lavoro dietro le quinte, e contribuiamo con missioni e materiali per tutta la community.",
    ],
    jatfList: ["Missioni JATF ogni lunedì sera", "Campagne con le altre squadriglie, come Shadderstrike", "Missioni e materiali preparati da noi per la community", "Consiglio, organizzazione e backstage", "Eventi speciali, dagli anniversari alle raccolte fondi"],
    jatfNext: "Prossimi eventi JATF", council: "Nel consiglio di JATF", cyber: "Nel team IT di JATF",
    numbers: "I numeri", medals: "Decorazioni conferite",
    recruitK: "527th Tactical School", recruitT: "Vola con noi. Fai parte del 527th Aggressor Squadron.", recruitD: "Cerchiamo persone con cui stare bene insieme, non assi del volo. Ti presenta uno di noi, compili un questionario ed entri nella 527th Tactical School come cadetto: il resto te lo insegniamo noi.", recruitX: "I nostri istruttori sono piloti con anni di DCS alle spalle, qualificati Navy, Air Force ed elicotteri: ti seguono passo passo, dalla prima accensione al primo volo in formazione con la squadriglia.", recruitB: "Come entrare",
    media: "Media e social", latest: "Gli ultimi video dal nostro canale", channel: "Apri il canale YouTube",
    soon: "Pagina in preparazione: la definiamo nel prossimo giro.",
  },
  counters: { pilots: "Piloti attivi", events: "Presenze 527th", jatf: "Presenze JATF", years: "Anni insieme" },
  map: { title: "Da dove voliamo", lead: "Italia, Romania, Spagna ed Emirati: la squadriglia in quattro paesi, ognuno dalla sua città.", sample: "Posizioni di esempio: compaiono quelle vere quando i membri impostano la loro posizione nell'Ops desk.", pilots: "piloti" },
  sections: { upcoming: "Prossimi eventi", pilots: "Piloti", aggressors: "Gli Aggressor", fly: "Cosa voliamo", stats: "Statistiche", medals: "Medagliere", perAircraft: "Ore per aereo", flights: "Voli" },
  levels: { officer: "Officers", warrant: "Warrant Officers", aggressor: "Aggressors", cadet: "Cadetti" },
  levelOne: { officer: "Officer", warrant: "Warrant Officer", aggressor: "Aggressor", cadet: "Cadetto" },
  quals: {
    "navy-expert": "Navy Expert", "navy-instructor": "Navy Instructor",
    "airforce-expert": "Air Force Expert", "airforce-instructor": "Air Force Instructor",
    "helo-expert": "Helicopter Expert", "helo-instructor": "Helicopter Instructor",
    "a2a-expert": "Air to Air Expert", "a2g-expert": "Air to Ground Expert",
  },
  types: { training: "Training", operation: "Operazione", campaign: "Campagna", meeting: "Riunione", impromptu: "Volo improvvisato", free: "Volo libero" },
  ev: { onDks: "Iscriviti su DKS", yes: "presenti", maybe: "forse", dksManaged: "Questo evento è sull'ATO di DKS: iscrizioni, posti e annuncio su Discord si gestiscono lì, il sito li mostra.", details: "Dettagli", slots: "slot", free: "libero", signup: "Iscriviti", dks: "Kneeboard su DKS", fromDiscord: "Iscrizioni anche dal post su Discord", dynamic: "Slot dinamici: scegli aereo e task e crea un volo, o unisciti a uno aperto.", fixed: "Slot fissi decisi da chi organizza.", task: "Task", aircraft: "Aereo", flight: "Volo", pilots: "Piloti", external: "Dal calendario esterno", calNote: "Le nostre serate e gli eventi JATF, mese per mese. Gli orari sono nel tuo fuso (si cambia dal profilo) e in Zulu.", addCal: "Aggiungi al calendario", cancelled: "Annullato", past: "Eventi passati", flew: "hanno volato", none: "Nessun evento in programma: gli officer li pubblicano dalla Zona Aggressors.", addGoogle: "Google Calendar", addIcs: "Apple / Outlook (.ics)", sub: { title: "Abbonati al calendario", lead: "Gli eventi del 527th nel tuo calendario: ti abboni una volta e nuovi eventi, cambi di orario e annullamenti arrivano da soli, nel tuo fuso orario.", jatf: "Includi le missioni JATF", google: "Google Calendar", apple: "Apple Calendar", outlook: "Outlook", copy: "Copia il link", copied: "Copiato ✓", note: "Google aggiorna i calendari abbonati ogni qualche ora; Apple e Outlook più spesso.", personal: "Questo è il tuo link personale: lo stesso calendario, con un promemoria 15 minuti prima degli eventi a cui sei iscritto.", apple15: "iPhone e Mac: nelle impostazioni dell'abbonamento spegni \"Rimuovi avvisi\", altrimenti il promemoria non suona.", google15: "Google non usa i promemoria dei calendari in abbonamento: lì arriverà il messaggio su Discord, oppure usa \"Aggiungi al calendario\" sul singolo evento." } },
  stat: { squadron: "Presenze 527th", jatf: "Presenze JATF", food: "Food Meets", joined: "In squadriglia da", months: "Tempo in squadriglia", campaigns: "Campagne partecipate", hours: "Ore di volo", events: "Eventi", killsAir: "Kill aria-aria", killsGround: "Kill al suolo", deaths: "Morti", landings: "Atterraggi" },
  pilot: { views: { ribbons: "Nastrini", full: "Medaglie", case: "Shadow box" }, ready: "Combat Ready", readyD: "Gli aerei principali che usa e su cui è pronto per un'operazione.", readyEx: "Esempio ricavato dalle qualifiche, in attesa dei dati veri.", since: "in squadriglia da", source: "Presenze e medaglie dal database del 527th, statistiche di volo dai Tacview delle missioni: si aggiornano da sole.", noMedals: "Ancora nessuna medaglia.", openCase: "Passa il mouse su un nastrino per vedere la medaglia, cliccalo per aprire il cofanetto. Da telefono basta toccarlo.", awarded: "assegnata", close: "Chiudi" },
  footer: { tagline: "Squadriglia virtuale DCS World", mottoT: "Senza paura nelle difficoltà", privacy: "Privacy", cookie: "Cookie" },
};

const en: typeof it = {
  nav: { pilotsMenu: "Pilots and map", pilotsD: "Roster, medals and members map", liveries: "Liveries", liveriesD: "The 527th liveries, module by module", yearMenu: "Our year in the air", yearD: "Statistics and rankings from the Tacviews", greenie: "Landing Board", greenieD: "Carrier landings with the LSO grades, and runway landings", flightOps: "Flight Ops", opsD: "Events, calendar, sign-ups", intel: "Intel", intelD: "Campaign intel, with the map", newEvD: "Set up an event step by step", squadron: "Squadron", events: "Operations", pilots: "Roster", recruit: "Recruitment", media: "Media", stats: "Debriefing", archive: "Hangar", login: "Sign in with Discord" },
  hero: {
    lead: "An Italian DCS World virtual squadron. We fly as a convincing adversary, with the other side's tactics, aircraft and doctrine, so the pilots facing us get real training.",
    join: "Join us on Discord", calendar: "Event calendar", next: "Next event",
  },
  media: { lead: "Mission videos, live streams and squadron shots. Follow us on our channels.", shots: "From the cockpit", liveries: "Liveries", livLead: "The squadron's liveries, aircraft by aircraft. Pilots also find them in the Hangar, ready to install.", livPride: "We have a large collection of custom liveries, made and maintained by us: high-quality work built on the experience of our own livery painters. We wear them whenever we fly together. They are our pride, and they carry the squadron's colours into the sky.", livSoon: "Liveries coming soon", livCount: "liveries", toLiv: "All liveries →", back: "← Media", igT: "On Instagram", igNote: "The latest posts from our profile: click one to open it on Instagram.", igPost: "527th Instagram post", reel: "Reel" },
  join: {
    lead: "We're not looking for aces. We're looking for people we enjoy flying with. If you want to fly as part of a team, learn and have a good time, there's a seat for you.",
    needT: "What you need", need: ["DCS World and at least one module", "Discord and a microphone", "Free Wednesday evenings for flying and training", "A willingness to learn and enjoy the company"],
    noNeed: "No experience required. We'll teach you everything.",
    stepsT: "How to join",
    steps: [
      ["Say hello", "Join our Discord and introduce yourself, or have one of us introduce you. The point is to get to know each other."],
      ["Questionnaire", "Fill in a short form about yourself, your experience and the aircraft you're into."],
      ["Cadet", "You join the 527th Tactical School for about six months, training and flying missions alongside the Aggressors and our instructors."],
      ["Aggressor", "We look at how you take part, not just how you fly. Then you become an Aggressor and one of the group."],
    ],
    afterT: "And then?",
    after: ["Expert and Instructor qualifications for Air Force, Navy and helicopters", "JATF qualification after a short line check, so you can fly the Monday missions", "Campaigns, special operations and real-life meetups", "Medals and milestones, starting from your first year as an Aggressor"],
    modsD: "What the squadron flies. Own any of these modules and you'll always find someone to fly with, but the free ones are all you need to get started.", faqT: "FAQ",
    faq: [
      ["Do I need to know how to fly DCS already?", "No. Plenty of us started from zero, and that's exactly what the Tactical School is for."],
      ["Is there a minimum age?", "Yes: you must be at least 18 to join."],
      ["Can I join if I'm already in another flying group?", "No. If you're in another group, leave it first and then apply to us."],
      ["Do I need to speak English?", "Not in the squadron, where we speak Italian. You'll need it for radio calls in JATF missions, but that's part of the training: you'll learn it with us."],
      ["What gear do I need?", "A PC that runs DCS, a joystick and a microphone for Discord. A throttle, rudder pedals and head tracking (TrackIR or similar) help, but you don't need them to start."],
      ["Do I have to buy modules?", "No, the free DCS modules are enough to start. The questionnaire asks which ones you own, so we know who to pair you with."],
      ["How much time does it take?", "Wednesday is our regular night. On other evenings we may not fly DCS at all, but it's always good to have you around: above all, this is about being part of a group."],
      ["Which aircraft should I fly?", "Whichever you like best. We have instructors for most fighters, carrier jets and helicopters, and we'll help you choose."],
      ["How realistic is the flying?", "We use real procedures, radio and tactics as far as DCS allows, without overdoing it: above all, we're a group of friends."],
      ["Can I fly with JATF?", "Yes. After a short Line Check you get the JATF qualification and can fly the Monday missions with the other groups."],
      ["What does the questionnaire ask?", "Your Discord name, whether you're in other groups, your gear and modules, what kind of experience you're after, when you're usually online, and a 1-to-10 self-assessment on procedures, instruments and weapons. It's not an exam: it tells the instructors where to start."],
    ],
    cta: "Join the Discord",
  },
  home: {
    tagline: "We take the simulation seriously. Ourselves, a bit less.",
    nextOp: "Next operation", join: "Join us",
    aboutT: "Who we are",
    about: [
      "The 527th Aggressor Squadron is a group of enthusiasts with years of flight simulation behind them. We started in December 2020, first and foremost as friends who love to fly. We aim to make every sortie as realistic and immersive as we can, with a bit of adrenaline, and without ever losing sight of why we're here: to have fun.",
      "We fly real-world procedures without taking ourselves too seriously, and the atmosphere is relaxed. Everyone brings something to the squadron: some of us are real-life pilots, others work in IT, engineering and plenty more besides. But when you join us, you're joining a group of friends, not a military unit.",
      "That's why we have no ranks. Every Aggressor has an equal say and the big decisions are made together. Our Officers and Warrant Officers represent and coordinate the group rather than command it.",
      "Over the years we've built experience across the board: modern jets, helicopters, Cold War aircraft and warbirds. Those who know teach, newcomers learn, and nobody gets left behind. And between briefings and carrier traps there's a lot of laughing. Most nights run late, full of banter, replays and war stories.",
    ],
    facts: [["Friends", "first, pilots second"], ["Equals", "every Aggressor has the same say, decisions are made together"], ["Tactical School", "from your first cold start to your first formation flight"], ["Every airframe", "modern jets, helicopters, Cold War and warbirds"], ["Realism", "yes, but fun comes first"]],
    upcoming: "Upcoming operations", allOps: "All operations",
    roster: "The Aggressors", pilots: "Aggressors in the squadron", cadets: "Plus the cadets in training.", seeRoster: "All the Aggressors",
    what: "What we do",
    tiles: [
      { k: "Wednesday", t: "Training and missions", d: "Squadron night, after dinner: training, missions and operations, all together. It's when we catch up and fly as a group." },
      { k: "Monday", t: "JATF", d: "We're an official Joint Air Task Force flying group. On Mondays we fly JATF missions alongside the community's other squadrons." },
      { k: "Campaigns", t: "With friendly squadrons", d: "Multi-night campaigns with other Italian and international groups, like Iniochos and Shadderstrike. We fly together, learn from each other and make new friends." },
      { k: "Tactical School", t: "Training", d: "The 527th Tactical School passes on what we've learnt over years of DCS. A few months, with qualified instructors, and cadets are ready to fly with the squadron." },
      { k: "Procedures", t: "How we fight", d: "BVR and dogfighting, SEAD against live SAMs, coordinated strikes, CAS with a JTAC and helicopter escort, flown as packages with a proper brief, brevity and a Tacview debrief. And to get home: CASE I and III carrier recoveries and IFR approaches, all in the squadron manual." },
      { k: "Food Meets", t: "Offline too", d: "Every so often we put the stick down and meet up in person, any excuse to eat and drink together. Friends meet up outside the virtual cockpit and away from the desk too." },
    ],
    hangarT: "In the hangar", hangarD: "The modules we fly most, and how many of our pilots own each one.", hangarA: "Aircraft and helicopters", hangarM: "Maps",
    fly: "What we fly", all: "All", liveriesEmpty: "Squadron liveries will scroll here, one shot each. Pick an aircraft to see just its liveries.",
    cal: "Calendar", calNote: "The next two weeks: our squadron nights and JATF events.",
    jatfK: "External activities", jatfT: "527th and JATF",
    jatf: [
      "The Joint Air Task Force is the community that brings DCS World virtual squadrons together for large-scale joint missions and campaigns.",
      "The 527th has been part of JATF from day one: the group applied to join as soon as it was founded. Today we're one of its official flying groups and hold a seat on the council. We believe in it, and we put in time, pilots and behind-the-scenes work, building missions and material for the whole community.",
    ],
    jatfList: ["JATF missions every Monday night", "Campaigns with the other squadrons, like Shadderstrike", "Missions and material we build for the community", "Council seat, organisation and behind-the-scenes work", "Special events, from anniversaries to fundraisers"],
    jatfNext: "Upcoming JATF events", council: "On the JATF council", cyber: "In the JATF IT team",
    numbers: "By the numbers", medals: "Decorations awarded",
    recruitK: "527th Tactical School", recruitT: "Fly with us. Join the 527th Aggressor Squadron.", recruitD: "We're after people we enjoy spending time with, not aces. One of us introduces you, you fill in a short form and join the 527th Tactical School as a cadet. We'll teach you the rest.", recruitX: "Our instructors have years of DCS behind them and hold Navy, Air Force and helicopter qualifications. They take you step by step, from your first cold start to your first formation flight with the squadron.", recruitB: "How to join",
    media: "Media and social", latest: "Latest videos from our channel", channel: "Visit our YouTube channel",
    soon: "Coming soon.",
  },
  counters: { pilots: "Active pilots", events: "527th sorties", jatf: "JATF sorties", years: "Years together" },
  map: { title: "Where we fly from", lead: "Italy, Romania, Spain and the Emirates: one squadron across four countries, each of us from home.", sample: "Example positions: the real ones appear once members set their position in the Ops desk.", pilots: "pilots" },
  sections: { upcoming: "Upcoming events", pilots: "Pilots", aggressors: "The Aggressors", fly: "What we fly", stats: "Statistics", medals: "Medals", perAircraft: "Hours per aircraft", flights: "Flights" },
  levels: { officer: "Officers", warrant: "Warrant Officers", aggressor: "Aggressors", cadet: "Cadets" },
  levelOne: { officer: "Officer", warrant: "Warrant Officer", aggressor: "Aggressor", cadet: "Cadet" },
  quals: {
    "navy-expert": "Navy Expert", "navy-instructor": "Navy Instructor",
    "airforce-expert": "Air Force Expert", "airforce-instructor": "Air Force Instructor",
    "helo-expert": "Helicopter Expert", "helo-instructor": "Helicopter Instructor",
    "a2a-expert": "Air to Air Expert", "a2g-expert": "Air to Ground Expert",
  },
  types: { training: "Training", operation: "Operation", campaign: "Campaign", meeting: "Meeting", impromptu: "Impromptu flight", free: "Free flight" },
  ev: { onDks: "Sign up on DKS", yes: "attending", maybe: "maybe", dksManaged: "This event is on the DKS ATO: sign-ups, seats and the Discord announcement are handled there, the site shows them.", details: "Details", slots: "slots", free: "open", signup: "Sign up", dks: "Kneeboard on DKS", fromDiscord: "You can also sign up from the Discord post", dynamic: "Dynamic slots: pick an aircraft and a task to open a flight, or join one that's already open.", fixed: "Fixed slots, assigned by the organiser.", task: "Task", aircraft: "Aircraft", flight: "Flight", pilots: "Pilots", external: "From an external calendar", calNote: "Our nights and JATF events, month by month. Times are in your time zone (change it in your profile) and in Zulu.", addCal: "Add to calendar", cancelled: "Cancelled", past: "Past events", flew: "flew", none: "No events scheduled yet: officers publish them from the Aggressors Zone.", addGoogle: "Google Calendar", addIcs: "Apple / Outlook (.ics)", sub: { title: "Subscribe to the calendar", lead: "The 527th events in your own calendar: subscribe once and new events, time changes and cancellations arrive by themselves, in your time zone.", jatf: "Include JATF missions", google: "Google Calendar", apple: "Apple Calendar", outlook: "Outlook", copy: "Copy the link", copied: "Copied ✓", note: "Google refreshes subscribed calendars every few hours; Apple and Outlook more often.", personal: "This is your personal link: the same calendar, with a reminder 15 minutes before the events you signed up for.", apple15: "iPhone and Mac: in the subscription settings turn off \"Remove Alerts\", or the reminder won't ring.", google15: "Google ignores reminders in subscribed calendars: there the Discord message will remind you, or use \"Add to calendar\" on a single event." } },
  stat: { squadron: "527th sorties", jatf: "JATF sorties", food: "Food Meets", joined: "Member since", months: "Time in the squadron", campaigns: "Campaigns flown", hours: "Flight hours", events: "Events", killsAir: "Air-to-air kills", killsGround: "Ground kills", deaths: "Deaths", landings: "Landings" },
  pilot: { views: { ribbons: "Ribbons", full: "Medals", case: "Shadow box" }, ready: "Combat Ready", readyD: "The main aircraft this pilot flies and is ready to take into an operation.", readyEx: "Example based on qualifications, until the real data is in.", since: "in the squadron since", source: "Attendance and medals come from the 527th database, flight statistics from the mission Tacviews: both update on their own.", noMedals: "No medals yet.", openCase: "Hover over a ribbon to see its medal, click to open the case. On a phone, just tap it.", awarded: "awarded", close: "Close" },
  footer: { tagline: "DCS World virtual squadron", mottoT: "Fearless in adversity", privacy: "Privacy", cookie: "Cookies" },
};

export const DICT = { it, en };
export const t = (lang: Lang) => DICT[lang];

/** "2020-12" -> "dic 2020" (shown uppercase): fits a stat box. */
export function formatMonthShort(ym: string, lang: Lang) {
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return "";
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString(lang === "it" ? "it-IT" : "en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).replace(".", "");
}
export function formatDate(iso: string, lang: Lang, withTime = true) {
  const d = new Date(iso);
  return d.toLocaleString(lang === "it" ? "it-IT" : "en-GB", {
    weekday: withTime ? "short" : undefined, day: "numeric", month: "short",
    year: withTime ? undefined : "numeric",
    hour: withTime ? "2-digit" : undefined, minute: withTime ? "2-digit" : undefined,
    timeZone: "Europe/Rome",
  });
}
export const formatMonth = (ym: string, lang: Lang) =>
  new Date(`${ym}-01T12:00:00Z`).toLocaleString(lang === "it" ? "it-IT" : "en-GB", { month: "long", year: "numeric" });
