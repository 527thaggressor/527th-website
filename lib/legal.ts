// Privacy notice (art. 13 GDPR) and cookie policy, it/en. Kept generic on purpose:
// a group of friends, no company, no money, no tracking (Tommy, 1/12/2026).
export const CONTACT = "527thaggressor@gmail.com";
export const UPDATED = { it: "7 dicembre 2026", en: "7 December 2026" };
type Doc = { title: string; lead: string; sections: [string, string[]][] };

const PRIVACY_IT: Doc = {
  title: "Informativa privacy",
  lead: "Come trattiamo i dati personali di chi visita il sito e di chi accede con Discord, ai sensi dell'art. 13 del Regolamento UE 2016/679 (GDPR) e del Codice privacy italiano.",
  sections: [
    ["Chi siamo", [`Il 527th Aggressor Squadron è un gruppo amatoriale di amici che vola su DCS World: non è un'azienda né un'associazione e non ha scopo di lucro. Il sito è gestito dagli officer della squadriglia, che decidono come vengono trattati i dati (titolari del trattamento). Per qualsiasi richiesta: ${CONTACT}.`]],
    ["Quali dati trattiamo", [
      "Visita del sito: indirizzo IP, tipo di browser e pagine richieste, registrati nei log tecnici dell'hosting. Le statistiche di visita sono anonime e aggregate e non usano cookie.",
      "Accesso con Discord: ID Discord, nome utente e nickname sul server, avatar e ruoli nel server del 527th. Non riceviamo né la tua email né la password.",
      "Area membri: quello che inserisci tu (frase del profilo, moduli posseduti e preferiti, fuso orario, iscrizioni agli eventi, file caricati nell'Hangar) e un registro di chi ha caricato, rinominato o cancellato i file.",
      "Ultima visita: quando accedi con Discord registriamo data e ora dell'ultima volta che hai aperto il sito (aggiornata al massimo ogni 5 minuti) e i giorni in cui l'hai aperto, senza orari né pagine. Se provi ad accedere senza un ruolo nel nostro Discord, salviamo il tuo ID e nome Discord e quando ci hai provato, così un officer può farti entrare. Lo vedono solo gli officer, nel pannello admin.",
      "Dati di squadriglia: callsign, modex, livello, qualifiche, medaglie e presenze, presi dal foglio interno della squadriglia e mostrati nel Roster pubblico; la città, solo per la mappa visibile agli admin.",
    ]],
    ["Perché e su quale base", [
      "Far funzionare il sito e l'area riservata, organizzare voli ed eventi, mostrare il Roster e le medaglie della squadriglia: legittimo interesse del gruppo e dei suoi membri (art. 6.1.f GDPR) e, per l'area membri, il servizio che chiedi accedendo (art. 6.1.b).",
      "Sicurezza del sito e prevenzione degli abusi: legittimo interesse.",
      "Non usiamo i dati per pubblicità, non li vendiamo e non facciamo profilazione.",
    ]],
    ["A chi arrivano i dati", [
      "Solo ai fornitori che ci servono per far funzionare il sito: Vercel (hosting del sito, USA), Supabase (database, server in Germania), Discord (accesso e bot), Google (Drive e fogli della squadriglia), Aruba (dominio e archivio FTP), GitHub (codice e copie di backup).",
      "Per i fornitori fuori dall'UE il trasferimento è coperto dalle clausole contrattuali standard della Commissione europea o dal Data Privacy Framework UE-USA.",
      "Gli officer e i warrant officer della squadriglia vedono i dati dell'area membri per gestirla.",
    ]],
    ["Per quanto tempo", [
      "Log tecnici: il tempo previsto dall'hosting, di solito pochi giorni.",
      "Accesso: il cookie di sessione dura 30 giorni, o finché esci.",
      "Dati dell'area membri e del Roster: finché fai parte della squadriglia; se esci o lo chiedi, li cancelliamo, salvo lo storico delle medaglie e delle presenze, che resta come archivio del gruppo se non chiedi di toglierlo. Le copie di backup si cancellano da sole dopo 30 giorni.",
    ]],
    ["I tuoi diritti", [
      `Puoi chiedere in qualsiasi momento di vedere, correggere o cancellare i tuoi dati, di limitarne l'uso, di opporti al trattamento o di riceverne una copia, scrivendo a ${CONTACT}. Rispondiamo entro un mese.`,
      "Puoi anche presentare reclamo al Garante per la protezione dei dati personali (www.garanteprivacy.it).",
    ]],
    ["Minori", ["Il sito non è pensato per chi ha meno di 14 anni. Se sei più giovane, accedi solo con il consenso di un genitore."]],
  ],
};

