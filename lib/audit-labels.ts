// Names of the Registro's sections and actions, in Italian and English (lib/audit.ts writes the ids).
type L = { it: string; en: string };

export const SECTION_LABEL: Record<string, L> = {
  membri: { it: "Membri e permessi", en: "Members and permissions" }, permessi: { it: "Permessi", en: "Permissions" },
  alleati: { it: "Gruppi alleati", en: "Allied groups" }, file: { it: "File FTP", en: "FTP files" }, gestione: { it: "Gestione file", en: "File management" },
  moduli: { it: "Moduli dei membri", en: "Members' modules" }, presenze: { it: "Presenze e medaglie", en: "Attendance and medals" },
  debrief: { it: "Debrief", en: "Debriefs" }, tacview: { it: "Tacview e statistiche", en: "Tacview and statistics" }, parametri: { it: "Standard e parametri", en: "Standards and parameters" },
  dati: { it: "Gestione dati", en: "Data management" }, media: { it: "Foto e livree", en: "Photos and liveries" }, integrazioni: { it: "Integrazioni", en: "Integrations" },
  sicurezza: { it: "Sicurezza", en: "Security" }, eventi: { it: "Eventi", en: "Events" }, profili: { it: "Profili", en: "Profiles" },
  pubblicazioni: { it: "Pubblicazioni", en: "Publications" }, gulag: { it: "Gulag", en: "Gulag" },
};

