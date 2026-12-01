// The scheduled calls (GitHub Actions) carry "Authorization: Bearer <CRON_SECRET>".
import { timingSafeEqual } from "node:crypto";

export function cronAllowed(auth: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16 || !auth?.startsWith("Bearer ")) return false;
  const a = Buffer.from(auth.slice(7)), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
