# 527th Aggressor Squadron — sito

Il sito del **527th Aggressor Squadron**, un gruppo di amici che vola su DCS World.
Siamo una squadriglia prima di tutto per stare insieme: ci troviamo il mercoledì
sera per training, operazioni e campagne, e qualche volta anche a tavola. Il sito
racconta chi siamo, tiene traccia di quello che facciamo e ci aiuta a organizzarci.

🌐 **[527th.it](https://527th.it)** · italiano e inglese (`/it`, `/en`)

## Cosa c'è

**Pubblico**

- **Home**: video, gli aerei che voliamo, le mappe più usate, i numeri della squadriglia.
- **Roster**: piloti divisi per livello (Officers, Warrant Officers, Aggressors, Cadetti),
  con avatar Discord, modex e qualifiche.
- **Pagina pilota**: profilo, presenze, qualifiche, medagliere con nastrini, medaglie e
  cofanetti, e la "vetrina" in stile shadow box.
- **Operazioni**: i nostri eventi (training, operazioni, campagne) e quelli JATF, con
  calendario mensile, pagina evento, ATO e orari nel fuso di chi legge più lo Zulu.
  Calendario in abbonamento (`/calendario.ics`) e "Aggiungi al calendario" per ogni evento.
- **Media**: screenshot "Dal cockpit" filtrabili per modulo e livree della squadriglia.
- **Arruolamento**, privacy, cookie e una pagina 404 a tema radar.

**Zona Aggressors** (accesso con Discord)

- **Il mio profilo**: moduli DCS posseduti, Combat Ready, motto, fuso orario, calendario personale con promemoria.
- **Moduli della squadriglia**: tabella di chi ha cosa, con filtri.
- **Iscrizioni agli eventi** e **Nuovo evento** (procedura guidata per officer e warrant officer).
- **Hangar**: archivio file della squadriglia (Google Drive e FTP).
- **Pannello admin**: membri, permessi e richieste di ruolo, gestione dati, integrazioni,
  sicurezza ("Disconnetti tutti").

## Stack

- [Next.js](https://nextjs.org) 15 (App Router) e React 19, TypeScript
- Hosting su [Vercel](https://vercel.com) (funzioni nella regione `fra1`)
- Database Postgres su [Supabase](https://supabase.com) tramite [Kysely](https://kysely.dev)
  (facoltativo; il codice resta compatibile anche con MySQL 8)
- Login con Discord (OAuth, scope `identify`) e sessione in un cookie firmato
- Dati da Discord (bot), Google Sheet delle presenze, Google Drive, FTP e calendario JATF
- GitHub Actions per la sincronizzazione ogni 10 minuti e il backup notturno cifrato

## Avvio in locale

Serve Node.js 22 o più recente.

```bash
npm install
cp .env.example .env.local   # facoltativo: senza variabili il sito parte con i dati di esempio
npm run dev                  # http://localhost:3000
npm test                     # test della cartella lib/
npm run build
```

Senza variabili d'ambiente il sito funziona lo stesso: usa gli snapshot e i dati di
esempio in `lib/`, e il login Discord resta spento.

### Database

```bash
npm run db:migrate                 # crea o aggiorna le tabelle (serve DATABASE_URL)
npm run db:backup                  # copia del database in JSON
npm run db:restore -- backup.json  # ripristino (legge anche i backup cifrati di GitHub)
```

## Struttura

| Percorso | Cosa contiene |
| --- | --- |
| `app/[lang]/` | Pagine pubbliche e Zona Aggressors, in italiano e inglese |
| `app/api/` | Login, eventi, Zona, cron di sincronizzazione e backup |
| `components/` | Componenti React condivisi |
| `lib/` | Logica e dati: medaglie, rack, callsign, eventi, calendari, Discord, Drive, FTP |
| `lib/db/` | Database (Kysely): migrazioni, tabelle, backup |
| `lib/connectors/` | Le fonti esterne che il sync copia nel database |
| `public/` | Immagini, medaglie (`ribbons/`, `full-medals/`, `medal-cases/`), livree, font |
| `scripts/` | Indice dei media e comandi del database |
| `.github/workflows/` | Sync ogni 10 minuti e backup notturno |

## Variabili d'ambiente

Tutte facoltative: ogni funzione si accende quando trova le sue variabili. I valori
segreti stanno solo su Vercel (o in `.env.local` sul proprio computer), **mai nella repo**.
L'elenco commentato è in [`.env.example`](.env.example).

| Variabile | A cosa serve |
| --- | --- |
| `SITE_URL` | Indirizzo pubblico del sito |
| `AUTH_SECRET` | Firma del cookie di sessione |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | Login con Discord |
| `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID` | Roster, ruoli e avatar dal server Discord |
| `DISCORD_PUBLIC_KEY` | Pulsanti degli annunci evento su Discord |
| `DISCORD_EVENTS_CHANNEL_ID`, `DISCORD_OFFICERS_CHANNEL_ID`, `DISCORD_FILES_CHANNEL_ID` | Canali per annunci, richieste di ruolo e richieste di file |
| `DATABASE_URL` | Database (`postgres://…` per Supabase, `mysql://…` per MySQL) |
| `CRON_SECRET` | Protegge sync e backup (anche nei secrets di GitHub Actions) |
| `BACKUP_KEY` | Chiave dei backup cifrati (se manca si usa `CRON_SECRET`) |
| `MEDALS_SHEET_ID`, `MEDALS_SHEET_GID` | Foglio Google di presenze e medaglie |
| `GOOGLE_SA_EMAIL`, `GOOGLE_SA_KEY`, `DRIVE_FOLDER_ID`, `DRIVE_MODULES_FILE_ID` | Hangar e moduli da Google Drive (service account in sola lettura) |
| `FTP_HOST`, `FTP_USER`, `FTP_PASSWORD`, `FTP_PORT`, `FTP_DIR`, `FTP_SECURE` | Hangar su FTP |
| `INSTAGRAM_TOKEN`, `INSTAGRAM_USER_ID` (opz.) | Striscia "Su Instagram" in Media: token dell'utente di sistema del portfolio 527th (app Meta "Sito 527th"), senza scadenza |
| `SMTP_USER`, `SMTP_PASS`, `MAIL_TO` | Mail del sito (conferme agli officer) |
| `EDGE_CONFIG`, `VERCEL_API_TOKEN`, `VERCEL_TEAM_ID` | "Disconnetti tutti" dal pannello admin |
| `DKS_COOKIE`, `DKS_WING_ID` | ATO da DKS (in stand-by) |
| `PILOT_CITIES` | Mappa dei membri (solo admin) |
| `SUPER_ADMINS` | Id Discord che saltano le conferme (vuoto) |

## Deploy

Il sito è su Vercel, collegato a questa repo: ogni push su `main` va in produzione
e ogni pull request riceve un'anteprima. Le variabili si impostano in
**Project Settings → Environment Variables**.

Per Discord, nell'applicazione va aggiunto il redirect OAuth
`https://<dominio>/api/auth/callback`.

I due workflow di GitHub Actions chiamano il sito con `CRON_SECRET`:

- `sync.yml`, ogni 10 minuti: copia nel database foglio presenze, Discord, JATF e le altre fonti.
- `backup.yml`, ogni notte: backup cifrato del database, tenuto come artifact per 30 giorni.

## Contribuire

Il sito lo curiamo noi della squadriglia. Se vuoi proporre una modifica apri una issue
o una pull request; i merge li fa a mano il tech team.

Palette: rosso `#EC1B30`, nero `#1E1E1E`, grigio chiaro `#CACACA`, giallo `#F3B223` solo
per piccoli accenti. Il nome del gruppo usa il font SU-30SM, sempre in minuscolo con "th" in apice.

## Contatti

📧 [527thaggressor@gmail.com](mailto:527thaggressor@gmail.com) ·
[Discord](https://discord.gg/mrPjCTAhkc) ·
[YouTube](https://www.youtube.com/channel/UC0uiQF0V7Q7qeZt8o69c0MQ) ·
[Twitch](https://twitch.tv/527th_aggressor) ·
[Instagram](https://instagram.com/527th_aggressor) ·
[Facebook](https://facebook.com/527thaggressor)

*In arduis intrepidus.*
