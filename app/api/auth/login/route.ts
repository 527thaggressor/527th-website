import { NextResponse, type NextRequest } from "next/server";

// Starts "Sign in with Discord": only the identity scope, nothing else is asked.
export function GET(req: NextRequest) {
  const id = process.env.DISCORD_CLIENT_ID;
  if (!id) return NextResponse.json({ error: "login not configured" }, { status: 503 });
  const back = req.nextUrl.searchParams.get("next") ?? "/";
  const state = crypto.randomUUID();
  const url = new URL("https://discord.com/oauth2/authorize");
  url.search = new URLSearchParams({ client_id: id, response_type: "code", scope: "identify", redirect_uri: `${req.nextUrl.origin}/api/auth/callback`, state, prompt: "none" }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set("527th_oauth", JSON.stringify({ state, back: back.startsWith("/") ? back : "/" }), { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  return res;
}
