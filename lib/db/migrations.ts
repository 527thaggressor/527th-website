// Schema changes, in order. Written with Kysely's schema builder and only the
// column types PostgreSQL and MySQL share, so they run unchanged on both.
// Add a new entry for every change; never edit one that has already run.
import { sql, type Kysely } from "kysely";
import { Migrator, type Migration } from "kysely/migration";
import { db } from "./index.ts";

const T = "varchar(32)";   // ISO time
const ID = "varchar(64)";

export const MIGRATIONS: Record<string, Migration> = {
  "2026-12-01-01-base": {
    async up(k: Kysely<any>) {
      await k.schema.createTable("pilots")
        .addColumn("key", ID, (c) => c.primaryKey())
        .addColumn("pos", "integer", (c) => c.notNull())
        .addColumn("name", "varchar(100)", (c) => c.notNull())
        .addColumn("modex", "varchar(16)", (c) => c.notNull())
        .addColumn("since", "varchar(16)", (c) => c.notNull())
        .addColumn("att_squadron", "integer", (c) => c.notNull())
        .addColumn("att_jatf", "integer", (c) => c.notNull())
        .addColumn("att_food", "integer", (c) => c.notNull())
        .addColumn("awards", "text", (c) => c.notNull())
        .addColumn("aircraft", "text", (c) => c.notNull())
        .addColumn("overlays", "text", (c) => c.notNull())
        .addColumn("grounded", "integer", (c) => c.notNull())
        .addColumn("discord_id", ID)
        .addColumn("city", "varchar(120)")
        .addColumn("motto", "varchar(200)")
        .addColumn("source", "varchar(16)", (c) => c.notNull())
        .addColumn("updated_at", T, (c) => c.notNull())
        .execute();

      await k.schema.createTable("profiles")
        .addColumn("discord_id", ID, (c) => c.primaryKey())
        .addColumn("motto", "varchar(200)")
        .addColumn("top", "text")
        .addColumn("by_name", "varchar(100)")
        .addColumn("updated_at", T, (c) => c.notNull())
        .execute();

      await k.schema.createTable("module_checks")
        .addColumn("discord_id", ID, (c) => c.notNull())
        .addColumn("module", "varchar(100)", (c) => c.notNull())
        .addColumn("by_name", "varchar(100)")
        .addColumn("updated_at", T, (c) => c.notNull())
        .addPrimaryKeyConstraint("module_checks_pk", ["discord_id", "module"])
        .execute();

      await k.schema.createTable("permissions")
        .addColumn("discord_id", ID, (c) => c.primaryKey())
        .addColumn("level", "varchar(16)")
        .addColumn("blocked", "integer", (c) => c.notNull())
        .addColumn("note", "varchar(200)")
        .addColumn("by_name", "varchar(100)")
        .addColumn("updated_at", T, (c) => c.notNull())
        .execute();

      await k.schema.createTable("events")
        .addColumn("id", ID, (c) => c.primaryKey())
        .addColumn("starts_at", T, (c) => c.notNull())
        .addColumn("title", "varchar(200)", (c) => c.notNull())
        .addColumn("data", "text", (c) => c.notNull())
        .addColumn("created_by", "varchar(100)")
        .addColumn("updated_at", T, (c) => c.notNull())
        .execute();
      await k.schema.createIndex("events_starts_at").on("events").column("starts_at").execute();

      await k.schema.createTable("event_files")
        .addColumn("event_id", ID, (c) => c.notNull())
        .addColumn("name", "varchar(255)", (c) => c.notNull())
        .addColumn("url", "varchar(1000)", (c) => c.notNull())
        .addColumn("by_name", "varchar(100)")
        .addColumn("added_at", T, (c) => c.notNull())
        .addPrimaryKeyConstraint("event_files_pk", ["event_id", "name"])
        .execute();

      await k.schema.createTable("file_owners")
        .addColumn("path", "varchar(512)", (c) => c.primaryKey())
        .addColumn("owner_id", ID, (c) => c.notNull())
        .addColumn("owner_name", "varchar(100)", (c) => c.notNull())
        .addColumn("at", T, (c) => c.notNull())
        .execute();

      await k.schema.createTable("file_requests")
        .addColumn("id", ID, (c) => c.primaryKey())
        .addColumn("path", "varchar(512)", (c) => c.notNull())
        .addColumn("by_id", ID, (c) => c.notNull())
        .addColumn("by_name", "varchar(100)", (c) => c.notNull())
        .addColumn("at", T, (c) => c.notNull())
        .addColumn("state", "varchar(16)", (c) => c.notNull())
        .addColumn("who_id", ID)
        .addColumn("who_name", "varchar(100)")
        .addColumn("done_at", T)
        .execute();

      await k.schema.createTable("file_log")
        .addColumn("id", ID, (c) => c.primaryKey())
        .addColumn("at", T, (c) => c.notNull())
        .addColumn("who_id", ID, (c) => c.notNull())
        .addColumn("who_name", "varchar(100)", (c) => c.notNull())
        .addColumn("act", "varchar(16)", (c) => c.notNull())
        .addColumn("path", "varchar(512)", (c) => c.notNull())
        .addColumn("to_path", "varchar(512)")
        .execute();
      await k.schema.createIndex("file_log_at").on("file_log").column("at").execute();

      await k.schema.createTable("snapshots")
        .addColumn("source", ID, (c) => c.primaryKey())
        .addColumn("data", "text", (c) => c.notNull())
        .addColumn("fetched_at", T, (c) => c.notNull())
        .execute();

      await k.schema.createTable("sync_runs")
        .addColumn("id", ID, (c) => c.primaryKey())
        .addColumn("source", ID, (c) => c.notNull())
        .addColumn("started_at", T, (c) => c.notNull())
        .addColumn("finished_at", T, (c) => c.notNull())
        .addColumn("ok", "integer", (c) => c.notNull())
        .addColumn("rows", "integer", (c) => c.notNull())
        .addColumn("message", "varchar(500)")
        .execute();
      await k.schema.createIndex("sync_runs_started").on("sync_runs").column("started_at").execute();
    },
    async down(k: Kysely<any>) {
      for (const t of ["sync_runs", "snapshots", "file_log", "file_requests", "file_owners", "event_files", "events", "permissions", "module_checks", "profiles", "pilots"]) await k.schema.dropTable(t).ifExists().execute();
    },
  },
  // Sign-ups and flights made on the site, photo captions from the admin panel (2/12/2026).
  "2026-12-02-01-signups-media": {
    async up(k: Kysely<any>) {
      await k.schema.createTable("event_signups")
        .addColumn("event_id", ID, (c) => c.notNull())
        .addColumn("discord_id", ID, (c) => c.notNull())
        .addColumn("name", "varchar(100)", (c) => c.notNull())
        .addColumn("rsvp", "varchar(8)", (c) => c.notNull())
        .addColumn("reserve", "integer", (c) => c.notNull())
        .addColumn("flight", ID)
        .addColumn("slot", "integer")
        .addColumn("aircraft", "varchar(40)")
        .addColumn("updated_at", T, (c) => c.notNull())
        .addPrimaryKeyConstraint("event_signups_pk", ["event_id", "discord_id"])
        .execute();
      // One pilot per slot: two members taking the same slot at once, the second gets an error.
      await k.schema.createIndex("event_signups_slot").on("event_signups").columns(["event_id", "flight", "slot"]).unique().execute();

      await k.schema.createTable("event_flights")
        .addColumn("event_id", ID, (c) => c.notNull())
        .addColumn("fkey", ID, (c) => c.notNull())
        .addColumn("name", "varchar(40)", (c) => c.notNull())
        .addColumn("number", "integer", (c) => c.notNull())
        .addColumn("aircraft", "varchar(40)", (c) => c.notNull())
        .addColumn("task", "varchar(40)", (c) => c.notNull())
        .addColumn("size", "integer", (c) => c.notNull())
        .addColumn("by_id", ID, (c) => c.notNull())
        .addColumn("at", T, (c) => c.notNull())
        .addPrimaryKeyConstraint("event_flights_pk", ["event_id", "fkey"])
        .execute();

      await k.schema.createTable("media_captions")
        .addColumn("file_id", "varchar(255)", (c) => c.primaryKey())   // the picture's path under public/
        .addColumn("caption", "varchar(300)")
        .addColumn("featured", "integer", (c) => c.notNull())
        .addColumn("by_name", "varchar(100)")
        .addColumn("updated_at", T, (c) => c.notNull())
        .execute();
    },
    async down(k: Kysely<any>) {
      for (const t of ["media_captions", "event_flights", "event_signups"]) await k.schema.dropTable(t).ifExists().execute();
    },
  },
  // Members who left the squadron (for Gestione dati) and role changes waiting
  // for a confirmation by mail or by another officer (Tommy, 6/12/2026).
  "2026-12-06-01-departures-role-requests": {
    async up(k: Kysely<any>) {
      await k.schema.createTable("member_departures")
        .addColumn("discord_id", ID, (c) => c.primaryKey())
        .addColumn("name", "varchar(100)", (c) => c.notNull())
        .addColumn("level", "varchar(16)", (c) => c.notNull())
        .addColumn("left_at", T, (c) => c.notNull())
        .execute();
      await k.schema.createTable("role_requests")
        .addColumn("id", ID, (c) => c.primaryKey())
        .addColumn("target_id", ID, (c) => c.notNull())
        .addColumn("target_name", "varchar(100)", (c) => c.notNull())
        .addColumn("from_level", "varchar(16)")
        .addColumn("to_level", "varchar(16)")
        .addColumn("level", "varchar(16)")
        .addColumn("blocked", "integer", (c) => c.notNull())
        .addColumn("note", "varchar(200)")
        .addColumn("via", "varchar(8)", (c) => c.notNull())
        .addColumn("token_hash", "varchar(64)")
        .addColumn("by_id", ID, (c) => c.notNull())
        .addColumn("by_name", "varchar(100)", (c) => c.notNull())
        .addColumn("at", T, (c) => c.notNull())
        .addColumn("state", "varchar(10)", (c) => c.notNull())
        .addColumn("who_name", "varchar(100)")
        .addColumn("done_at", T)
        .execute();
    },
    async down(k: Kysely<any>) {
      for (const t of ["role_requests", "member_departures"]) await k.schema.dropTable(t).ifExists().execute();
    },
  },
  // The last name each member had on Discord, so former members keep it (Tommy, 6/12/2026).
  "2026-12-06-02-member-names": {
    async up(k: Kysely<any>) {
      await k.schema.createTable("member_names")
        .addColumn("discord_id", ID, (c) => c.primaryKey())
        .addColumn("name", "varchar(100)", (c) => c.notNull())
        .addColumn("seen_at", T, (c) => c.notNull())
        .execute();
    },
    async down(k: Kysely<any>) {
      await k.schema.dropTable("member_names").ifExists().execute();
    },
  },
  // Operazioni v2 (6/12/2026): the coalition of each sign-up, and one table for
  // everything else that hangs off an event: reserves, debriefs, Bravo Zulu,
  // Intel, meeting proposals, polls, ideas and votes, the Tacview name matches,
  // notification settings. `data` is JSON; `ref` is the flight, poll or idea it belongs to.
  "2026-12-06-03-event-items": {
    async up(k: Kysely<any>) {
      await k.schema.alterTable("event_signups").addColumn("coal", "varchar(8)").execute();
      await k.schema.alterTable("event_flights").addColumn("coal", "varchar(8)").execute();
      await k.schema.alterTable("event_flights").addColumn("objective", "varchar(200)").execute();
      await k.schema.createTable("event_items")
        .addColumn("id", ID, (c) => c.primaryKey())
        .addColumn("event_id", ID, (c) => c.notNull())
        .addColumn("kind", "varchar(16)", (c) => c.notNull())
        .addColumn("owner", ID)
        .addColumn("ref", ID)
        .addColumn("data", "text", (c) => c.notNull())
        .addColumn("at", T, (c) => c.notNull())
        .execute();
      await k.schema.createIndex("event_items_ek").on("event_items").columns(["event_id", "kind"]).execute();
      await k.schema.createIndex("event_items_owner").on("event_items").columns(["owner", "kind"]).execute();
    },
    async down(k: Kysely<any>) {
      await k.schema.dropTable("event_items").ifExists().execute();
      await k.schema.alterTable("event_signups").dropColumn("coal").execute();
      await k.schema.alterTable("event_flights").dropColumn("coal").execute();
      await k.schema.alterTable("event_flights").dropColumn("objective").execute();
    },
  },
  // Presenze e medaglie (Tommy, 7/12/2026): the database becomes the reference.
  // att_log: every +1 and every change of a counter, with the mission it comes from;
  // pm_log: the register of the admin section; tacview_names: the names used in the
  // Tacview by each member, and the AI ones to hide.
  "2026-12-07-01-presenze": {
    async up(k: Kysely<any>) {
      await k.schema.createTable("att_log")
        .addColumn("id", ID, (c) => c.primaryKey())
        .addColumn("pilot_key", ID, (c) => c.notNull())
        .addColumn("col", "varchar(16)", (c) => c.notNull())
        .addColumn("delta", "integer", (c) => c.notNull())
        .addColumn("event_id", ID)
        .addColumn("note", "varchar(300)")
        .addColumn("by_name", "varchar(100)")
        .addColumn("at", T, (c) => c.notNull())
        .execute();
      await k.schema.createIndex("att_log_pilot").on("att_log").column("pilot_key").execute();
      await k.schema.createIndex("att_log_event").on("att_log").column("event_id").execute();
      await k.schema.createTable("pm_log")
        .addColumn("id", ID, (c) => c.primaryKey())
        .addColumn("at", T, (c) => c.notNull())
        .addColumn("who", "varchar(100)", (c) => c.notNull())
        .addColumn("kind", "varchar(16)", (c) => c.notNull())
        .addColumn("event_id", ID)
        .addColumn("text", "varchar(400)", (c) => c.notNull())
        .addColumn("det", "text", (c) => c.notNull())
        .addColumn("news", "text")
        .addColumn("seen", "integer", (c) => c.notNull())
        .execute();
      await k.schema.createTable("tacview_names")
        .addColumn("name", "varchar(100)", (c) => c.primaryKey())
        .addColumn("discord_id", ID)
        .addColumn("ignored", "integer", (c) => c.notNull())
        .addColumn("uses", "integer", (c) => c.notNull())
        .addColumn("last_event", "varchar(200)")
        .addColumn("by_name", "varchar(100)")
        .addColumn("updated_at", T, (c) => c.notNull())
        .execute();
    },
    async down(k: Kysely<any>) {
      for (const t of ["att_log", "pm_log", "tacview_names"]) await k.schema.dropTable(t).ifExists().execute();
    },
  },
  "2026-12-07-02-last-seen": {
    async up(k: Kysely<any>) {
      await k.schema.createTable("last_seen")
        .addColumn("discord_id", ID, (c) => c.primaryKey())
        .addColumn("at", T, (c) => c.notNull())
        .execute();
    },
    async down(k: Kysely<any>) {
      await k.schema.dropTable("last_seen").ifExists().execute();
    },
  },
  // Tommy, 7/12/2026: no GROUNDED pilots in the database (they were Hell, Sisco25 and
  // Nemesis), and the rows of the sheet that are not people (LAST UPDATE, dates…) go.
  "2026-12-07-03-no-grounded": {
    async up(k: Kysely<any>) {
      const rows: { key: string; name: string; grounded: number | string }[] = await k.selectFrom("pilots").select(["key", "name", "grounded"]).execute();
      const junk = rows.filter((r) => Number(r.grounded) === 1 || /update/i.test(r.name) || /^[\d\s\/.:-]+$/.test(r.name) || !/[a-z]/i.test(r.name));
      if (!junk.length) return;
      const keys = junk.map((r) => r.key);
      await k.deleteFrom("att_log").where("pilot_key", "in", keys).execute();
      await k.deleteFrom("pilots").where("key", "in", keys).execute();
      await k.insertInto("pm_log").values({ id: `m${Date.now().toString(36)}`, at: new Date().toISOString(), who: "sito", kind: "edit", event_id: null,
        text: `tolti ${junk.length} righe GROUNDED o che non sono piloti`, det: JSON.stringify(junk.map((r) => r.name)), news: null, seen: 1 }).execute();
    },
    async down() { /* the rows are gone: a new import brings back what the sheet has */ },
  },
  // Membri e accessi (Tommy, 8/12/2026): the days each person opened the site (first
  // visit and "giorni sul sito"), and who tried to sign in without a role.
  "2026-12-08-01-site-access": {
    async up(k: Kysely<any>) {
      await k.schema.createTable("visit_days")
        .addColumn("discord_id", ID, (c) => c.notNull())
        .addColumn("day", "varchar(10)", (c) => c.notNull())
        .addPrimaryKeyConstraint("visit_days_pk", ["discord_id", "day"])
        .execute();
      // What last_seen already knows: one day each, the first time is unknown before today.
      const seen = (await k.selectFrom("last_seen").selectAll().execute()) as { discord_id: string; at: string }[];
      if (seen.length) await k.insertInto("visit_days").values(seen.map((r) => ({ discord_id: r.discord_id, day: r.at.slice(0, 10) }))).execute();
      await k.schema.createTable("login_rejects")
        .addColumn("discord_id", ID, (c) => c.primaryKey())
        .addColumn("name", "varchar(100)", (c) => c.notNull())
        .addColumn("in_server", "integer", (c) => c.notNull())
        .addColumn("tries", "integer", (c) => c.notNull())
        .addColumn("first_at", T, (c) => c.notNull())
        .addColumn("last_at", T, (c) => c.notNull())
        .addColumn("dismissed", "integer", (c) => c.notNull())
        .execute();
    },
    async down(k: Kysely<any>) {
      await k.schema.dropTable("login_rejects").ifExists().execute();
      await k.schema.dropTable("visit_days").ifExists().execute();
      },
    },
  // Pictures uploaded from the site (Tommy, 8/12/2026): from Pannello admin > Foto e livree, and
  // the members' screenshots from the debrief. The file sits on the 527's Google Drive
  // (Hangar/Media/<module>/), written through the Apps Script; caption and "featured" stay
  // in media_captions, keyed by the picture's address (/api/media/<id>).
  "2026-12-08-20-media-uploads": {
    async up(k: Kysely<any>) {
      await k.schema.createTable("media_uploads")
        .addColumn("id", "varchar(32)", (c) => c.primaryKey())
        .addColumn("drive_id", "varchar(100)", (c) => c.notNull())
        .addColumn("kind", "varchar(8)", (c) => c.notNull())          // photo | livery
        .addColumn("module", "varchar(60)", (c) => c.notNull())
        .addColumn("livery", "varchar(100)")                             // livery name (kind livery)
        .addColumn("map", "varchar(60)")
        .addColumn("event_id", "varchar(64)")
        .addColumn("event_title", "varchar(200)")
        .addColumn("shot_on", "varchar(10)")                             // YYYY-MM-DD: the mission's day, or the upload's
        .addColumn("author_id", ID)
        .addColumn("author_name", "varchar(100)")
        .addColumn("source", "varchar(8)", (c) => c.notNull())         // admin | debrief
        .addColumn("by_id", ID, (c) => c.notNull())
        .addColumn("by_name", "varchar(100)", (c) => c.notNull())
        .addColumn("width", "integer")
        .addColumn("height", "integer")
        .addColumn("bytes", "integer")
        .addColumn("seen_by", "varchar(100)")                           // members' uploads: the admin who looked at it
        .addColumn("seen_at", T)
        .addColumn("created_at", T, (c) => c.notNull())
        .execute();
      await k.schema.createIndex("media_uploads_event").on("media_uploads").column("event_id").execute();
    },
    async down(k: Kysely<any>) {
      await k.schema.dropTable("media_uploads").ifExists().execute();
    },
  },
  "2026-12-08-21-settings": {
    // Site settings kept in the database (e.g. the DKS session, encrypted), editable from the admin panel.
    async up(k: Kysely<any>) {
      await k.schema.createTable("settings").ifNotExists()
        .addColumn("key", ID, (c) => c.primaryKey())
        .addColumn("value", "text", (c) => c.notNull())
        .addColumn("by_name", "varchar(100)")
        .addColumn("updated_at", T, (c) => c.notNull())
        .execute();
    },
    async down(k: Kysely<any>) {
      await k.schema.dropTable("settings").ifExists().execute();
    },
  },
  // Pubblicazioni (Tommy 8/12/2026): manuals and documents in Hangar › Pubblicazioni on Drive.
  // pubs: one row per published file (drive id) with its switches; Word manuals ("book") also
  // carry title, revisions and their pages in pub_sections, pictures in pub_images. pub_reads:
  // who read which page, and which text (hash): a page changed by a new revision is unread again.
  // pub_parts: the pieces of a file being uploaded (the host takes 4.5 MB per request).
  "2026-12-08-22-pubs": {
    async up(k: Kysely<any>) {
      await k.schema.createTable("pubs")
        .addColumn("key", ID, (c) => c.primaryKey())
        .addColumn("drive_id", "varchar(100)", (c) => c.notNull())
        .addColumn("kind", "varchar(8)", (c) => c.notNull())          // book | file | dir
        .addColumn("receipts", "integer", (c) => c.notNull().defaultTo(0))
        .addColumn("cadets", "integer", (c) => c.notNull().defaultTo(0))
        .addColumn("data", "text", (c) => c.notNull())
        .addColumn("by_name", "varchar(100)")
        .addColumn("updated_at", T, (c) => c.notNull())
        .execute();
      await k.schema.createIndex("pubs_drive").on("pubs").column("drive_id").execute();
      await k.schema.createTable("pub_sections")
        .addColumn("pub_key", ID, (c) => c.notNull())
        .addColumn("pos", "integer", (c) => c.notNull())
        .addColumn("sid", "varchar(80)", (c) => c.notNull())
        .addColumn("depth", "integer", (c) => c.notNull())
        .addColumn("parent", "varchar(80)")
        .addColumn("title", "varchar(300)", (c) => c.notNull())
        .addColumn("html", "text", (c) => c.notNull())
        .addColumn("hash", "varchar(16)", (c) => c.notNull())
        .addPrimaryKeyConstraint("pub_sections_pk", ["pub_key", "sid"])
        .execute();
      await k.schema.createTable("pub_images")
        .addColumn("pub_key", ID, (c) => c.notNull())
        .addColumn("n", "integer", (c) => c.notNull())
        .addColumn("mime", "varchar(40)", (c) => c.notNull())
        .addColumn("data", "text", (c) => c.notNull())
        .addPrimaryKeyConstraint("pub_images_pk", ["pub_key", "n"])
        .execute();
      await k.schema.createTable("pub_reads")
        .addColumn("pub_key", ID, (c) => c.notNull())
        .addColumn("sid", "varchar(80)", (c) => c.notNull())
        .addColumn("discord_id", ID, (c) => c.notNull())
        .addColumn("hash", "varchar(16)", (c) => c.notNull())
        .addColumn("at", T, (c) => c.notNull())
        .addPrimaryKeyConstraint("pub_reads_pk", ["pub_key", "sid", "discord_id"])
        .execute();
      await k.schema.createTable("pub_parts")
        .addColumn("upload", ID, (c) => c.notNull())
        .addColumn("n", "integer", (c) => c.notNull())
        .addColumn("by_id", ID, (c) => c.notNull())
        .addColumn("data", "text", (c) => c.notNull())
        .addColumn("at", T, (c) => c.notNull())
        .addPrimaryKeyConstraint("pub_parts_pk", ["upload", "n"])
        .execute();
    },
    async down(k: Kysely<any>) {
      for (const t of ["pubs", "pub_sections", "pub_images", "pub_reads", "pub_parts"]) await k.schema.dropTable(t).ifExists().execute();
    },
  },
  // Registro (Tommy, 8/12/2026): every change made with admin powers, written by the site
  // alone and never changed or deleted, not even by the officers. On PostgreSQL a trigger
  // refuses UPDATE and DELETE on the table. admin_requests: the actions a warrant (or, for
  // the modules' recovery, anyone) asks and an officer confirms.
  "2026-12-08-23-admin-log": {
    async up(k: Kysely<any>) {
      await k.schema.createTable("admin_log")
        .addColumn("id", "varchar(32)", (c) => c.primaryKey())
        .addColumn("at", T, (c) => c.notNull())
        .addColumn("by_id", ID)                                          // null: the site itself
        .addColumn("by_name", "varchar(100)", (c) => c.notNull())
        .addColumn("by_level", "varchar(16)")
        .addColumn("section", "varchar(32)", (c) => c.notNull())
        .addColumn("action", "varchar(40)", (c) => c.notNull())
        .addColumn("target", "varchar(200)")
        .addColumn("target_id", ID)
        .addColumn("before_v", "varchar(400)")
        .addColumn("after_v", "varchar(400)")
        .addColumn("details", "varchar(600)")
        .addColumn("ref", ID)                                            // a request: req:<id> | role:<id>
        .addColumn("outcome", "varchar(12)", (c) => c.notNull())         // done | pending | approved | denied
        .execute();
      await k.schema.createIndex("admin_log_at").on("admin_log").column("at").execute();
      await k.schema.createTable("admin_requests")
        .addColumn("id", "varchar(32)", (c) => c.primaryKey())
        .addColumn("kind", "varchar(32)", (c) => c.notNull())
        .addColumn("section", "varchar(32)", (c) => c.notNull())
        .addColumn("summary", "varchar(400)", (c) => c.notNull())
        .addColumn("target", "varchar(200)")
        .addColumn("target_id", ID)
        .addColumn("payload", "text", (c) => c.notNull())
        .addColumn("by_id", ID, (c) => c.notNull())
        .addColumn("by_name", "varchar(100)", (c) => c.notNull())
        .addColumn("by_level", "varchar(16)", (c) => c.notNull())
        .addColumn("at", T, (c) => c.notNull())
        .addColumn("state", "varchar(12)", (c) => c.notNull())           // pending | approved | denied | failed
        .addColumn("who_id", ID)
        .addColumn("who_name", "varchar(100)")
        .addColumn("done_at", T)
        .addColumn("result", "varchar(400)")
        .execute();
      // The registers kept so far, copied once so the Registro starts with their history.
      const lv = (v: unknown) => (v ? String(v) : null);
      const rows: Record<string, unknown>[] = [];
      for (const r of await k.selectFrom("role_requests").selectAll().execute()) {
        const out = r.state === "applied" ? "done" : r.state === "approved" ? "approved" : r.state === "pending" ? "pending" : "denied";
        rows.push({ id: `rr${String(r.id).slice(0, 28)}`, at: r.at, by_id: r.by_id, by_name: r.by_name, by_level: null, section: "permessi",
          action: r.from_level !== r.to_level ? "level" : Number(r.blocked) === 1 ? "block" : "unblock", target: r.target_name, target_id: r.target_id,
          before_v: lv(r.from_level), after_v: r.from_level !== r.to_level ? lv(r.to_level) : Number(r.blocked) === 1 ? "bloccato" : "attivo",
          details: r.who_name && r.who_name !== r.by_name ? `confermato da ${r.who_name}` : null, ref: r.via === "direct" ? null : `role:${r.id}`, outcome: out });
      }
      for (const r of await k.selectFrom("file_log").selectAll().execute())
        rows.push({ id: `fl${String(r.id).slice(0, 28)}`, at: r.at, by_id: r.who_id, by_name: r.who_name, by_level: null, section: "file", action: `file-${r.act}`,
          target: String(r.path).slice(0, 200), target_id: null, before_v: null, after_v: r.to_path ? String(r.to_path).slice(0, 400) : null, details: null, ref: null, outcome: "done" });
      for (const r of await k.selectFrom("pm_log").selectAll().execute())
        rows.push({ id: `pm${String(r.id).slice(0, 28)}`, at: r.at, by_id: null, by_name: String(r.who).slice(0, 100), by_level: null, section: "presenze", action: `pm-${r.kind}`,
          target: null, target_id: r.event_id, before_v: null, after_v: null, details: String(r.text).slice(0, 600), ref: null, outcome: "done" });
      for (let i = 0; i < rows.length; i += 100) await k.insertInto("admin_log").values(rows.slice(i, i + 100)).execute();
      if (/^postgres(ql)?:/.test(process.env.DATABASE_URL ?? "")) {
        await sql`CREATE OR REPLACE FUNCTION admin_log_locked() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'Il Registro non si modifica'; END $$ LANGUAGE plpgsql`.execute(k);
        await sql`CREATE TRIGGER admin_log_locked BEFORE UPDATE OR DELETE ON admin_log FOR EACH ROW EXECUTE FUNCTION admin_log_locked()`.execute(k);
        await sql`CREATE TRIGGER admin_log_no_truncate BEFORE TRUNCATE ON admin_log FOR EACH STATEMENT EXECUTE FUNCTION admin_log_locked()`.execute(k);
      }
    },
    async down(k: Kysely<any>) {
      await k.schema.dropTable("admin_requests").ifExists().execute();
      await k.schema.dropTable("admin_log").ifExists().execute();
    },
  },
  // public/liveries held squadron photos, not liveries: renamed public/photos (Tommy, 11/12/2026).
  // Captions and "featured" are keyed by the picture's path: they follow the files.
  "2026-12-11-01-photos-path": {
    async up(k: Kysely<any>) {
      const rows = await k.selectFrom("media_captions").select("file_id").where("file_id", "like", "/liveries/%").execute();
      for (const r of rows) await k.updateTable("media_captions").set({ file_id: `/photos/${String(r.file_id).slice("/liveries/".length)}` }).where("file_id", "=", r.file_id).execute();
    },
    async down(k: Kysely<any>) {
      const rows = await k.selectFrom("media_captions").select("file_id").where("file_id", "like", "/photos/%").execute();
      for (const r of rows) await k.updateTable("media_captions").set({ file_id: `/liveries/${String(r.file_id).slice("/photos/".length)}` }).where("file_id", "=", r.file_id).execute();
    },
  },
  // Packages (Tommy, 16/12/2026): a flight opened by a pilot may belong to a package.
  "2026-12-16-01-flight-pack": {
    async up(k: Kysely<any>) {
      await k.schema.alterTable("event_flights").addColumn("pack", "varchar(40)").execute();
    },
    async down(k: Kysely<any>) {
      await k.schema.alterTable("event_flights").dropColumn("pack").execute();
    },
  },
  // Supabase egress (Tommy, 17/12/2026): the event pictures leave the events table, which every
  // list of events reads whole; the draft keeps "stored" where the data: URL was.
  "2026-12-17-01-event-images": {
    async up(k: Kysely<any>) {
      await k.schema.createTable("event_images")
        .addColumn("event_id", ID, (c) => c.primaryKey())
        .addColumn("data", "text", (c) => c.notNull())
        .addColumn("updated_at", T, (c) => c.notNull())
        .execute();
      const rows: { id: string; data: string; updated_at: string }[] = await k.selectFrom("events").select(["id", "data", "updated_at"]).execute();
      for (const r of rows) {
        const d = JSON.parse(r.data) as { draft?: Record<string, unknown> };
        const img = d.draft?.image;
        if (typeof img !== "string" || !img.startsWith("data:")) continue;
        await k.insertInto("event_images").values({ event_id: r.id, data: img, updated_at: r.updated_at }).execute();
        d.draft!.image = "stored";
        await k.updateTable("events").set({ data: JSON.stringify(d) }).where("id", "=", r.id).execute();
      }
    },
    async down(k: Kysely<any>) {
      const imgs = (await k.selectFrom("event_images").selectAll().execute()) as { event_id: string; data: string }[];
      for (const i of imgs) {
        const r = await k.selectFrom("events").select("data").where("id", "=", i.event_id).executeTakeFirst();
        if (!r) continue;
        const d = JSON.parse(r.data) as { draft?: Record<string, unknown> };
        if (d.draft) d.draft.image = i.data;
        await k.updateTable("events").set({ data: JSON.stringify(d) }).where("id", "=", i.event_id).execute();
      }
      await k.schema.dropTable("event_images").ifExists().execute();
    },
  },
  // Secondary task (Tommy, 21/12/2026): a flight opened by a pilot may have one, like the fixed flights.
  "2026-12-21-01-flight-task2": {
    async up(k: Kysely<any>) {
      await k.schema.alterTable("event_flights").addColumn("task2", "varchar(40)").execute();
    },
    async down(k: Kysely<any>) {
      await k.schema.alterTable("event_flights").dropColumn("task2").execute();
    },
  },
  // Supabase egress (Tommy, 21/12/2026): the Intel map elements (up to 400, stored twice: draft and
  // event) leave the events table too. The row keeps the map without "els"; only the wizard, the
  // Intel map and "Assegna target" read them back.
  "2026-12-21-02-event-maps": {
    async up(k: Kysely<any>) {
      await k.schema.createTable("event_maps")
        .addColumn("event_id", ID, (c) => c.primaryKey())
        .addColumn("draft", "text")
        .addColumn("op", "text")
        .addColumn("updated_at", T, (c) => c.notNull())
        .execute();
      const { splitMaps } = await import("./event-maps.ts");
      const rows: { id: string; data: string; updated_at: string }[] = await k.selectFrom("events").select(["id", "data", "updated_at"]).execute();
      for (const r of rows) {
        const d = JSON.parse(r.data) as { draft?: Record<string, unknown>; event?: { op?: Record<string, unknown> } };
        const s = splitMaps(d.draft, d.event?.op);
        if (!s) continue;
        await k.insertInto("event_maps").values({ event_id: r.id, draft: s.draft, op: s.op, updated_at: r.updated_at }).execute();
        await k.updateTable("events").set({ data: JSON.stringify(d) }).where("id", "=", r.id).execute();
      }
    },
    async down(k: Kysely<any>) {
      const maps = (await k.selectFrom("event_maps").selectAll().execute()) as { event_id: string; draft: string | null; op: string | null }[];
      for (const m of maps) {
        const r = await k.selectFrom("events").select("data").where("id", "=", m.event_id).executeTakeFirst();
        if (!r) continue;
        const d = JSON.parse(r.data) as { draft?: { map?: Record<string, unknown> }; event?: { op?: { map?: Record<string, unknown> } } };
        if (d.draft?.map && m.draft) d.draft.map.els = JSON.parse(m.draft);
        if (d.event?.op?.map && m.op) d.event.op.map.els = JSON.parse(m.op);
        await k.updateTable("events").set({ data: JSON.stringify(d) }).where("id", "=", m.event_id).execute();
      }
      await k.schema.dropTable("event_maps").ifExists().execute();
    },
  },
};

/** Brings the database to the latest schema. Safe to call often: done ones are skipped. */
export async function migrate(): Promise<string[]> {
  const m = new Migrator({ db: await db(), provider: { getMigrations: async () => MIGRATIONS } });
  const { error, results } = await m.migrateToLatest();
  if (error) throw error;
  return (results ?? []).filter((r) => r.status === "Success").map((r) => r.migrationName);
}
