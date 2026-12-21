// Tables of the site database. Only types that exist in both PostgreSQL
// (Supabase) and MySQL 8 (Aruba): varchar, text, integer. Lists and objects are
// saved as JSON text, flags as 0/1, times as ISO strings, so the same code and
// the same backup work on either database (Tommy, 1/12/2026).

export interface PilotsTable {
  key: string;            // stable row key: Discord id when known, else the sheet name
  pos: number;            // row order in the sheet
  name: string;
  modex: string;
  since: string;          // YYYY-MM
  att_squadron: number;
  att_jatf: number;
  att_food: number;
  awards: string;         // JSON string[] (medal ids, precedence order)
  aircraft: string;       // JSON string[] ("Combat Ready")
  overlays: string;       // JSON string[]
  grounded: number;       // 0/1
  discord_id: string | null;
  city: string | null;
  motto: string | null;
  source: string;         // "sheet" now, "admin" once edited from the admin panel
  updated_at: string;
}

export interface ProfilesTable {
  discord_id: string;
  motto: string | null;
  top: string | null;     // JSON string[] or "auto"
  by_name: string | null;
  updated_at: string;
}

export interface ModuleChecksTable {
  discord_id: string;
  module: string;
  by_name: string | null;
  updated_at: string;
}

export interface PermissionsTable {
  discord_id: string;
  level: string | null;   // override of the Discord level; null = from Discord
  blocked: number;        // 0/1: no access to files and data
  note: string | null;
  by_name: string | null;
  updated_at: string;
}

export interface EventsTable {
  id: string;
  starts_at: string;
  title: string;
  data: string;           // JSON of the whole event (flights, briefing, links)
  created_by: string | null;
  updated_at: string;
}

export interface EventFilesTable {
  event_id: string;
  name: string;
  url: string;
  by_name: string | null;
  added_at: string;
}

export interface FileOwnersTable {
  path: string;
  owner_id: string;
  owner_name: string;
  at: string;
}

export interface FileRequestsTable {
  id: string;
  path: string;
  by_id: string;
  by_name: string;
  at: string;
  state: string;
  who_id: string | null;
  who_name: string | null;
  done_at: string | null;
}

export interface FileLogTable {
  id: string;
  at: string;
  who_id: string;
  who_name: string;
  act: string;
  path: string;
  to_path: string | null;
}

/** The last copy of each outside service (Discord, JATF, DKS, Drive...). */
export interface SnapshotsTable {
  source: string;
  data: string;           // JSON (or raw text, e.g. the sheet CSV)
  fetched_at: string;
}

export interface SyncRunsTable {
  id: string;
  source: string;
  started_at: string;
  finished_at: string;
  ok: number;             // 0/1
  rows: number;
  message: string | null;
}

export interface EventSignupsTable {
  event_id: string;
  discord_id: string;
  name: string;
  rsvp: string;           // "yes" | "maybe" | "no" | "" (no answer yet)
  reserve: number;        // 0/1
  flight: string | null;  // "b0", "b1"... the event's own flights, or an event_flights.fkey
  slot: number | null;    // 0 = lead
  aircraft: string | null;
  updated_at: string;
  coal: string | null;    // "blue" | "red" (PvP: chosen once, never changed)
}

/** Everything else hanging off an event (see migration 2026-12-06-03). */
export interface EventItemsTable {
  id: string;
  event_id: string;       // "-" for items not tied to one event (notification settings)
  kind: string;
  owner: string | null;   // Discord id of who wrote it
  ref: string | null;
  data: string;
  at: string;
}

/** Flights opened by members in dynamic-slot events. */
export interface EventFlightsTable {
  event_id: string;
  fkey: string;
  name: string;
  number: number;
  aircraft: string;
  task: string;
  size: number;
  by_id: string;
  at: string;
  coal: string | null;
  objective: string | null;
  pack?: string | null;    // package of an opened flight (2026-12-16)
  task2?: string | null;   // secondary task of an opened flight (2026-12-21)
}

