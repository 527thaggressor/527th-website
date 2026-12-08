// In-site guide of the Operations section (Tommy 8/12/2026): opened from "Guide" buttons,
// one topic per page or wizard step, split into sections. Each section id is also the
// data-guide="<topic>/<section>" mark on the part of the page it explains (yellow highlight).
// RULE: a PR that changes Operations updates this file in the same PR (lib/guide/ops-guide.test.ts
// fails when a mark in the components has no text here, or a picture is missing).
// Body: paragraphs split by a blank line, "- " bullet lines, **bold**.

export type L = { it: string; en: string };
export type GuideSection = { id: string; title: L; body: L; img?: string; cap?: L };
export type GuideTopic = { id: string; title: L; sections: GuideSection[] };

const t = (it: string, en: string): L => ({ it, en });

export const GUIDE: GuideTopic[] = [
  {
    id: "ops", title: t("Operazioni", "Operations"),
    sections: [
      { id: "next", title: t("Prossima operazione", "Next operation"), img: "01-prossima",
        body: t("In cima c'è sempre il prossimo evento del 527th: data nel tuo fuso con l'ora Zulu, etichette, conto alla rovescia e posti per coalizione.\n\n- In una campagna la striscia dei **Day** mostra le giornate già pianificate: cliccane una per aprirla.\n- La riga verde dice dove sei iscritto.\n- Il riquadro giallo sotto mostra solo le **tue bozze**: gli altri non le vedono.",
          "The next 527th event is always on top: date in your time zone with Zulu time, tags, countdown and seats per coalition.\n\n- In a campaign the **Day** strip shows the days already planned: click one to open it.\n- The green line tells you where you're signed up.\n- The yellow box below shows only **your drafts**: nobody else sees them.") },
      { id: "cal", title: t("Calendario", "Calendar"), img: "02-calendario",
        body: t("Ogni evento è una barretta del colore del suo tipo: rosso campagna, arancione operazione, giallo training, viola riunione, blu JATF, verde Alleati. Un evento annullato resta visibile ma barrato.",
          "Each event is a bar in the colour of its type: red campaign, orange operation, yellow training, purple meeting, blue JATF, green Allies. A cancelled event stays visible but struck through.") },
      { id: "filters", title: t("Filtri e schede", "Filters and cards"), img: "03-schede",
        body: t("I filtri combinano tipo di evento, tipo di missione e «Solo dove sono iscritto».\n\n- **14/16**: posti presi su posti totali, quando il numero è chiuso.\n- **5 iscritti · senza limite**: voli dinamici senza un massimo, quindi niente «x/y».\n- Gli eventi JATF arrivano dal calendario JATF e portano al loro sito.",
          "Filters combine event type, mission type and «Only where I'm signed up».\n\n- **14/16**: seats taken out of total seats, when the number is fixed.\n- **5 signed up · no limit**: dynamic flights without a maximum, so no «x/y».\n- JATF events come from the JATF calendar and link to their site.") },
      { id: "done", title: t("Completate", "Completed"), img: "04-completate",
        body: t("Gli eventi finiti scendono qui, con i presenti presi dal Tacview, i file e lo stato dei debrief (per esempio «debrief 3/4»).",
          "Finished events move here, with attendance from the Tacview, the files and the debrief status (for example «debrief 3/4»).") },
      { id: "sub", title: t("Abbonarsi al calendario", "Calendar subscription"), img: "05-abbonati",
        body: t("Da loggato il link è **personale**: tutto il calendario del 527th, con un promemoria 15 minuti prima solo degli eventi a cui hai detto «Ci sono». Il link pubblico non ha promemoria.\n\nI calendari in abbonamento si aggiornano da soli ogni qualche ora e non avvisano quando nasce un evento nuovo: per quello c'è l'annuncio su Discord.",
          "When signed in the link is **personal**: the whole 527th calendar, with a reminder 15 minutes before the events you said «I'm in» to. The public link has no reminders.\n\nSubscribed calendars refresh by themselves every few hours and don't tell you when a new event appears: that's what the Discord announcement is for.") },
    ],
  },
  {
    id: "wiz-event", title: t("Passo 1 · Evento", "Step 1 · Event"),
    sections: [
      { id: "kind", title: t("Tipo", "Type"),
        body: t("Training, Operazione, Campagna o Riunione. La Riunione ha passi diversi (luogo, presenza, ordine del giorno, documenti).\n\nChi crea l'evento ne diventa l'**editor**: lo possono modificare lui, gli officer e i warrant.",
          "Training, Operation, Campaign or Meeting. A Meeting has different steps (place, attendance, agenda, documents).\n\nWhoever creates the event becomes its **editor**: they, the officers and the warrants can edit it.") },
      { id: "camp", title: t("Campagna e importa", "Campaign and import"), img: "30-wiz-1",
        body: t("- **Campagna**: nome e numero del Day. Il titolo diventa «<campagna> - Day <n>», con un sottotitolo facoltativo.\n- **Importa dalla giornata N** (campagna) o **Importa da un evento precedente**: copia voli, ruoli, file e impostazioni; poi cambi solo quello che serve. Data, ora e Day restano quelli nuovi.",
          "- **Campaign**: name and Day number. The title becomes «<campaign> - Day <n>», with an optional subtitle.\n- **Import from day N** (campaign) or **Import from a previous event**: copies flights, roles, files and settings; then you only change what's needed. Date, time and Day stay the new ones.") },
      { id: "cover", title: t("Copertina", "Cover"),
        body: t("Qualsiasi forma: si vede sempre intera fino a 16:9; più larga viene messa in un riquadro 16:9 con lo sfondo sfocato della stessa immagine. Senza copertina si usa quella predefinita del tipo.",
          "Any shape: it's always shown whole up to 16:9; wider images sit in a 16:9 frame over a blurred copy of themselves. Without a cover the type's default is used.") },
      { id: "access", title: t("Chi partecipa", "Who can join"),
        body: t("I ruoli Discord ammessi (Aggressor, Cadetti, Alleati, Flying Donkeys, 10° Stormo Phoenix) oppure **Tutti**: chiunque nel Discord abbia almeno un ruolo. Non c'è un numero massimo di posti: lo decidono i voli.",
          "The Discord roles allowed (Aggressor, Cadets, Allies, Flying Donkeys, 10° Stormo Phoenix) or **Everyone**: anyone in the Discord with at least one role. There's no seat limit: the flights decide it.") },
    ],
  },
  {
    id: "wiz-when", title: t("Passo 2 · Quando e dove", "Step 2 · When and where"),
    sections: [
      { id: "when", title: t("Data e durata", "Date and duration"),
        body: t("Data, ora e fuso: sotto vedi subito la conversione in Zulu. La durata è 2 ore di base, oppure «non specificata». La fine della missione è inizio più durata (o più 6 ore se non c'è): da lì si chiudono le iscrizioni, si declassificano i file e si apre il post missione.",
          "Date, time and time zone: the Zulu conversion shows right below. Duration is 2 hours by default, or «not specified». The mission ends at start plus duration (or plus 6 hours without one): from then sign-ups close, files are declassified and the post-mission opens.") },
      { id: "coals", title: t("Coalizioni e tipo di missione", "Coalitions and mission type"), img: "35-wiz-pve",
        body: t("Le coalizioni decidono il tipo di missione, e ogni cambio automatico è spiegato da un triangolo rosso:\n\n- Blu e Rossa insieme: la missione passa a **PvP** (si può scegliere PvPvE).\n- Una sola coalizione: torna **PvE**. Si può anche lasciare solo la Rossa.\n- PvE con due coalizioni toglie la Rossa; PvP con una sola la aggiunge.\n- Il Training resta Training con una o due coalizioni.",
          "Coalitions decide the mission type, and every automatic change is explained by a red triangle:\n\n- Blue and Red together: the mission becomes **PvP** (PvPvE can be picked).\n- One coalition: back to **PvE**. Red alone is allowed too.\n- PvE with two coalitions removes Red; PvP with one adds it.\n- Training stays Training with one or two coalitions.") },
      { id: "extra", title: t("Mappa, periodo e meteo", "Map, era and weather"), img: "31-wiz-2",
        body: t("Mappa, ora in missione, periodo e meteo finiscono nelle etichette della pagina evento e nell'annuncio. Ora in missione e meteo sono facoltativi.",
          "Map, in-mission time, era and weather end up in the event page tags and in the announcement. In-mission time and weather are optional.") },
    ],
  },
  {
    id: "wiz-flights", title: t("Passo 3 · Voli e ruoli", "Step 3 · Flights and roles"),
    sections: [
      { id: "fixed", title: t("Voli fissi", "Fixed flights"), img: "32-wiz-3",
        body: t("Li prepari tu: i piloti prendono i posti liberi.\n\n- **Aereo** per primo, dalla lista dei moduli (mod comprese).\n- **Callsign**: quattro schede, prima i predefiniti DCS di quell'aereo, poi i callsign 527th, i suggeriti dagli OM e tutti gli altri. Si cerca anche per sezione OM (es. «RAF») o si scrive a mano.\n- **N°** del volo (1-9) e quanti **aerei**.\n- **Ruolo**: BARCAP, SEAD, STRIKE, CAS… al passaggio del mouse la spiegazione presa dagli OM 527 e JATF; «Altro…» per scriverlo a mano.\n- **Obiettivo** facoltativo: lo ritrovi nel debrief del volo.\n\nIn PvP i voli si preparano per ogni coalizione.",
          "You set them up: pilots take the free seats.\n\n- **Aircraft** first, from the module list (mods included).\n- **Callsign**: four tabs, first the DCS defaults of that aircraft, then the 527th callsigns, those suggested by the OMs and all the others. You can search by OM section (e.g. «RAF») or type one.\n- Flight **No.** (1-9) and how many **aircraft**.\n- **Role**: BARCAP, SEAD, STRIKE, CAS… hover for the explanation from the 527 and JATF OMs; «Other…» to type one.\n- Optional **objective**: it shows up again in the flight's debrief.\n\nIn PvP flights are set up for each coalition.") },
      { id: "dyn", title: t("Voli dinamici", "Dynamic flights"),
        body: t("Con «Ammetti voli dinamici» il primo pilota che apre un volo sceglie aereo e callsign dalla tua lista; gli altri si uniscono.\n\n- **Quanti voli al massimo**, oppure «Senza limite».\n- **Aerei per volo**: i posti di ogni volo aperto.\n- **Aerei ammessi**: dalla tabella moduli, più un campo libero.\n\nVoli fissi e dinamici convivono nella stessa missione.",
          "With «Allow dynamic flights» the first pilot who opens a flight picks aircraft and callsign from your list; the others join.\n\n- **Max flights**, or «No limit».\n- **Aircraft per flight**: the seats of each opened flight.\n- **Allowed aircraft**: from the module table, plus a free field.\n\nFixed and dynamic flights live together in the same mission.") },
      { id: "support", title: t("Ruoli di supporto", "Support roles"),
        body: t("Commander, AWACS, GCI, ATC, JTAC, Istruttore, LSO, Tanker: un posto ciascuno, con callsign, numero facoltativo e stazione scritta a mano (per esempio «Torre di Al Dhafra»). Se ne possono mettere più dello stesso tipo.",
          "Commander, AWACS, GCI, ATC, JTAC, Instructor, LSO, Tanker: one seat each, with callsign, optional number and a free-text station (for example «Al Dhafra tower»). You can add several of the same kind.") },
      { id: "hold", title: t("Riserva e debrief", "Reserve and debrief"),
        body: t("- **Tempo per la riserva** (120 minuti di base): quando si libera un posto, il primo in riserva ha questo tempo per confermarlo, al massimo fino a 15 minuti prima dell'inizio. Poi il posto torna libero per tutti.\n- **Debrief a fine missione**: se attivo, almeno una persona per volo deve compilarlo; finché manca, i piloti di quel volo vedono il nastro rosso sotto il menu.",
          "- **Reserve hold time** (120 minutes by default): when a seat frees up, the first in reserve has this long to confirm it, at most until 15 minutes before the start. Then the seat is free for everyone.\n- **Debrief after the mission**: when on, at least one person per flight must fill it in; until then the flight's pilots see the red ribbon under the menu.") },
    ],
  },
  {
    id: "wiz-files", title: t("Passo 4 · Briefing e file", "Step 4 · Briefing and files"),
    sections: [
      { id: "brief", title: t("Briefing", "Briefing"), img: "33-wiz-4",
        body: t("«Briefing» è per tutti; in PvP ci sono anche «Briefing blu» e «Briefing rosso», ognuno visibile solo alla sua coalizione fino a fine missione. Se uno slot cambia, chi è iscritto viene avvisato.",
          "«Briefing» is for everyone; in PvP there are also «Blue briefing» and «Red briefing», each visible only to its coalition until the mission ends. When a slot changes, signed-up pilots are notified.") },
      { id: "seeall", title: t("Vede tutto", "Sees everything"),
        body: t("Solo PvP, e solo l'editor lo vede. Chi è nella lista, oltre all'editor, vede briefing e file di **entrambe** le coalizioni: officer e warrant in blocco, ruoli Discord o singole persone (un commander, un GCI, un istruttore). Gli altri non sanno chi è nella lista.\n\nAnche officer e warrant, se non sono nella lista, vedono una sola coalizione.",
          "PvP only, and only the editor sees it. Whoever is on the list, besides the editor, sees briefings and files of **both** coalitions: officers and warrants as a group, Discord roles or single people (a commander, a GCI, an instructor). Nobody else knows who's on the list.\n\nOfficers and warrants too see one coalition only, unless they're on the list.") },
      { id: "files", title: t("Altri file", "Other files"),
        body: t(".miz, kneeboard, immagini, PDF: per ognuno le pillole dicono chi lo vede prima della fine (Tutti, Blu o Rossa). Dopo la fine li vedono tutti. I file vanno nell'Hangar in «Operazioni/<evento>».",
          ".miz, kneeboards, pictures, PDFs: for each one the pills say who sees it before the end (All, Blue or Red). After the end everyone does. Files go to the Hangar in «Operazioni/<event>».") },
      { id: "mods", title: t("Mod in uso", "Mods in use"),
        body: t("Nome della mod e una nota libera (per esempio «OMM 527» o «obbligatoria»). Nella pagina evento compaiono come etichetta gialla «Mod in uso» e come riquadro.",
          "Mod name and a free note (for example «OMM 527» or «required»). On the event page they show as the yellow «Mods in use» tag and as a box.") },
    ],
  },
  {
    id: "wiz-publish", title: t("Passo 5 · Pubblica", "Step 5 · Publish"),
    sections: [
      { id: "preview", title: t("Anteprima dell'annuncio", "Announcement preview"), img: "34-wiz-5",
        body: t("L'annuncio come lo vedrà Discord, con le icone del bot: al massimo 5 voli per coalizione, oltre c'è «+ altri N voli · Vedi tutti» che porta al sito. Su Discord gli iscritti compaiono con il nickname completo del server. «Copia per Discord» copia il testo a mano.",
          "The announcement as Discord will show it, with the bot's icons: at most 5 flights per coalition, beyond that «+ N more flights · See all» links to the site. On Discord pilots show with their full server nickname. «Copy for Discord» copies the text by hand.") },
      { id: "chan", title: t("Canali e thread", "Channels and thread"),
        body: t("Uno o più canali, raggruppati per server e sezione; quello predefinito è già spuntato. I canali li aggiunge un officer nel Pannello admin › Integrazioni.\n\n«Crea un thread collegato all'annuncio» (spento di base) apre un thread sotto l'annuncio in ogni canale scelto. Nasce una volta sola: se qualcuno lo cancella non viene ricreato.",
          "One or more channels, grouped by server and category; the default one is already ticked. An officer adds channels in Admin panel › Integrations.\n\n«Create a thread under the announcement» (off by default) opens a thread under the announcement in each chosen channel. It's created only once: if someone deletes it, it isn't recreated.") },
      { id: "pub", title: t("Pubblicazione", "Publishing"), img: "07-salvato",
        body: t("Bozza, Subito o Programmata. L'annuncio Discord parte **solo** alla pubblicazione (o con «Ripubblica su Discord»). «Ripeti» (solo per un evento nuovo) crea una copia per ogni data.\n\nDopo «Salva» torni alla pagina dell'evento con il riquadro verde «Evento pubblicato» o «Modifiche salvate» (giallo «Programmato» se è programmata). Su un evento già pubblicato il sito chiede una riga di changelog: va nella notifica agli iscritti.",
          "Draft, Now or Scheduled. The Discord announcement goes out **only** when published (or with «Repost on Discord»). «Repeat» (new events only) makes a copy for each date.\n\nAfter «Save» you're back on the event page with the green «Event published» or «Changes saved» box (yellow «Scheduled» when scheduled). On a published event the site asks for a changelog line: it goes in the notice to signed-up pilots.") },
    ],
  },
  {
    id: "wiz-meeting", title: t("Riunione", "Meeting"),
    sections: [
      { id: "place", title: t("Luogo", "Place"),
        body: t("Canale vocale Situation Room, cena con link a Maps o un link. Il luogo lo vedono solo gli Aggressor (non i cadetti) e chi ha il link d'invito completo.",
          "Situation Room voice channel, a dinner with a Maps link, or a link. Only Aggressors (not cadets) and whoever has the full invite link see the place.") },
      { id: "presence", title: t("Presenza", "Attendance"),
        body: t("Libera, importante o obbligatoria. I presenti alla riunione vengono letti dal canale vocale.",
          "Free, important or mandatory. Who attended is read from the voice channel.") },
      { id: "agenda", title: t("Ordine del giorno", "Agenda"), img: "40-riunione",
        body: t("Punti con minuti e relatore. Con «Proposte dei membri» chiunque può proporre punti fino a 1 ora prima; editor o admin li accettano o scartano.",
          "Points with minutes and speaker. With «Member proposals» anyone can suggest points until 1 hour before; the editor or an admin accepts or drops them.") },
      { id: "docs", title: t("Documenti e pannello live", "Documents and live panel"), img: "41-riunione-live",
        body: t("I documenti vanno in «Riunioni/<data> <titolo>» e li può caricare chiunque.\n\nAll'ora della riunione l'editor preme «Inizia la riunione»: la pagina diventa un pannello live con punto corrente, sondaggi, idee, «Chiedo la parola», decisioni e azioni. «Chiudi riunione» lo trasforma nel verbale.",
          "Documents go to «Riunioni/<date> <title>» and anyone can upload them.\n\nAt meeting time the editor presses «Start the meeting»: the page becomes a live panel with current point, polls, ideas, «I'd like to speak», decisions and actions. «Close meeting» turns it into the minutes.") },
    ],
  },
  {
    id: "event", title: t("Iscriversi all'evento", "Signing up"),
    sections: [
      { id: "head", title: t("La testata", "The header"), img: "10-testata",
        body: t("Data nel tuo fuso con lo Zulu accanto, durata, mappa, etichette e presentazione. Passando sull'etichetta gialla «Mod in uso» vedi l'elenco. La riga gialla «Aggiornato» dice quando e cosa è cambiato dopo la pubblicazione.",
          "Date in your time zone with Zulu next to it, duration, map, tags and description. Hover the yellow «Mods in use» tag for the list. The yellow «Updated» line says when and what changed after publishing.") },
      { id: "files", title: t("File e CLASSIFIED", "Files and CLASSIFIED"), img: "13-file-classified",
        body: t("Prima i file «Per tutti», poi le linguette per coalizione. PNG, JPG e PDF si aprono nel sito; il resto si scarica.\n\nIn PvP la linguetta dell'altra coalizione è chiusa dal fascicolo **CLASSIFIED** fino a fine missione, con il conto alla rovescia. Lo aprono solo l'editor e chi è in «Vede tutto». Dopo la fine si apre per tutti.",
          "First the «For everyone» files, then a tab per coalition. PNG, JPG and PDF open in the site; the rest downloads.\n\nIn PvP the other coalition's tab is closed by the **CLASSIFIED** folder until the mission ends, with a countdown. Only the editor and whoever is in «Sees everything» can open it. After the end it opens for everyone.") },
      { id: "seats", title: t("Scegliere un posto", "Picking a seat"), img: "15-voli",
        body: t("Sopra ci sono le risposte veloci (Ci sono, Forse, Non ci sono) e i filtri: solo aerei che possiedo, aerei o elicotteri, ruolo, solo posti liberi.\n\nPer ogni volo: aereo, ruolo, obiettivo e i posti con «Prendi». «✓ IN HANGAR» o «✕ NON POSSEDUTO» si basa sui moduli spuntati nel tuo profilo. Dopo l'iscrizione la barra in alto ti permette di cambiare posto o lasciarlo.",
          "On top there are the quick answers (I'm in, Maybe, Not coming) and the filters: only aircraft I own, planes or helicopters, role, only free seats.\n\nFor each flight: aircraft, role, objective and the seats with «Take». «✓ IN HANGAR» or «✕ NOT OWNED» comes from the modules ticked in your profile. Once signed up, the bar on top lets you change or leave your seat.") },
      { id: "dyn", title: t("Aprire un volo dinamico", "Opening a dynamic flight"), img: "17-apri-volo",
        body: t("«Apri un volo» dice quanti voli restano. Chi lo apre sceglie l'aereo (tra quelli ammessi), il callsign con il menu a schede, numero, ruolo, quanti aerei, un obiettivo facoltativo e il proprio posto. Gli altri si uniscono ai posti liberi.",
          "«Open a flight» tells how many flights are left. Whoever opens it picks the aircraft (among those allowed), the callsign from the tabbed menu, number, role, size, an optional objective and their own seat. The others join the free seats.") },
      { id: "pvp", title: t("PvP: la coalizione è per sempre", "PvP: your coalition is final"), img: "18-prendi-coalizione",
        body: t("In PvP il primo posto che prendi decide la tua coalizione, e il sito chiede conferma. Dentro la tua coalizione cambi posto quando vuoi; i posti dell'altra li vedi ma non li puoi prendere. Solo l'editor, un officer o un warrant possono spostarti.",
          "In PvP the first seat you take decides your coalition, and the site asks you to confirm. Within your coalition you can move freely; you see the other side's seats but can't take them. Only the editor, an officer or a warrant can move you across.") },
      { id: "reserve", title: t("Riserve", "Reserves"), img: "19-lascia-riserva",
        body: t("Su un volo o un ruolo pieno c'è «Riserva», anche su più voli. Quando un posto si libera è tenuto per il primo in riserva, che riceve un messaggio privato con il tempo per confermare; poi torna libero per tutti. Chi lascia un posto con qualcuno in riserva viene avvisato che perderà la priorità.",
          "Full flights and roles offer «Reserve», even on several flights. When a seat frees up it's held for the first in reserve, who gets a direct message with the time to confirm; then it's free for everyone. Whoever leaves a seat with someone in reserve is warned they'll lose priority.") },
      { id: "answers", title: t("Chi ha risposto", "Who answered"),
        body: t("Tre colonne: Ci sono (con quanti hanno già un posto), Forse, Non ci sono. Promemoria 3 ore e 15 minuti prima arrivano in privato a chi ha detto «Ci sono»; si spengono dal profilo.",
          "Three columns: I'm in (with how many already have a seat), Maybe, Not coming. Reminders 3 hours and 15 minutes before go by direct message to whoever said «I'm in»; turn them off in your profile.") },
    ],
  },
  {
    id: "event-edit", title: t("Gestire l'evento", "Managing the event"),
    sections: [
      { id: "manage", title: t("Modifica, Ripubblica, Gestisci iscritti", "Edit, Repost, Manage sign-ups"), img: "16-barra-editor",
        body: t("- **Modifica evento** riapre la procedura; prima di salvare un evento pubblicato chiede una riga di changelog. Gli iscritti sono avvisati solo se cambia un briefing, la data o l'ora, o il loro volo.\n- **Ripubblica su Discord** rimanda l'annuncio se è stato cancellato.\n- **Gestisci iscritti**: «Sposta in…» un altro posto (anche nell'altra coalizione, ignorando le riserve) o «Togli dal posto». Chi viene spostato riceve un messaggio privato.\n- In PvP l'editor spunta qui **👁 Vede tutto** accanto a ogni nome; chi è nella lista ha il nome in viola.",
          "- **Edit event** reopens the wizard; before saving a published event it asks for a changelog line. Signed-up pilots are notified only when a briefing, the date or time, or their flight changes.\n- **Repost on Discord** sends the announcement again if it was deleted.\n- **Manage sign-ups**: «Move to…» another seat (also across coalitions, skipping reserves) or «Remove from seat». Whoever is moved gets a direct message.\n- In PvP the editor ticks **👁 Sees everything** next to each name here; people on the list show in purple.") },
    ],
  },
  {
    id: "after", title: t("Dopo la missione", "After the mission"),
    sections: [
      { id: "post", title: t("Post missione", "Post-mission"), img: "20-post-missione",
        body: t("Dopo la fine la pagina si apre con questa sezione, in cima.\n\n- **Tacview ufficiale**: uno solo per missione, lo carica l'editor (o un officer o warrant). Se manca, chi scrive il debrief può caricare il proprio, che diventa quello di tutti.\n- **File e video**: foto, PDF, riepiloghi e link.\n- **Chi ha volato**: presenti in verde, iscritti assenti barrati, e per ogni volo il casellone del debrief.\n- **Bravo Zulu** positivi pubblici; quelli negativi li vedono editor, officer, warrant e il pilota interessato, senza sapere chi li ha dati.\n- **Scatti della missione**: chiunque del 527th può caricare gli screenshot più belli fino a 7 giorni dopo la fine. Il modulo e la mappa sono già scelti (si possono cambiare), la didascalia è facoltativa; missione, data e autore li mette il sito. Finiscono subito in Media › Dal cockpit e gli officer li controllano in Pannello admin › Foto e livree › Caricate dai membri.",
          "After the end the page opens with this section, on top.\n\n- **Official Tacview**: one per mission, uploaded by the editor (or an officer or warrant). If missing, whoever writes a debrief can upload theirs, which becomes everyone's.\n- **Files and videos**: pictures, PDFs, summaries and links.\n- **Who flew**: present in green, absent sign-ups struck through, and the debrief box for each flight.\n- Positive **Bravo Zulus** are public; negative ones are seen by the editor, officers, warrants and the pilot concerned, without knowing who gave them.") },
      { id: "tacview", title: t("Abbinamento nomi e presenze", "Name matching and attendance\n- **Mission screenshots**: anyone in the 527th can upload their best screenshots up to 7 days after the end. Module and map are already picked (they can be changed), the caption is optional; mission, date and author are added by the site. They go straight to Media › From the cockpit and officers check them in Admin panel › Photos and liveries › Uploaded by members."), img: "21-tacview",
        body: t("A sinistra il nome nel Tacview, a destra il membro del 527th. L'etichetta dice come è stato abbinato (dal database, dal nome, dal modex, da assegnare). «È un'IA» toglie un nome per sempre. Gli iscritti assenti si possono abbinare o segnare presenti senza Tacview.\n\n«Conta come» sceglie 527th o JATF; «Salva e conferma N presenze» dà +1 a ognuno. Riconfermando, le presenze di prima vengono rimesse, mai contate due volte.",
          "On the left the Tacview name, on the right the 527th member. The tag says how it was matched (from the database, by name, by modex, to assign). «It's an AI» hides a name for good. Absent sign-ups can be matched or marked present without Tacview.\n\n«Counts as» picks 527th or JATF; «Save and confirm N attendances» gives +1 to each. Confirming again replaces the previous attendance, never counts twice.") },
      { id: "debrief", title: t("Il debrief", "The debrief"), img: "24-debrief-modulo",
        body: t("Uno per volo, scritto da chiunque ne facesse parte: il primo che lo invia vale per tutti. Nessuna scadenza: finché manca, i piloti del volo vedono il nastro rosso sotto il menu.\n\n- **Tipo di missione** (SEAD, Strike, CAP…): parte da quello dell'evento e si può cambiare se avete fatto altro (resta scritto quello originale). Se il volo dinamico non l'aveva, va scelto per forza. Conta per le statistiche per ruolo.\n- Esito, statistiche (per ora a mano), ricostruzione obbligatoria e punti chiave «Esito · Causa · Correzione».\n- Feedback all'editor: voto da 1 a 10; il commento diventa obbligatorio con un voto da 7 in giù, chiesto solo all'invio.\n- Bravo Zulu, Intel essenziale con coordinate in ogni formato DCS, file.\n\nChi l'ha scritto, l'editor, un officer o un warrant possono **eliminarlo** dalla finestra di lettura: con lui spariscono il voto all'editor e i Bravo Zulu dati lì (l'Intel resta), il volo torna da compilare e, se l'ha eliminato un altro, l'autore riceve un messaggio diretto.\n- **Scatti della missione** (ultima sezione, facoltativa): gli screenshot da condividere con tutti, con il modulo del tuo volo già scelto. Si possono caricare anche senza inviare il debrief.",
          "One per flight, written by anyone who flew in it: the first one sent counts for all. No deadline: until it's done the flight's pilots see the red ribbon under the menu.\n\n- **Mission type** (SEAD, Strike, CAP…): starts from the event's and can be changed if you flew something else (the original stays noted). If a dynamic flight had none, it must be picked. It counts for the per-role statistics.\n- Outcome, statistics (by hand for now), a required reconstruction and key points «Outcome · Cause · Fix».\n- Feedback to the editor: a 1-10 rating; the comment becomes required for 7 or less, asked only when sending.\n- Bravo Zulu, essential Intel with coordinates in any DCS format, files.\n\nIts author, the editor, an officer or a warrant can **delete** it from the reading window: the rating for the editor and the Bravo Zulus given there go with it (the Intel stays), the flight goes back to to-do and, if someone else deleted it, the author gets a direct message.") },
      { id: "intel", title: t("Intel", "Intel\n- **Mission screenshots** (last section, optional): screenshots to share with everyone, with your flight's module already picked. They can be uploaded without sending the debrief."), img: "25-intel-campagna",
        body: t("«Tutto l'Intel della campagna» raccoglie le voci di ogni Day, filtrabili per tipo, stato e formato delle coordinate. Sulla mappa il rombo pieno è una posizione da coordinate, quello tratteggiato una posizione approssimata. In PvP l'Intel di una coalizione resta classificato per l'altra fino alla fine della campagna.",
          "«All the campaign Intel» gathers the entries of every Day, filtered by type, state and coordinate format. On the map a solid diamond is a position from coordinates, a dashed one an approximate position. In PvP one coalition's Intel stays classified for the other until the campaign ends.") },
    ],
  },
];

export const topicOf = (id: string) => GUIDE.find((x) => x.id === id);
