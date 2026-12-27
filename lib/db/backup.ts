// Whole-database export and restore as plain JSON: one list of rows per table.
// The same file restores into PostgreSQL or MySQL, so it is also the way to move.
import { db } from "./index.ts";
import { migrate } from "./migrations.ts";
import { TABLES, type TableName } from "./types.ts";

export type Backup = { version: 1; at: string; tables: Record<TableName, Record<string, unknown>[]> };

export async function exportAll(): Promise<Backup> {
  const k = await db();
  const tables = {} as Backup["tables"];
  for (const t of TABLES) {
    // the chart data of the Intel map stays out: it is large and is loaded from its own file (lib/chart-data.ts)
    if (t === "snapshots") tables[t] = (await k.selectFrom(t).selectAll().where("source", "not like", "chart:%").execute()) as Record<string, unknown>[];
    else tables[t] = (await k.selectFrom(t).selectAll().execute()) as Record<string, unknown>[];
  }
  return { version: 1, at: new Date().toISOString(), tables };
}

/** Empties every table and loads the backup, in one transaction. */
export async function restoreAll(b: Backup): Promise<Record<string, number>> {
  if (b?.version !== 1 || !b.tables) throw new Error("Backup non valido");
  await migrate();
  const k = await db();
  const counts: Record<string, number> = {};
  await k.transaction().execute(async (t) => {
    for (const name of TABLES) {
      const rows = b.tables[name];
      if (!rows) continue;   // a table newer than the backup keeps what it has (e.g. settings)
      if (name === "admin_log") {
        // The Registro is never emptied: only the lines it doesn't have yet come back.
        const have = new Set((await t.selectFrom("admin_log").select("id").execute()).map((r) => r.id));
        const add = rows.filter((r) => !have.has(String(r.id)));
        for (let i = 0; i < add.length; i += 100) await t.insertInto(name).values(add.slice(i, i + 100) as never).execute();
        counts[name] = add.length;
        continue;
      }
      if (name === "snapshots") await t.deleteFrom(name).where("source", "not like", "chart:%").execute();
      else await t.deleteFrom(name).execute();
      for (let i = 0; i < rows.length; i += 100) await t.insertInto(name).values(rows.slice(i, i + 100) as never).execute();
      counts[name] = rows.length;
    }
  });
  return counts;
}
