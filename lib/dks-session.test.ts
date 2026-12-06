import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeCookie, mergeSetCookie, DKS_COOKIE_NAME } from "./dks-session.ts";
import { seal, unseal } from "./db/settings.ts";

test("a bare token becomes the NextAuth session cookie", () => {
  assert.equal(normalizeCookie("  eyJabc.def  "), `${DKS_COOKIE_NAME}=eyJabc.def`);
});

test("a pasted Cookie header is kept as name=value pairs", () => {
  assert.equal(normalizeCookie("Cookie: a=1; __Secure-next-auth.session-token=xyz"), "a=1; __Secure-next-auth.session-token=xyz");
});

test("Set-Cookie renews the token and drops expired cookies", () => {
  const jar = mergeSetCookie("__Secure-next-auth.session-token=old; x=1", [
    "__Secure-next-auth.session-token=new; Path=/; Expires=Fri, 05 Feb 2027 10:00:00 GMT; HttpOnly; Secure",
    "x=; Max-Age=0; Path=/",
  ], Date.parse("2026-12-06"));
  assert.equal(jar, "__Secure-next-auth.session-token=new");
});

test("secrets go in sealed and come out the same, only with the right key", () => {
  const box = seal("cookie=123", "s1");
  assert.notEqual(box, "cookie=123");
  assert.equal(unseal(box, "s1"), "cookie=123");
  assert.equal(unseal(box, "s2"), null);
});
