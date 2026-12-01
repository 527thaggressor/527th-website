# 527th Aggressor Squadron — sito

Sito del 527th Aggressor Squadron (DCS World): vetrina, eventi/ATO collegati a Discord, roster e profili pilota con statistiche e medaglie.

## Avvio in locale

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # test di parsing nickname e callsign
npm run build
```

## Struttura

- `app/[lang]/` — pagine in italiano e inglese (`/it`, `/en`)
- `lib/data.ts` — dati di esempio, con la stessa forma che avrà il database
- `lib/nickname.ts` — legge modex e callsign dal nickname Discord (`141 | {527th} ienatom`, cadetti `527 (C) | nome` → `CDT`)
- `lib/callsign.ts` — callsign dei voli: 6 commander, 7 istruttori, 8 elicotteri/CSAR, 9 riservato, 1–5 casuali
- `public/img/` — patch, ali, medaglie (versioni leggere in WebP)

## Palette

Rosso `#EC1B30`, nero `#1E1E1E`, giallo `#F3B223` (solo accenti), grigio chiaro `#CACACA`.
Il titolo usa Russo One in attesa del font SU-30SM.

## Prossime fasi

1. Login con Discord, sync del roster dai ruoli, pannello admin medaglie (Supabase)
2. Eventi e iscrizioni dal sito e dal post Discord
3. Statistiche da DCSServerBot

## Medaglie

Le immagini vanno in tre cartelle, con **lo stesso nome file** per la stessa medaglia
(minuscolo, trattini al posto degli spazi, es. `founder.png`):

- `public/medals/ribbons/`: nastrino (proporzione circa 3,2:1, come nel rack)
- `public/medals/full-medals/`: medaglia intera
- `public/medals/medal-cases/`: cofanetto, che si apre quando si clicca il nastrino

Rack: massimo 3 nastrini per riga, righe centrate. Le righe sotto sono sempre piene;
quella in alto prende quelli che avanzano (1, 2 o 3) ed è la più alta in precedenza.

## Database

Facoltativo: senza `DATABASE_URL` il sito usa il foglio, i file JSON sull'FTP e gli snapshot.

- `DATABASE_URL`: `postgres://…` (Supabase, Transaction pooler, porta 6543) oppure `mysql://…` (MySQL 8, serve `npm i mysql2`). Il codice usa Kysely con soli tipi comuni ai due database.
- `CRON_SECRET`: su Vercel e nei secrets di GitHub Actions.
- Ogni 10 minuti `.github/workflows/sync.yml` chiama `/api/cron/sync`: crea/aggiorna le tabelle (`lib/db/migrations.ts`) e copia il foglio Presenze (job in `lib/sync.ts`).
- Ogni notte `.github/workflows/backup.yml` salva tutto il database in JSON come artifact (30 giorni).
- Da computer: `npm run db:migrate`, `npm run db:backup -- file.json`, `npm run db:restore -- file.json` (anche per passare da PostgreSQL a MySQL).