export const ACTION_LABEL: Record<string, L> = {
  "gulag-in": { it: "mandato nel Gulag", en: "sent to the Gulag" }, "gulag-out": { it: "liberato dal Gulag", en: "let out of the Gulag" }, "gulag-date": { it: "data d'ingresso corretta", en: "arrest date corrected" },
  "sync-all": { it: "tutti i dati aggiornati", en: "all data refreshed" },
  "discord-refresh": { it: "ruoli aggiornati da Discord", en: "roles refreshed from Discord" },
  level: { it: "cambiato livello", en: "level changed" }, block: { it: "bloccato", en: "blocked" }, unblock: { it: "sbloccato", en: "unblocked" },
  "let-in": { it: "fatto entrare come guest", en: "let in as guest" }, note: { it: "nota cambiata", en: "note changed" }, "reject-ignore": { it: "respinto ignorato", en: "turned-away ignored" },
  "request-approved": { it: "richiesta confermata", en: "request confirmed" }, "request-denied": { it: "richiesta rifiutata", en: "request refused" }, "request-cancelled": { it: "richiesta annullata", en: "request cancelled" }, "request-failed": { it: "richiesta confermata, non riuscita", en: "request confirmed, failed" },
  "allies-save": { it: "gruppi alleati salvati", en: "allied groups saved" },
  "loc-set": { it: "posizione sulla mappa", en: "map position" }, "loc-ask": { it: "posizione chiesta", en: "position asked" }, "loc-cancel": { it: "richiesta posizione annullata", en: "position request cancelled" },
  "loc-remove": { it: "tolto dalla mappa", en: "removed from the map" }, "loc-ok": { it: "posizione confermata", en: "position confirmed" }, "loc-no": { it: "posizione rifiutata", en: "position refused" },
  "file-upload": { it: "file caricato", en: "file uploaded" }, "file-replace": { it: "file sostituito", en: "file replaced" }, "file-rename": { it: "file rinominato", en: "file renamed" },
  "file-delete": { it: "file eliminato", en: "file deleted" }, "file-mkdir": { it: "cartella creata", en: "folder created" }, "file-ftp-drive": { it: "file spostati dall'FTP a Drive", en: "files moved from the FTP to Drive" }, "file-request": { it: "cancellazione chiesta", en: "deletion asked" },
  "file-approve": { it: "cancellazione approvata", en: "deletion approved" }, "file-deny": { it: "cancellazione negata", en: "deletion denied" },
  "file-delete-approved": { it: "cancellazione approvata", en: "deletion approved" }, "file-delete-denied": { it: "cancellazione negata", en: "deletion denied" },
  "modules-edit": { it: "moduli cambiati", en: "modules changed" }, "modules-import": { it: "recupero moduli", en: "modules recovery" },
  attendance: { it: "presenze corrette", en: "attendance corrected" }, "pilot-edit": { it: "dati pilota corretti", en: "pilot data corrected" }, medals: { it: "medaglie", en: "medals" },
  "event-ignore": { it: "missione ignorata", en: "mission ignored" }, "event-unignore": { it: "missione ripresa", en: "mission restored" },
  "attendance-confirm": { it: "presenze confermate", en: "attendance confirmed" }, "attendance-undo": { it: "presenze annullate", en: "attendance undone" },
  "tacview-forget": { it: "nome Tacview dimenticato", en: "Tacview name forgotten" }, "pm-seen": { it: "novità segnate come viste", en: "news marked as seen" }, "rank-ok": { it: "data «Membro da» confermata", en: "“Member since” date confirmed" },
  "pm-backup": { it: "copia nel foglio di backup", en: "copy to the backup sheet" }, "pm-import": { it: "import dal foglio", en: "import from the sheet" },
  "pm-confirm": { it: "presenze confermate", en: "attendance confirmed" }, "pm-undo": { it: "presenze annullate", en: "attendance undone" }, "pm-edit": { it: "correzione", en: "correction" },
  "pm-auto": { it: "nastrini automatici", en: "automatic ribbons" }, "pm-name": { it: "nome Tacview", en: "Tacview name" },
  "debrief-edit": { it: "debrief corretto", en: "debrief corrected" }, "debrief-delete": { it: "debrief eliminato", en: "debrief deleted" }, "debrief-write": { it: "debrief scritto", en: "debrief written" },
  "debrief-nudge": { it: "sollecito debrief", en: "debrief reminder" }, "debrief-drive": { it: "risalvato su Drive", en: "saved again on Drive" },
  "post-mission": { it: "post missione", en: "after the mission" }, tacmap: { it: "nomi Tacview abbinati", en: "Tacview names matched" }, intel: { it: "Intel", en: "Intel" }, "intel-state": { it: "stato Intel", en: "Intel state" },
  "flight-edit": { it: "volo dinamico modificato", en: "dynamic flight changed" }, "tacview-delete": { it: "Tacview eliminato", en: "Tacview deleted" }, "tacview-mission-delete": { it: "missione importata eliminata", en: "imported mission deleted" }, "tacview-import": { it: "missione importata dal Tacview", en: "mission imported from Tacview" }, "stats-replace": { it: "statistiche ricaricate", en: "statistics reloaded" },
  "stats-hide": { it: "statistiche corrette", en: "statistics corrected" }, "stats-moment": { it: "momento corretto", en: "moment corrected" }, "lso-grade": { it: "voto LSO", en: "LSO grade" },
  "stats-clear": { it: "statistiche cancellate", en: "statistics cleared" },
  "dcs-load": { it: "stats DCS caricate", en: "DCS stats loaded" }, "dcs-replace": { it: "stats DCS ricaricate", en: "DCS stats reloaded" }, "dcs-remove": { it: "stats DCS tolte", en: "DCS stats removed" }, "dcs-decide": { it: "verifica stats DCS", en: "DCS stats check" }, param: { it: "parametro cambiato", en: "parameter changed" }, "param-undo": { it: "parametro rimesso", en: "parameter put back" },
  "data-delete-all": { it: "tutti i dati eliminati", en: "all data deleted" }, "data-delete-modules": { it: "moduli eliminati", en: "modules deleted" },
  "pub-trash": { it: "pubblicazione nel cestino", en: "publication binned" }, "pub-hidden": { it: "pubblicazione nascosta o mostrata", en: "publication hidden or shown" }, "pub-rename": { it: "pubblicazione rinominata", en: "publication renamed" }, "pub-move": { it: "pubblicazione spostata", en: "publication moved" }, "pub-rmdir": { it: "cartella eliminata", en: "folder deleted" }, "pub-classified": { it: "CLASSIFIED cambiato", en: "CLASSIFIED changed" },
  "media-upload": { it: "foto caricata", en: "picture uploaded" }, "media-delete": { it: "foto eliminata", en: "picture deleted" }, "media-edit": { it: "foto corretta", en: "picture corrected" }, "media-seen": { it: "foto vista", en: "picture checked" }, "media-replace": { it: "foto sostituita", en: "picture replaced" },
  "media-order": { it: "ordine foto in evidenza", en: "featured photos order" }, "media-caption": { it: "didascalia", en: "caption" },
  "discord-buttons": { it: "pulsanti Discord attivati", en: "Discord buttons turned on" }, "channel-add": { it: "canale aggiunto", en: "channel added" }, "channel-remove": { it: "canale tolto", en: "channel removed" },
  "channel-pubs": { it: "canale delle Pubblicazioni", en: "Publications channel" }, "notam-send": { it: "NOTAM mandato", en: "NOTAM sent" }, "notam-cancel": { it: "NOTAM annullato", en: "NOTAM withdrawn" }, "notam-edit": { it: "NOTAM modificato", en: "NOTAM corrected" },
  "channel-default": { it: "canale predefinito", en: "default channel" }, "channel-medals": { it: "canale del medagliere", en: "medals channel" },
  "dks-channels": { it: "canali DKS", en: "DKS channels" }, "dks-session": { it: "sessione DKS", en: "DKS session" }, "fault-report": { it: "guasto segnalato", en: "fault reported" },
  "logout-all": { it: "disconnessi tutti", en: "everyone signed out" },
  "event-edit": { it: "evento modificato", en: "event edited" }, "event-publish": { it: "evento pubblicato", en: "event published" }, "event-cancel": { it: "evento annullato", en: "event cancelled" },
  "event-restore": { it: "evento ripristinato", en: "event restored" }, "event-delete": { it: "evento eliminato", en: "event deleted" }, "campaign-close": { it: "campagna chiusa", en: "campaign closed" }, "event-repost": { it: "ripubblicato su Discord", en: "posted again on Discord" },
  "event-dks-unlink": { it: "scollegato da DKS", en: "unlinked from DKS" }, "event-test-on": { it: "segnato come prova", en: "marked as test" }, "event-test-off": { it: "non più di prova", en: "no longer a test" },
  "signup-move": { it: "iscritto spostato", en: "signup moved" }, "signup-remove": { it: "iscritto tolto", en: "signup removed" }, motto: { it: "frase cambiata", en: "motto changed" },
};

export const sectionLabel = (id: string, lang: string) => SECTION_LABEL[id]?.[lang === "en" ? "en" : "it"] ?? id;
export const actionLabel = (id: string, lang: string) => ACTION_LABEL[id]?.[lang === "en" ? "en" : "it"] ?? id.replace(/^(file|pm)-/, "");
