// Small site settings kept in the database, editable from the admin panel.
// Secrets (e.g. the DKS session cookie) are stored encrypted with AES-256-GCM,
// with a key derived from AUTH_SECRET: the database (and its backups) never
// hold them in clear.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { db, now, json, parse } from "./index.ts";

const key = (secret = process.env.AUTH_SECRET ?? "") => {
  if (!secret) throw new Error("AUTH_SECRET non impostata");
  return createHash("sha256").update(`527th-settings:${secret}`).digest();
};

export function seal(text: string, secret?: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(secret), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return `v1.${Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url")}`;
}

export function unseal(box: string, secret?: string): string | null {
  if (!box.startsWith("v1.")) return null;
  try {
    const raw = Buffer.from(box.slice(3), "base64url");
    const d = createDecipheriv("aes-256-gcm", key(secret), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
  } catch { return null; }
}

export async function getSetting<T>(k: string, fallback: T): Promise<T> {
  const r = await (await db()).selectFrom("settings").select("value").where("key", "=", k).executeTakeFirst();
  return r ? parse<T>(r.value, fallback) : fallback;
}

export async function setSetting(k: string, value: unknown, by: string | null = null) {
  const d = await db();
  const row = { key: k, value: json(value), by_name: by, updated_at: now() };
  await d.transaction().execute(async (t) => {
    await t.deleteFrom("settings").where("key", "=", k).execute();
    await t.insertInto("settings").values(row).execute();
  });
}

export async function getSecret(k: string): Promise<string | null> {
  const box = await getSetting<string | null>(k, null);
  return box ? unseal(box) : null;
}

export const setSecret = (k: string, value: string, by: string | null = null) => setSetting(k, seal(value), by);
