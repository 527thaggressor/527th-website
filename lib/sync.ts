// The periodic import into the database, run every 10 minutes by GitHub
// Actions through /api/cron/sync. Each job copies one outside service; a job
// that fails is logged and the others go on, and the site keeps the last copy.
// Every connector with a pull() (lib/connectors/) becomes a job too: its records
// go to the "snapshots" table under the connector id. A pull that comes back
// not live (service down, built-in copy) never overwrites the last good copy.
import { revalidateTag } from "next/cache";
import { db, dbReady, newId, now } from "./db/index.ts";
import { migrate } from "./db/migrations.ts";
import { replaceSheetPilots } from "./db/pilots.ts";
import { saveSnapshot, readSnapshot } from "./db/snapshots.ts";
import { recordDepartures, rememberNames } from "./db/member-data.ts";
import { MEMBERS_TAG, forgetMembers } from "./members.ts";
import { departures, levelOf, nameOf } from "./departures.ts";
import { PILOTS_TAG } from "./db/cached.ts";
import { fetchSheet } from "./sheet.ts";
import { ftpReady } from "./ftp.ts";
import { CONNECTORS, missingEnv, type Connector } from "./connectors/index.ts";
import { guildMembers, type Member } from "./discord.ts";
import { JATF_API } from "./jatf.ts";

/** A job answers how many rows it handled; with `changed: false` its tags are left alone, so the
 *  pages keep their copy and read nothing again (Supabase egress, 17/12/2026). */
export type SyncJob = { source: string; run: () => Promise<number | { rows: number; changed: boolean }>; tags?: string[] };
export type SyncResult = { source: string; ok: boolean; rows: number; ms: number; message?: string };

const JOBS: SyncJob[] = [
  {
    source: "sheet", tags: [PILOTS_TAG],
    async run() {
      // Once the database is the reference (Presenze e medaglie), the old sheet is an archive.
      if (await (await import("./db/presenze.ts")).masterInfo()) return { rows: 0, changed: false };
      const s = await fetchSheet();
      if (!s) throw new Error("Foglio Presenze non raggiungibile o vuoto: resta l'ultima copia");
      await saveSnapshot("sheet.csv", s.csv);
      return replaceSheetPilots(s.pilots);
    },
  },
  {
    // Once: the profiles and the file register kept as JSON on the FTP before the database.
    source: "ftp-json-import", tags: ["profiles"],
    async run() {
      if (!ftpReady()) return { rows: 0, changed: false };
      const [{ readProfilesFtp }, { importProfiles }, { readRegistryFtp }, { importRegistry }] = await Promise.all([
        import("./profiles.ts"), import("./db/profiles.ts"), import("./file-registry.ts"), import("./db/registry.ts"),
      ]);
      const n = (await importProfiles(await readProfilesFtp())) + (await importRegistry(await readRegistryFtp()));
      return { rows: n, changed: n > 0 };
    },
  },
];

// Raw copies the site's own loaders fall back to when the service is down
// (lib/discord.ts guildMembers, lib/jatf.ts upcomingJatf).
JOBS.push(
  {
    // Also the list the site checks the members' level on (lib/members.ts), and
    // who lost every squadron role since the last copy (Gestione dati).
    // The pages keep their copy (lib/members.ts membersLite) until this one changes: the tag is
    // refreshed only then, so an unchanged list costs no new reads (Supabase egress, 17/12/2026).
    source: "discord.members",
    async run() {
      if (!process.env.DISCORD_BOT_TOKEN || !process.env.DISCORD_GUILD_ID) return 0;
      const { members } = await guildMembers({ live: true });
      if (!members.length) throw new Error("Discord non ha restituito membri: resta l'ultima copia");
      const text = JSON.stringify(members);
      const last = await readSnapshot("discord.members");
      if (last?.data === text) return members.length;
      if (last) {
        const { left, back } = departures(JSON.parse(last.data) as Member[], members, now());
        await recordDepartures(left, back);
      }
      await rememberNames(members.filter((m) => levelOf(m)).map((m) => ({ id: m.user.id, name: nameOf(m) })));
      await saveSnapshot("discord.members", text);
      try { revalidateTag(MEMBERS_TAG); } catch { /* outside Next (scripts) */ }
      forgetMembers();
      return members.length;
    },
  },
  {
    // The Gulag (lib/gulag.ts): who has the role, since when, release after the set days. After discord.members.
    source: "discord.gulag", tags: ["gulag", PILOTS_TAG],
    async run() { return (await import("./gulag.ts")).syncGulag(); },
  },
  {
    source: "jatf.bookings",
    async run() {
      const r = await fetch(JATF_API, { cache: "no-store", signal: AbortSignal.timeout(10000) });
      const j = (await r.json()) as { ok?: boolean; bookings?: Record<string, unknown> };
      if (!j?.ok || !j.bookings) throw new Error("Calendario JATF non valido: resta l'ultima copia");
      await saveSnapshot("jatf.bookings", JSON.stringify(j.bookings));
      return Object.keys(j.bookings).length;
    },
  },
);

