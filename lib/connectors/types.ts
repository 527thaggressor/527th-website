// The connector layer ("middleware", Tommy 1/12/2026): one module per outside
// service, all with the same shape, so the site never talks to a service
// directly and a new program is one new file in lib/connectors/.
//
// Today pages still read through the existing loaders (with their snapshots);
// when the database arrives, /api/sync will run each connector's pull() and
// write the records into its `table`, and pages will read the database only.

export type Kind = "data" | "files" | "planner" | "infra";

/** Result of a quick "is the service answering?" probe. */
export type Health = { ok: boolean; ms: number; detail?: string };

/** What a sync run gets from a service: records already in our own shape. */
export type Pull<T> = { records: T[]; live: boolean; at: string; error?: string; idle?: boolean };   // idle: nothing to import yet (not set up), not an error

export interface Connector<T = unknown> {
  id: string;
  label: string;
  kind: Kind;
  /** Env variables it cannot work without, and the optional ones. */
  env: string[];
  optional?: string[];
  /** What the site shows when the service is down (IT, shown in the admin panel). */
  fallback: string;
  /** The same in English, for /en (Tommy 8/12/2026: everything in English on /en). */
  en: { label: string; fallback: string };
  /** Database table its records will go to (when the database is in). */
  table?: string;
  /** Reads the service and returns normalized records. Absent for services we only browse live (files). */
  pull?(): Promise<Pull<T>>;
  check(): Promise<Health>;
}

export const missingEnv = (c: Pick<Connector, "env">, env: Record<string, string | undefined> = process.env) =>
  c.env.filter((k) => !env[k]);

/** Runs a probe with a time limit and measures it; never throws. */
export async function probe(fn: () => Promise<string | void>, ms = 8000): Promise<Health> {
  const t0 = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const detail = await Promise.race([
      fn(),
      new Promise<never>((_, rej) => { timer = setTimeout(() => rej(new Error("timeout")), ms); }),
    ]);
    return { ok: true, ms: Date.now() - t0, detail: detail || undefined };
  } catch (e) {
    return { ok: false, ms: Date.now() - t0, detail: e instanceof Error ? e.message : String(e) };
  } finally {
    clearTimeout(timer);
  }
}

export const now = () => new Date().toISOString();
