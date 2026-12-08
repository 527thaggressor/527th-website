// The backup sheet of Presenze e medaglie (Tommy, 7/12/2026): once the database
// is the reference, the site rewrites a Google sheet every night with the same
// layout as the archived one, so it can be read by people and imported back
// (Pannello admin > Presenze e medaglie > Importa) if the database is lost.
// Env: BACKUP_SHEET_ID (from the sheet link), and the service account of the
// Hangar (GOOGLE_SA_EMAIL, GOOGLE_SA_KEY), added to the sheet as Editor.
import { googleToken } from "./gdrive.ts";
import { sheetRows } from "./attendance.ts";

const SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const API = "https://sheets.googleapis.com/v4/spreadsheets";
export const backupReady = () => !!(process.env.BACKUP_SHEET_ID && process.env.GOOGLE_SA_EMAIL && process.env.GOOGLE_SA_KEY);
export const backupUrl = () => (process.env.BACKUP_SHEET_ID ? `https://docs.google.com/spreadsheets/d/${process.env.BACKUP_SHEET_ID}/edit` : null);

const romeNow = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), stamp: `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}` };
};

async function call(path: string, init: RequestInit = {}) {
  const t = await googleToken(SCOPE);
  const r = await fetch(`${API}/${process.env.BACKUP_SHEET_ID}${path}`, { ...init, headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) {
    const j = (await r.json().catch(() => null)) as { error?: { message?: string; status?: string } } | null;
    const why = j?.error?.status === "PERMISSION_DENIED" ? "il foglio non è condiviso come Editor con l'account di servizio" : j?.error?.status === "NOT_FOUND" ? "BACKUP_SHEET_ID non trovato" : j?.error?.message ?? `HTTP ${r.status}`;
    throw new Error(`Foglio di backup: ${why}`);
  }
  return r.json();
}

/** Makes sure the tabs exist, then rewrites them. */
async function writeTabs(tabs: { title: string; rows: (string | number)[][] }[]) {
  const meta = (await call("?fields=sheets.properties.title")) as { sheets: { properties: { title: string } }[] };
  const have = new Set(meta.sheets.map((s) => s.properties.title));
  const add = tabs.filter((t) => !have.has(t.title));
  if (add.length) await call(":batchUpdate", { method: "POST", body: JSON.stringify({ requests: add.map((t) => ({ addSheet: { properties: { title: t.title } } })) }) });
  await call("/values:batchClear", { method: "POST", body: JSON.stringify({ ranges: tabs.map((t) => `'${t.title}'`) }) });
  await call("/values:batchUpdate", { method: "POST", body: JSON.stringify({ valueInputOption: "RAW", data: tabs.map((t) => ({ range: `'${t.title}'!A1`, values: t.rows.map((r) => r.map((v) => (v == null ? "" : v))) })) }) });
}

/** Rewrites the backup sheet now. Returns the number of pilots written. */
export async function writeBackup(): Promise<number> {
  if (!backupReady()) throw new Error("Foglio di backup non collegato: mancano BACKUP_SHEET_ID o l'account di servizio");
  const [{ readPilots }, { db }] = await Promise.all([import("./db/pilots.ts"), import("./db/index.ts")]);
  const pilots = await readPilots();
  const k = await db();
  const [att, names, log, keys] = await Promise.all([
    k.selectFrom("att_log").selectAll().orderBy("at").execute(),
    k.selectFrom("tacview_names").selectAll().orderBy("name").execute(),
    k.selectFrom("pm_log").selectAll().orderBy("at", "desc").limit(1000).execute(),
    k.selectFrom("pilots").select(["key", "name"]).execute(),
  ]);
  // The site's Registro (Tommy, 8/12/2026): a copy outside the database, newest first.
  const audit = await k.selectFrom("admin_log").selectAll().orderBy("at", "desc").limit(20000).execute().catch(() => []);
  const { sectionLabel, actionLabel } = await import("./audit-labels.ts");
  const who = new Map(keys.map((r) => [r.key, r.name]));
  const stamp = romeNow().stamp;
  await writeTabs([
    { title: "Presenze", rows: sheetRows(pilots, stamp) },
    { title: "Storico presenze", rows: [["Quando", "Pilota", "Colonna", "Variazione", "Missione (id)", "Nota", "Da"], ...att.map((r) => [r.at, who.get(r.pilot_key) ?? r.pilot_key, r.col, Number(r.delta), r.event_id ?? "", r.note ?? "", r.by_name ?? ""])] },
    { title: "Nomi Tacview", rows: [["Nome nel Tacview", "Discord id", "IA", "Volte", "Ultima missione"], ...names.map((r) => [r.name, r.discord_id ?? "", Number(r.ignored) ? "sì" : "", Number(r.uses), r.last_event ?? ""])] },
    { title: "Registro", rows: [["Quando", "Chi", "Cosa", "Dettagli"], ...log.map((r) => [r.at, r.who, r.text, (JSON.parse(r.det || "[]") as string[]).join(" · ")])] },
    { title: "Registro del sito", rows: [["Quando (UTC)", "Chi", "Livello", "Sezione", "Azione", "Su chi / cosa", "Prima", "Dopo", "Esito", "Dettagli", "Rif."], ...audit.map((r) => [r.at, r.by_name, r.by_level ?? "", sectionLabel(r.section, "it"), actionLabel(r.action, "it"), r.target ?? "", r.before_v ?? "", r.after_v ?? "", r.outcome, r.details ?? "", r.ref ?? ""])] },
  ]);
  const { saveSnapshot } = await import("./db/snapshots.ts");
  await saveSnapshot("pm.backup", JSON.stringify({ at: new Date().toISOString(), day: romeNow().day, pilots: pilots.length }));
  return pilots.length;
}

/** Sync job: once a night, the first run after 3:00 (Rome). */
export async function nightlyBackup(): Promise<number> {
  if (!backupReady() || !(await (await import("./db/presenze.ts")).masterInfo())) return 0;
  const { readSnapshot } = await import("./db/snapshots.ts");
  const last = JSON.parse((await readSnapshot("pm.backup"))?.data ?? "{}") as { day?: string };
  const n = romeNow();
  if (n.hour < 3 || last.day === n.day) return 0;
  return writeBackup();
}

export async function backupInfo(): Promise<{ at: string; pilots: number } | null> {
  const { readSnapshot } = await import("./db/snapshots.ts");
  const s = await readSnapshot("pm.backup").catch(() => null);
  return s ? JSON.parse(s.data) : null;
}
