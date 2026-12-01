// The database connection. DATABASE_URL picks the dialect:
//   postgres://… or postgresql://…  → PostgreSQL (Supabase, through the pooler on port 6543)
//   mysql://…                       → MySQL 8 (e.g. Aruba; needs `npm i mysql2`)
// Without DATABASE_URL the site keeps working on the sheet, the FTP files and the snapshots.
import { Kysely, PostgresDialect, MysqlDialect, type Dialect } from "kysely";
import type { Database } from "./types.ts";

export const dbReady = () => !!process.env.DATABASE_URL;
export const dbKind = (): "postgres" | "mysql" | null => {
  const u = process.env.DATABASE_URL ?? "";
  return /^postgres(ql)?:/.test(u) ? "postgres" : /^mysql:/.test(u) ? "mysql" : null;
};

let cached: Promise<Kysely<Database>> | null = null;

async function dialect(url: string): Promise<Dialect> {
  if (dbKind() === "mysql") {
    const name = "mysql2"; // optional dependency, only installed if we move to MySQL
    const mysql = (await import(/* webpackIgnore: true */ name)) as { createPool: (o: unknown) => unknown };
    return new MysqlDialect({ pool: mysql.createPool({ uri: url, connectionLimit: 3, timezone: "Z" }) as never });
  }
  const { Pool } = (await import("pg")).default;
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  // Supabase's pooler serves its own certificate chain: encrypted, not checked against the system CAs.
  return new PostgresDialect({ pool: new Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000, ...(local ? {} : { ssl: { rejectUnauthorized: false } }) }) });
}

/** The shared Kysely instance (one small pool per server instance). */
export function db(): Promise<Kysely<Database>> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL non impostata");
  if (!dbKind()) throw new Error("DATABASE_URL: serve postgres:// o mysql://");
  cached ??= dialect(url).then((d) => new Kysely<Database>({ dialect: d }));
  return cached;
}

export const now = () => new Date().toISOString();
export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
export const json = (v: unknown) => JSON.stringify(v ?? null);
export function parse<T>(s: string | null | undefined, fallback: T): T {
  if (!s) return fallback;
  try { return JSON.parse(s) as T; } catch { return fallback; }
}