// Presenze e medaglie: the ribbons that come with time (anniversaries), and the
// backup sheet once a night (the first run after 3:00 Rome time).
JOBS.push({
  // "Membro da" from the day of the Aggressor role (lib/promotion.ts). Before medals.auto.
  source: "medals.ranks", tags: [PILOTS_TAG],
  async run() { const n = await (await import("./db/presenze.ts")).rankJob(); return { rows: n, changed: n > 0 }; },
});
JOBS.push({
  source: "medals.auto", tags: [PILOTS_TAG],
  async run() { const n = await (await import("./db/presenze.ts")).autoJob(); return { rows: n, changed: n > 0 }; },
});
JOBS.push({
  source: "medals.backup",
  async run() { return (await import("./sheets-backup.ts")).nightlyBackup(); },
});

// Discord: DM reminders before each event (no channel reminder, Tommy 14/12/2026), buttons off once it's over.
JOBS.push({
  source: "discord.events",
  async run() {
    const { sendReminders } = await import("./discord-events.ts");
    return sendReminders();
  },
});

// Allied groups: their events, from the channel where their bot posts them (lib/allies.ts).
JOBS.push({
  source: "allies.events", tags: ["allies"],
  async run() {
    const { pullAllyEvents } = await import("./allies-store.ts");
    const { events, errors } = await pullAllyEvents();
    if (errors.length && !events.length) throw new Error(`Eventi dei gruppi alleati non letti: ${errors.join(", ")}`);
    const text = JSON.stringify(events);
    if ((await readSnapshot("allies.events"))?.data === text) return { rows: events.length, changed: false };
    await saveSnapshot("allies.events", text);
    return events.length;
  },
});

// Debriefs on Drive (lib/debrief-drive.ts): the copies that failed or never started.
JOBS.push({
  source: "drive.debrief",
  async run() { return (await import("./debrief-drive.ts")).driveJob(); },
});

// Icons of the announcement as emoji of the bot (lib/discord-emoji.ts): uploads the missing ones.
JOBS.push({
  source: "discord.emoji",
  async run() { return (await import("./discord-emoji.ts")).syncEmoji(); },
});

// Instagram: latest posts for the strip in Media (nothing to do without INSTAGRAM_TOKEN).
JOBS.push({
  source: "instagram",
  async run() {
    const { syncInstagram } = await import("./instagram.ts");
    return syncInstagram();
  },
});

// DKS (Tommy 8/12): the session renews itself here (twice a day), then the events made
// from a DKS op take the op's latest data (date, flights, seats, answers) and, once flown, its Tacview.
JOBS.push({
  source: "dks.session",
  async run() {
    const { renewDks } = await import("./dks-session.ts");
    const m = await renewDks();
    if (m && !m.ok) throw new Error(m.error ?? "sessione DKS non valida");
    return m ? 1 : 0;
  },
});
JOBS.push({
  source: "dks.events",
  async run() { return (await import("./planner-events.ts")).syncPlannerEvents(); },
});