/** Captions of the site's pictures (public/photos, public/livree), by path. */
export interface MediaCaptionsTable {
  file_id: string;        // e.g. "/photos/F-16C/tramonto.png"
  caption: string | null;
  featured: number;       // 0 = not featured; 1, 2, 3… = place among the featured ones (shown first, then the rest)
  by_name: string | null;
  updated_at: string;
}

/** Pictures uploaded from the site, kept on the 527's Google Drive (8/12/2026). */
export interface MediaUploadsTable {
  id: string;
  drive_id: string;
  kind: "photo" | "livery";
  module: string;
  livery: string | null;
  map: string | null;
  event_id: string | null;
  event_title: string | null;
  shot_on: string | null;
  author_id: string | null;
  author_name: string | null;
  source: "admin" | "debrief";
  by_id: string;
  by_name: string;
  width: number | null;
  height: number | null;
  bytes: number | null;
  seen_by: string | null;
  seen_at: string | null;
  created_at: string;
}

/** Squadron members who lost every squadron role on Discord (Gestione dati). */
export interface MemberDeparturesTable {
  discord_id: string;
  name: string;
  level: string;          // the last squadron level they had
  left_at: string;
}

/** Changes of level or block waiting for a confirmation: by mail to the 527
 *  address (officers) or by another officer in Oberkommando (warrants). */
export interface RoleRequestsTable {
  id: string;
  target_id: string;
  target_name: string;
  from_level: string | null;  // level before and after, for the message
  to_level: string | null;
  level: string | null;       // what gets saved in permissions once confirmed
  blocked: number;            // 0/1
  note: string | null;
  via: string;                // "mail" | "discord"
  token_hash: string | null;  // sha256 of the link in the mail
  by_id: string;
  by_name: string;
  at: string;
  state: string;              // "pending" | "approved" | "denied" | "expired"
  who_name: string | null;
  done_at: string | null;
}

/** Last name seen on Discord for every member with a role (kept after they leave). */
export interface MemberNamesTable {
  discord_id: string;
  name: string;
  seen_at: string;
}

/** The picture of an event made on the site (Tommy, 17/12/2026): apart from the event, so the
 *  lists of events don't carry it (Supabase egress). The event's draft keeps "stored" in its place. */
export interface EventImagesTable {
  event_id: string;
  data: string;           // data: URL (base64)
  updated_at: string;
}

/** The elements of an event's Intel map, out of the events table (Supabase egress, 21/12/2026). */
export interface EventMapsTable {
  event_id: string;
  draft: string | null;   // JSON: the wizard draft's map.els
  op: string | null;      // JSON: the published event's op.map.els
  updated_at: string;
}

/** When each signed-in member last opened the site (Pannello admin > Membri, 7/12/2026). */
export interface LastSeenTable {
  discord_id: string;
  at: string;
}

export interface SettingsTable {
  key: string;
  value: string;          // JSON; secrets encrypted (lib/db/settings.ts)
  by_name: string | null;
  updated_at: string;
}

export interface Database {
  settings: SettingsTable;
  pilots: PilotsTable;
  profiles: ProfilesTable;
  module_checks: ModuleChecksTable;
  permissions: PermissionsTable;
  events: EventsTable;
  event_files: EventFilesTable;
  file_owners: FileOwnersTable;
  file_requests: FileRequestsTable;
  file_log: FileLogTable;
  snapshots: SnapshotsTable;
  sync_runs: SyncRunsTable;
  event_signups: EventSignupsTable;
  event_flights: EventFlightsTable;
  media_captions: MediaCaptionsTable;
  media_uploads: MediaUploadsTable;
  member_departures: MemberDeparturesTable;
  role_requests: RoleRequestsTable;
  member_names: MemberNamesTable;
  event_items: EventItemsTable;
  att_log: AttLogTable;
  pm_log: PmLogTable;
  tacview_names: TacviewNamesTable;
  last_seen: LastSeenTable;
  event_images: EventImagesTable;
  event_maps: EventMapsTable;
  visit_days: VisitDaysTable;
  login_rejects: LoginRejectsTable;
  admin_log: AdminLogTable;
  admin_requests: AdminRequestsTable;
  pubs: PubsTable;
  pub_sections: PubSectionsTable;
  pub_images: PubImagesTable;
  pub_reads: PubReadsTable;
  pub_parts: PubPartsTable;
}

