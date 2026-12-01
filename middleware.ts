import { NextResponse, type NextRequest } from "next/server";

const LANGS = ["it", "en"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/api/")) return;
  if (LANGS.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`))) return;
  const accept = req.headers.get("accept-language") ?? "";
  const lang = /^\s*it\b/i.test(accept) || !/\ben\b/i.test(accept) ? "it" : "en";
  const url = req.nextUrl.clone();
  url.pathname = `/${lang}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!api/|_next|_vercel|img|mods/|mods_main/|favicon.ico|.*\\..*).*)"] };
