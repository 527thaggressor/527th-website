import { NextResponse, after, type NextRequest } from "next/server";
import { sign, COOKIE } from "@/lib/session";
import { readSession } from "@/lib/revoke";
import { touchLastSeen } from "@/lib/db/last-seen";

export const dynamic = "force-dynamic";
const DAY = 864e5, KEEP = 30;
// Who is signed in (for the menu and the members' pages), or null.
// Sliding session: while the site is used, the 30 days start again, so a
// pilot who visits at least once a month never has to sign in again.
export async function GET(req: NextRequest) {
  const key = process.env.AUTH_SECRET ?? "";
  const s = await readSession(req);
  if (s) await touchLastSeen(s.id);   // last visit, for officers (at most every 5 min)
  after(async () => { try { await (await import("@/lib/gulag")).releaseIfDue(); } catch { /* next visit */ } });
  // Referent of an allied group (Tommy 8/12): "Il mio gruppo" and joint event drafts.
  const ref = s ? await (await import("@/lib/allies-store")).allies().then((l) => l.some((a) => a.referents.includes(s.id))).catch(() => false) : false;
  const res = NextResponse.json(s ? { id: s.id, name: s.name, modex: s.modex, avatar: s.avatar, level: s.level, ...(ref ? { ref } : {}), ...(s.showcase !== undefined ? { showcase: s.showcase || "none" } : {}) } : null, { headers: { "Cache-Control": "no-store" } });
  if (s && s.exp - Date.now() < (KEEP - 1) * DAY) {
    res.cookies.set(COOKIE, sign({ ...s, level: s.showcase !== undefined ? s.showcase || "guest" : s.level, showcase: undefined, iat: s.iat ?? Date.now(), exp: Date.now() + KEEP * DAY }, key), { httpOnly: true, secure: true, sameSite: "lax", maxAge: KEEP * 86400, path: "/" });
  }
  return res;
}