// Registro (8/12/2026): append only, see lib/audit.ts.
export interface AdminLogTable {
  id: string;
  at: string;
  by_id: string | null;     // null: the site itself
  by_name: string;
  by_level: string | null;
  section: string;          // a section of the admin panel, or the page where it happened
  action: string;           // see lib/audit-labels.ts
  target: string | null;
  target_id: string | null;
  before_v: string | null;
  after_v: string | null;
  details: string | null;
  ref: string | null;       // req:<id> (admin_requests) | role:<id> (role_requests)
  outcome: string;          // done | pending | approved | denied
}
export interface AdminRequestsTable {
  id: string;
  kind: string;             // modules-import | presenze-ignore | presenze-medals
  section: string;
  summary: string;
  target: string | null;
  target_id: string | null;
  payload: string;          // JSON, what the confirmation runs
  by_id: string;
  by_name: string;
  by_level: string;
  at: string;
  state: string;            // pending | approved | denied | failed
  who_id: string | null;
  who_name: string | null;
  done_at: string | null;
  result: string | null;
}

// Pubblicazioni (8/12/2026): lib/db/pubs.ts.
export interface PubsTable {
  key: string;
  drive_id: string;
  kind: string;           // book | file | dir
  receipts: number;       // 0/1: who read it is recorded (books)
  cadets: number;         // 0/1: cadets see it too
  data: string;           // JSON (books: title, code, revisions, file name)
  by_name: string | null;
  updated_at: string;
}
export interface PubSectionsTable { pub_key: string; pos: number; sid: string; depth: number; parent: string | null; title: string; html: string; hash: string }
export interface PubImagesTable { pub_key: string; n: number; mime: string; data: string }
export interface PubReadsTable { pub_key: string; sid: string; discord_id: string; hash: string; at: string }
export interface PubPartsTable { upload: string; n: number; by_id: string; data: string; at: string }

// Membri e accessi (8/12/2026).
export interface VisitDaysTable {
  discord_id: string;
  day: string;            // YYYY-MM-DD (UTC)
}
export interface LoginRejectsTable {
  discord_id: string;
  name: string;
  in_server: number;      // 1: in our Discord with no role · 0: not in our Discord
  tries: number;
  first_at: string;
  last_at: string;
  dismissed: number;      // 1: "Ignora" (a new try shows it again)
}

// Presenze e medaglie with the database as the reference (7/12/2026).
export interface AttLogTable {
  id: string;
  pilot_key: string;      // pilots.key
  col: string;            // squadron | jatf | food
  delta: number;          // +1 from a mission, ±n by hand, the whole count for the import
  event_id: string | null;
  note: string | null;
  by_name: string | null;
  at: string;
}
export interface PmLogTable {
  id: string;
  at: string;
  who: string;            // name of who did it, "Sito (automatico)" for the computed ribbons
  kind: string;           // import | confirm | undo | edit | auto | name
  event_id: string | null;
  text: string;
  det: string;            // JSON string[]: every change, shown when the row is opened
  news: string | null;    // JSON {key,name,id,why}[]: new ribbons for the yellow box
  seen: number;           // 0/1: the yellow box was closed
}
export interface TacviewNamesTable {
  name: string;           // the name as it appears in the Tacview
  discord_id: string | null;
  ignored: number;        // 0/1: an AI, never shown again
  uses: number;
  last_event: string | null;
  by_name: string | null;
  updated_at: string;
}

export const TABLES = ["pilots", "profiles", "module_checks", "permissions", "events", "event_files", "file_owners", "file_requests", "file_log", "snapshots", "sync_runs", "event_signups", "event_flights", "media_captions", "media_uploads", "member_departures", "role_requests", "member_names", "event_items", "att_log", "pm_log", "tacview_names", "last_seen", "visit_days", "login_rejects", "settings", "pubs", "pub_sections", "pub_reads", "admin_log", "admin_requests", "event_images", "event_maps"] as const;
export type TableName = (typeof TABLES)[number];
