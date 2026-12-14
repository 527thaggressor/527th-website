// Signed session cookie for the members' area (no database needed for login).
// The cookie holds the Discord id, callsign, avatar and level, signed with
// AUTH_SECRET (HMAC-SHA256) so it cannot be forged.
import { createHmac, timingSafeEqual } from "node:crypto";

export type Session = { id: string; name: string; modex?: string; avatar?: string; level: string; exp: number; iat?: number; via?: string; showcase?: string };   // via: allied group (our role id) they signed in through from their own server   // showcase: real (Discord) level of a showcase viewer, who reads as an officer   // iat: sign-in time, kept when the session is renewed
export const COOKIE = "527th_session";
const b64 = (s: string) => Buffer.from(s).toString("base64url");

export function sign(s: Session, secret: string): string {
  const body = b64(JSON.stringify(s));
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}

export function verify(token: string | undefined, secret: string, now = Date.now()): Session | null {
  if (!token || !secret) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const good = createHmac("sha256", secret).update(body).digest();
  const got = Buffer.from(mac, "base64url");
  if (got.length !== good.length || !timingSafeEqual(got, good)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString()) as Session;
    return s.exp > now ? s : null;
  } catch { return null; }
}