const PRIVACY_EN: Doc = {
  title: "Privacy notice",
  lead: "How we handle the personal data of visitors and of members who sign in with Discord, under art. 13 of EU Regulation 2016/679 (GDPR) and Italian privacy law.",
  sections: [
    ["Who we are", [`The 527th Aggressor Squadron is an amateur group of friends flying DCS World: not a company or an association, and not for profit. The site is run by the squadron's officers, who decide how data is handled (data controllers). For any request: ${CONTACT}.`]],
    ["What data we handle", [
      "Visiting the site: IP address, browser type and requested pages, in the hosting's technical logs. Visit statistics are anonymous and aggregated and use no cookies.",
      "Signing in with Discord: Discord ID, username and server nickname, avatar and roles on the 527th server. We never receive your email or password.",
      "Members' area: what you enter yourself (profile quote, owned and favourite modules, time zone, event sign-ups, files uploaded to the Hangar) and a log of who uploaded, renamed or deleted files.",
      "Last visit: when you're signed in with Discord we record the date and time you last opened the site (updated at most every 5 minutes) and the days you opened it, with no times or pages. If you try to sign in without a role on our Discord, we keep your Discord id and name and when you tried, so an officer can let you in. Only officers see it, in the admin panel.",
      "Squadron data: callsign, modex, level, qualifications, medals and attendance, from the squadron's internal sheet and shown in the public Roster; the city, only for the map that admins see.",
    ]],
    ["Why, and on what basis", [
      "Running the site and the members' area, organising flights and events, showing the squadron's Roster and medals: legitimate interest of the group and its members (art. 6.1.f GDPR) and, for the members' area, the service you ask for by signing in (art. 6.1.b).",
      "Site security and abuse prevention: legitimate interest.",
      "We don't use data for advertising, don't sell it and don't profile anyone.",
    ]],
    ["Who receives the data", [
      "Only the providers the site needs: Vercel (site hosting, USA), Supabase (database, servers in Germany), Discord (sign-in and bot), Google (the squadron's Drive and sheets), Aruba (domain and FTP archive), GitHub (code and backup copies).",
      "Transfers to providers outside the EU are covered by the European Commission's standard contractual clauses or the EU-US Data Privacy Framework.",
      "The squadron's officers and warrant officers see members' area data to run it.",
    ]],
    ["How long", [
      "Technical logs: as long as the hosting keeps them, usually a few days.",
      "Sign-in: the session cookie lasts 30 days, or until you sign out.",
      "Members' area and Roster data: while you're in the squadron; if you leave or ask, we delete it, except the medal and attendance history, which stays as the group's archive unless you ask us to remove it. Backup copies delete themselves after 30 days.",
    ]],
    ["Your rights", [
      `You can ask at any time to see, correct or delete your data, to restrict its use, to object, or to get a copy, by writing to ${CONTACT}. We reply within a month.`,
      "You can also complain to the Italian data protection authority, the Garante per la protezione dei dati personali (www.garanteprivacy.it), or to the authority where you live.",
    ]],
    ["Minors", ["The site isn't meant for anyone under 14. If you're younger, sign in only with a parent's consent."]],
  ],
};

const COOKIE_IT: Doc = {
  title: "Cookie",
  lead: "Il sito usa solo quello che serve per funzionare: niente cookie di profilazione, pubblicità o tracciamento. Per questo non trovi il banner di consenso (Linee guida cookie del Garante, 10 giugno 2021).",
  sections: [
    ["Cookie tecnico", ["527th_session: tiene aperto l'accesso con Discord. Si crea solo quando accedi, dura 30 giorni e sparisce quando esci. Senza, l'area membri non funziona."]],
    ["Preferenze salvate nel browser", ["Alcune scelte restano solo sul tuo dispositivo, nella memoria del browser (localStorage), e non vengono inviate a nessuno: fuso orario, moduli spuntati prima del salvataggio sul sito, frase del profilo in bozza. Le puoi cancellare dalle impostazioni del browser."]],
    ["Statistiche", ["Le statistiche di visita (Vercel Web Analytics e Speed Insights) non usano cookie e non riconoscono il singolo visitatore: contano solo pagine viste e velocità del sito in forma aggregata."]],
    ["Contenuti esterni", ["Gli avatar dei piloti sono immagini caricate dai server di Discord, e le foto degli ultimi post Instagram nella pagina Media arrivano dai server di Instagram: entrambi possono vedere il tuo indirizzo IP come per qualsiasi immagine sul web. I link a YouTube, Twitch, Instagram, Facebook e Discord aprono quei siti, con le loro regole sui cookie."]],
    ["Contatti", [`Per domande: ${CONTACT}. Le regole su come trattiamo i dati sono nell'Informativa privacy.`]],
  ],
};

const COOKIE_EN: Doc = {
  title: "Cookies",
  lead: "The site only uses what it needs to work: no profiling, advertising or tracking cookies. That's why there's no consent banner (Italian Garante cookie guidelines, 10 June 2021).",
  sections: [
    ["Technical cookie", ["527th_session: keeps you signed in with Discord. It's only set when you sign in, lasts 30 days and is removed when you sign out. Without it the members' area doesn't work."]],
    ["Preferences kept in your browser", ["Some choices stay only on your device, in the browser's storage (localStorage), and are sent to no one: time zone, modules ticked before saving to the site, a draft profile quote. You can clear them from your browser settings."]],
    ["Statistics", ["Visit statistics (Vercel Web Analytics and Speed Insights) use no cookies and don't recognise individual visitors: they only count page views and site speed in aggregate."]],
    ["External content", ["Pilots' avatars are images loaded from Discord's servers, and the pictures of the latest Instagram posts on the Media page come from Instagram's servers: both can see your IP address as with any image on the web. Links to YouTube, Twitch, Instagram, Facebook and Discord open those sites, under their own cookie rules."]],
    ["Contact", [`Questions: ${CONTACT}. How we handle data is in the Privacy notice.`]],
  ],
};

export const legal = (lang: string) => (lang === "en" ? { privacy: PRIVACY_EN, cookie: COOKIE_EN, updated: `Last updated: ${UPDATED.en}` } : { privacy: PRIVACY_IT, cookie: COOKIE_IT, updated: `Ultimo aggiornamento: ${UPDATED.it}` });
