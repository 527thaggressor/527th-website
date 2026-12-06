import { createHmac } from "node:crypto";

// ——— Personal feed: the whole squadron calendar, with a reminder on the events you signed up for ———
const mac = (id: string, secret: string) => createHmac("sha256", `527th-cal:${secret}`).update(id).digest("base64url").slice(0, 22);
/** Unguessable file name of someone's feed: "<discord id>-<signature>". */
export const personalToken = (id: string, secret: string) => `${id}-${mac(id, secret)}`;
export function readPersonalToken(token: string, secret: string): string | null {
  const m = /^(\d{5,21})-([\w-]{22})$/.exec(token);
  return m && secret && mac(m[1], secret) === m[2] ? m[1] : null;
}
