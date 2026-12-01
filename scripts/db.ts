// Database commands from a computer, with DATABASE_URL in the environment:
//   npm run db:migrate                 create or update the tables
//   npm run db:backup -- file.json     save the whole database as JSON
//   npm run db:restore -- file.json    empty the tables and load a backup (also to move PostgreSQL <-> MySQL)
// The nightly backups from GitHub (.json.gz.enc) are read too, with BACKUP_KEY
// (or CRON_SECRET) in the environment.
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createDecipheriv, pbkdf2Sync } from "node:crypto";
import { migrate } from "../lib/db/migrations.ts";
import { exportAll, restoreAll } from "../lib/db/backup.ts";
import { db } from "../lib/db/index.ts";

/** Same as `openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000`. */
export function decrypt(buf: Buffer, pass: string): Buffer {
  if (buf.subarray(0, 8).toString() !== "Salted__") throw new Error("file non cifrato con openssl");
  const salt = buf.subarray(8, 16);
  const kiv = pbkdf2Sync(pass, salt, 200000, 48, "sha256");
  const d = createDecipheriv("aes-256-cbc", kiv.subarray(0, 32), kiv.subarray(32));
  return Buffer.concat([d.update(buf.subarray(16)), d.final()]);
}

function readBackup(file: string) {
  let buf = readFileSync(file);
  if (file.endsWith(".enc")) {
    const pass = process.env.BACKUP_KEY ?? process.env.CRON_SECRET;
    if (!pass) throw new Error("Serve BACKUP_KEY (o CRON_SECRET) per aprire il backup");
    buf = decrypt(buf, pass);
  }
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);
  return JSON.parse(buf.toString("utf8"));
}

const [cmd, file] = process.argv.slice(2);
try {
  if (cmd === "migrate") console.log("Migrazioni eseguite:", (await migrate()).join(", ") || "nessuna, già aggiornato");
  else if (cmd === "backup" && file) { writeFileSync(file, JSON.stringify(await exportAll())); console.log("Backup salvato in", file); }
  else if (cmd === "restore" && file) console.log("Ripristinate:", await restoreAll(readBackup(file)));
  else { console.log("Uso: migrate | backup <file.json> | restore <file.json>"); process.exitCode = 1; }
} finally {
  await (await db()).destroy();
}
