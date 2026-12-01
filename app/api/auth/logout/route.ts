import { NextResponse, type NextRequest } from "next/server";
import { COOKIE } from "@/lib/session";

export function GET(req: NextRequest) {
  const res = NextResponse.redirect(new URL("/", req.nextUrl.origin));
  res.cookies.delete(COOKIE);
  return res;
}