const connectorJob = (c: Connector): SyncJob => ({
  source: c.id,
  async run() {
    if (missingEnv(c).length) return 0;
    // A planner without its login (ATO) has nothing to import yet: not an error.
    if (c.kind === "planner" && missingEnv({ env: c.optional ?? [] }).length) return 0;
    const p = await c.pull!();
    if (p.idle) return 0;
    if (!p.live) throw new Error(p.error ?? "servizio non raggiungibile: resta l'ultima copia");
    await saveSnapshot(c.id, JSON.stringify(p.records));
    return p.records.length;
  },
});
// The sheet has its own job above (its connector reads through the database).
for (const c of CONNECTORS) if (c.pull && c.id !== "sheet") JOBS.push(connectorJob(c));

/** How often each source runs (Tommy, 17/12/2026: every 12 minutes everything was too much for
 *  Supabase's free egress). GitHub Actions calls /api/cron/sync?group=… (.github/workflows/sync.yml);
 *  the daily run does every source. What follows a change on the site runs at that moment instead:
 *  announcements, medals given by hand or from attendance, debriefs on Drive, the Gulag. */
export const SYNC_GROUPS: Record<string, string[]> = {
  // Every 10 minutes: the JATF calendar and bookings change often; DM reminders before the events.
  often: ["jatf", "jatf.bookings", "discord.events"],
  // Every 2 hours: members, roles and nicknames (and what follows from them), the rest of the services.
  members: ["discord.members", "discord", "discord.gulag", "medals.ranks", "discord.emoji", "allies.events", "drive.debrief", "dks.session", "dks.events", "planner-dks", "instagram"],
};

export function addSyncJob(job: SyncJob) {
  if (!JOBS.some((j) => j.source === job.source)) JOBS.push(job);
}

export async function runSync(only?: string[]): Promise<{ migrated: string[]; results: SyncResult[] }> {
  if (!dbReady()) throw new Error("DATABASE_URL non impostata");
  const migrated = await migrate();
  const k = await db();
  const results: SyncResult[] = [];
  for (const job of JOBS.filter((j) => !only?.length || only.includes(j.source))) {
    const started = now(), t0 = Date.now();
    let r: SyncResult;
    try {
      const out = await job.run();
      const rows = typeof out === "number" ? out : out.rows;
      r = { source: job.source, ok: true, rows, ms: Date.now() - t0 };
      if (typeof out === "number" || out.changed) for (const tag of job.tags ?? []) try { revalidateTag(tag); } catch { /* outside Next (scripts) */ }
    } catch (e) {
      r = { source: job.source, ok: false, rows: 0, ms: Date.now() - t0, message: String((e as Error)?.message ?? e).slice(0, 500) };
    }
    results.push(r);
    await k.insertInto("sync_runs").values({ id: newId(), source: r.source, started_at: started, finished_at: now(), ok: r.ok ? 1 : 0, rows: r.rows, message: r.message ?? null }).execute().catch(() => {});
  }
  // Keep 30 days of history.
  await k.deleteFrom("sync_runs").where("started_at", "<", new Date(Date.now() - 30 * 864e5).toISOString()).execute().catch(() => {});
  return { migrated, results };
}

/** Latest run of each source, for the admin panel. */
export async function syncStatus() {
  const k = await db();
  // Per source (the frequent ones would push the daily ones out of a plain "latest 200").
  const [lastAt, okAt] = await Promise.all([
    k.selectFrom("sync_runs").select(["source", (e) => e.fn.max("started_at").as("at")]).groupBy("source").execute(),
    k.selectFrom("sync_runs").select(["source", (e) => e.fn.max("finished_at").as("at")]).where("ok", "=", 1).groupBy("source").execute(),
  ]);
  const starts = [...new Set(lastAt.map((r) => String(r.at)))];
  const rows = starts.length ? await k.selectFrom("sync_runs").selectAll().where("started_at", "in", starts).execute() : [];
  const last = new Map<string, (typeof rows)[number]>();
  for (const r of rows) if (lastAt.some((x) => x.source === r.source && String(x.at) === r.started_at)) last.set(r.source, r);
  const lastOk = new Map(okAt.map((r) => [r.source, String(r.at)]));
  return [...last.values()].map((r) => ({ source: r.source, ok: Number(r.ok) === 1, at: r.finished_at, rows: Number(r.rows), message: r.message, lastOk: lastOk.get(r.source) ?? null }));
}
