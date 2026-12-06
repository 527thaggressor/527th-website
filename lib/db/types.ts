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
}

/** Captions of the site's pictures (public/liveries, public/livree), by path. */
export interface MediaCaptionsTable {
  file_id: string;        // e.g. "/liveries/F-16C/tramonto.png"
  caption: string | null;
  featured: number;       // 0/1: shown first on the Media page
  by_name: string | null;
  updated_at: string;
}

export interface SettingsTable {
  key: string;
  value: string;          // JSON; secrets encrypted (lib/db/settings.ts)
  by_name: string | null;
  updated_at: string;
}

export interface Database {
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
  settings: SettingsTable;
}

export const TABLES = ["pilots", "profiles", "module_checks", "permissions", "events", "event_files", "file_owners", "file_requests", "file_log", "snapshots", "sync_runs", "event_signups", "event_flights", "media_captions", "settings"] as const;
export type TableName = (typeof TABLES)[number];
