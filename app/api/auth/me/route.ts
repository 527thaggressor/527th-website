import { NextResponse, type NextRequest } from "next/server";
import { sign, COOKIE } from "@/lib/session";
import { readSession } from "@/lib/revoke";

export const dynamic = "force-dynamic";
const DAY = 864e5, KEEP = 30;
// Who is signed in (for the menu and the members' pages), or null.
// Sliding session: while the site is used, the 30 days start again, so a
// pilot who visits at least once a month never has to sign in again.
export async function GET(req: NextRequest) {
  const key = process.env.AUTH_SECRET ?? "";
  const s = await readSession(req);
  const res = NextResponse.json(s ? { id: s.id, name: s.name, modex: s.modex, avatar: s.avatar, level: s.level } : null, { headers: { "Cache-Control": "no-store" } });
  if (s && s.exp - Date.now() < (KEEP - 1) * DAY) {
    res.cookies.set(COOKIE, sign({ ...s, iat: s.iat ?? Date.now(), exp: Date.now() + KEEP * DAY }, key), { httpOnly: true, secure: true, sameSite: "lax", maxAge: KEEP * 86400, path: "/" });
  }
  return res;
}
